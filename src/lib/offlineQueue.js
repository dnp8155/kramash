// Saves made without internet.
//
// Only three kinds of "add" can be saved this way: a new lead, a note on a lead, and a business expense. They are the
// safe ones: each only ADDS a record, so sending it later can never overwrite something that changed in the meantime.
// (Edits, deletes, payments, invoices and quotations still need internet: see OfflineHelpDialog.)
//
// How it works
//  - The record gets its id up front. If the connection is down, it is kept on this device (IndexedDB) and shown in
//    the lists straight away.
//  - Back online, the saved items are sent one by one, in the order they were made. Because the id is fixed, sending
//    the same item twice can never create a duplicate: "already exists" counts as sent.
//  - A bad connection leaves an item waiting. A real refusal from the server (e.g. the Free-plan lead limit, a locked
//    financial year) marks it "failed" with the reason, and the person can retry or discard it.
//  - Items belong to the signed-in person: they are only ever sent for the same account.
import { useSyncExternalStore } from "react";
import { get, set, del } from "idb-keyval";
import { base44 } from "@/api/base44Client";
import { invalidateRelated } from "@/lib/queryInvalidation";
import { friendlyError } from "@/lib/friendlyError";
import { toast } from "@/components/ui/use-toast";

export const OFFLINE_SAVE_KINDS = ["lead", "leadNote", "expense"];

const HANDLERS = {
  lead: (p) => base44.entities.Lead.create(p),
  leadNote: (p) => base44.entities.LeadActivity.create(p),
  expense: (p) => base44.entities.FinancialTransaction.create(p),
};
// The same item again once it's on the server (it was edited while being sent): an update, not a second create.
const UPDATERS = {
  lead: ({ id, ...rest }) => base44.entities.Lead.update(id, rest),
  expense: ({ id, ...rest }) => base44.entities.FinancialTransaction.update(id, rest),
};

// Sends one item: creates it, or updates it when it's already there (sent before, or a duplicate on create).
async function sendItem(item) {
  const update = UPDATERS[item.kind];
  if (item.created && update) return update(item.payload);
  try {
    return await HANDLERS[item.kind](item.payload);
  } catch (e) {
    if (!isDuplicate(e)) throw e;
    // Already there: it counts as sent. Bring it up to date if we can (a refused update still leaves it sent).
    if (update && item.payload?.id) {
      try { return await update(item.payload); } catch (u) { if (isNetworkError(u) || isAuthPause(u)) throw u; }
    }
    return null;
  }
}

const RETRY_AFTER_MS = 30000; // when a send stops on a bad connection, try again after this

let userId = null;
let loadedFor = null;
let items = []; // { id, kind, payload, label, after, createdAt, status: "pending" | "failed", error }
let flushing = false;
let retryTimer = null;
let snapshot = { items: [], pending: 0, failed: 0, flushing: false };
const listeners = new Set();

const emit = () => {
  snapshot = {
    items,
    pending: items.filter((i) => i.status === "pending").length,
    failed: items.filter((i) => i.status === "failed").length,
    flushing,
  };
  listeners.forEach((l) => l());
};

const storeKey = () => `kramasha-offline-queue:${userId}`;
async function persist() {
  try { await set(storeKey(), items); } catch { /* storage blocked: the items still send this session */ }
}

export function newRecordId() {
  try { if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID(); } catch { /* fall through */ }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const messageOf = (e) => (typeof e === "string" ? e : e?.message || "");
const NETWORK = /failed to fetch|load failed|networkerror|network request failed|network error|fetch failed|err_internet|aborted|timed? ?out/i;
const AUTH_PAUSE = /jwt|token.*expired|not authenticated|invalid.*token|refresh token/i;

export const isNetworkError = (e) => !!e?.network || NETWORK.test(messageOf(e));
const isAuthPause = (e) => AUTH_PAUSE.test(messageOf(e));
// The same id was already saved (an earlier send reached the server but its answer was lost): that is a success.
const isDuplicate = (e) => e?.code === "23505" || /duplicate key|already exists/i.test(messageOf(e));
const offlineNow = () => typeof navigator !== "undefined" && navigator.onLine === false;

// ---- loading -----------------------------------------------------------------------------------------------------
export async function loadOfflineQueue(uid) {
  if (!uid) return;
  if (loadedFor === uid) return;
  userId = uid;
  loadedFor = uid;
  try { items = (await get(storeKey())) || []; } catch { items = []; }
  if (!Array.isArray(items)) items = [];
  emit();
}

export function unloadOfflineQueue() {
  userId = null;
  loadedFor = null;
  items = [];
  clearTimeout(retryTimer);
  emit();
}

// Signing out: unsent items must not stay on a shared device for the next person.
// `uid` is passed by the sign-out itself: by then the app may already have let go of who was signed in.
export async function clearOfflineQueueOnDevice(uid) {
  const id = uid || userId;
  const key = id ? `kramasha-offline-queue:${id}` : null;
  unloadOfflineQueue();
  if (key) { try { await del(key); } catch { /* noop */ } }
}

// ---- saving ------------------------------------------------------------------------------------------------------
export const isQueuedId = (id) => !!id && items.some((i) => i.id === id);

function addItem(kind, payload, label, after) {
  items = [...items, { id: payload.id, kind, payload, label: label || "", after: after || null, createdAt: Date.now(), status: "pending", error: "", rev: 0 }];
  persist();
  emit();
}

// What the lists show for a saved-on-device record until it has really been sent.
const optimistic = (payload) => ({ ...payload, created_date: new Date().toISOString() });

/**
 * Saves a new record. Online: saved at once, as before. No connection (or the connection drops during the save): kept on
 * this device and sent later. Returns { record, queued }.
 *   `after` : id of a queued record this one belongs to (a note on a lead that is itself still waiting).
 * Throws the server's own error when it refuses the record (so the form can show it).
 */
export async function saveOrQueue(kind, input, label = "", { after = null } = {}) {
  const handler = HANDLERS[kind];
  if (!handler) throw new Error(`Unknown offline save: ${kind}`);
  const payload = { ...input, id: input.id || newRecordId() };

  const mustQueue = offlineNow() || (after && isQueuedId(after));
  if (!mustQueue) {
    try {
      return { record: await handler(payload), queued: false };
    } catch (e) {
      if (isDuplicate(e)) return { record: optimistic(payload), queued: false };
      if (!isNetworkError(e)) throw e;
      // the connection dropped: fall through and keep it on this device
    }
  }
  if (!userId) throw new Error("Please check your internet connection and try again.");
  addItem(kind, payload, label, after);
  return { record: optimistic(payload), queued: true };
}

// A lead that is still waiting can be edited: the saved copy changes, so the latest version is what gets sent.
export function updateQueuedPayload(id, patch) {
  const item = items.find((i) => i.id === id);
  if (!item) return false;
  items = items.map((i) => (i.id === id ? { ...i, payload: { ...i.payload, ...patch, id }, label: patch?.name?.trim?.() || i.label, status: "pending", error: "", rev: (i.rev || 0) + 1 } : i));
  persist();
  emit();
  return true;
}

// ---- sending -----------------------------------------------------------------------------------------------------
function refreshScreens(queryClient, sentItems) {
  const kinds = new Set(sentItems.map((i) => i.kind));
  if (kinds.has("lead")) {
    invalidateRelated(queryClient, "Lead");
    queryClient.invalidateQueries({ queryKey: ["leads"] });
  }
  if (kinds.has("expense")) {
    invalidateRelated(queryClient, "FinancialTransaction");
    queryClient.invalidateQueries({ queryKey: ["financial"] });
  }
  sentItems.filter((i) => i.kind === "leadNote").forEach((i) => queryClient.invalidateQueries({ queryKey: ["lead-activities", i.payload.lead_id] }));
}

export async function flushOfflineQueue(queryClient) {
  if (flushing || !userId || offlineNow()) return;
  if (!items.some((i) => i.status === "pending")) return;
  flushing = true;
  emit();
  const sent = [];
  let stopped = false;
  let again = false;
  try {
    for (const { id } of [...items]) {
      // Always the latest copy: an earlier item's send may have taken long enough for this one to be edited.
      const item = items.find((i) => i.id === id);
      if (!item || item.status !== "pending") continue;
      const rev = item.rev || 0;
      try {
        await sendItem(item);
      } catch (e) {
        if (isNetworkError(e) || isAuthPause(e)) {
          stopped = true;
          break; // keep it waiting: the connection (or the sign-in) is not ready yet
        } else {
          items = items.map((i) => (i.id === item.id ? { ...i, status: "failed", error: friendlyError(e, "The server did not accept it.") } : i));
          persist();
          emit();
          continue;
        }
      }
      // Edited while it was being sent: it's on the server now, so keep it and send the newer version as an update.
      const now = items.find((i) => i.id === item.id);
      if (now && (now.rev || 0) !== rev) {
        items = items.map((i) => (i.id === item.id ? { ...i, created: true } : i));
        persist();
        again = true;
        continue;
      }
      items = items.filter((i) => i.id !== item.id);
      sent.push(item);
      persist();
      emit();
    }
  } finally {
    flushing = false;
    emit();
  }
  if (sent.length) {
    refreshScreens(queryClient, sent);
    toast({ title: sent.length === 1 ? "1 saved change was sent" : `${sent.length} saved changes were sent` });
  }
  clearTimeout(retryTimer);
  if (again && !stopped) { setTimeout(() => flushOfflineQueue(queryClient), 0); return; }
  if (stopped && items.some((i) => i.status === "pending")) retryTimer = setTimeout(() => flushOfflineQueue(queryClient), RETRY_AFTER_MS);
}

export function retryFailedItems(queryClient) {
  items = items.map((i) => (i.status === "failed" ? { ...i, status: "pending", error: "" } : i));
  persist();
  emit();
  return flushOfflineQueue(queryClient);
}

export function discardOfflineItem(queryClient, id) {
  const gone = items.find((i) => i.id === id);
  items = items.filter((i) => i.id !== id);
  persist();
  emit();
  if (gone) refreshScreens(queryClient, [gone]); // takes the unsent row off the lists
}

export function discardFailedItems(queryClient) {
  const gone = items.filter((i) => i.status === "failed");
  items = items.filter((i) => i.status !== "failed");
  persist();
  emit();
  if (gone.length) refreshScreens(queryClient, gone);
}

// ---- reading -----------------------------------------------------------------------------------------------------
export function useOfflineQueue() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => snapshot,
    () => snapshot,
  );
}

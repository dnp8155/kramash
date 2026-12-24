// Saves made without internet: kept on the device, sent once when back online, never twice.
import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  store: new Map(),
  lead: vi.fn(),
  note: vi.fn(),
  expense: vi.fn(),
  leadUpdate: vi.fn(),
  expenseUpdate: vi.fn(),
}));

vi.mock("idb-keyval", () => ({
  get: async (k) => h.store.get(k),
  set: async (k, v) => { h.store.set(k, v); },
}));
vi.mock("@/api/base44Client", () => ({
  base44: { entities: {
    Lead: { create: (...a) => h.lead(...a), update: (...a) => h.leadUpdate(...a) },
    LeadActivity: { create: (...a) => h.note(...a) },
    FinancialTransaction: { create: (...a) => h.expense(...a), update: (...a) => h.expenseUpdate(...a) },
  } },
}));
vi.mock("@/lib/queryInvalidation", () => ({ invalidateRelated: vi.fn() }));
vi.mock("@/components/ui/use-toast", () => ({ toast: vi.fn() }));

let q;
const queryClient = { invalidateQueries: vi.fn() };
const setOnline = (v) => vi.stubGlobal("navigator", { onLine: v });

beforeEach(async () => {
  h.store.clear();
  h.lead.mockReset(); h.note.mockReset(); h.expense.mockReset();
  h.leadUpdate?.mockReset(); h.expenseUpdate?.mockReset();
  queryClient.invalidateQueries.mockReset();
  vi.resetModules();
  setOnline(true);
  q = await import("../src/lib/offlineQueue.js");
  await q.loadOfflineQueue("user-1");
});

const lead = { workspace_id: "w1", name: "Riya" };

describe("saveOrQueue", () => {
  it("saves at once when online, with the id fixed up front", async () => {
    h.lead.mockImplementation(async (p) => ({ ...p }));
    const res = await q.saveOrQueue("lead", lead, "Riya");
    expect(res.queued).toBe(false);
    expect(h.lead).toHaveBeenCalledTimes(1);
    expect(h.lead.mock.calls[0][0].id).toMatch(/[0-9a-f-]{36}/);
  });

  it("keeps it on the device when offline, and nothing is sent", async () => {
    setOnline(false);
    const res = await q.saveOrQueue("lead", lead, "Riya");
    expect(res.queued).toBe(true);
    expect(res.record.id).toBeTruthy();
    expect(h.lead).not.toHaveBeenCalled();
    expect(h.store.get("kramasha-offline-queue:user-1")).toHaveLength(1);
  });

  it("keeps it when the connection drops during the save", async () => {
    h.lead.mockRejectedValue(new Error("TypeError: Failed to fetch"));
    const res = await q.saveOrQueue("lead", lead, "Riya");
    expect(res.queued).toBe(true);
  });

  it("lets the server's refusal through, so the form can show it", async () => {
    h.lead.mockRejectedValue(new Error("Free plan limit reached"));
    await expect(q.saveOrQueue("lead", lead, "Riya")).rejects.toThrow(/limit/);
  });

  it("queues a note on a lead that is itself still waiting, even when online", async () => {
    setOnline(false);
    const { record } = await q.saveOrQueue("lead", lead, "Riya");
    setOnline(true);
    const note = await q.saveOrQueue("leadNote", { workspace_id: "w1", lead_id: record.id, kind: "note", body: "Call" }, "Riya", { after: record.id });
    expect(note.queued).toBe(true);
    expect(h.note).not.toHaveBeenCalled();
  });
});

describe("flushOfflineQueue", () => {
  async function queueOne() {
    setOnline(false);
    const { record } = await q.saveOrQueue("expense", { workspace_id: "w1", amount: 500 }, "₹500");
    setOnline(true);
    return record;
  }

  it("sends each item once, in order, then clears it", async () => {
    setOnline(false);
    const a = await q.saveOrQueue("lead", lead, "Riya");
    const b = await q.saveOrQueue("leadNote", { workspace_id: "w1", lead_id: a.record.id, kind: "note", body: "x" }, "Riya", { after: a.record.id });
    setOnline(true);
    const order = [];
    h.lead.mockImplementation(async (p) => { order.push("lead"); return p; });
    h.note.mockImplementation(async (p) => { order.push("note"); return p; });
    await q.flushOfflineQueue(queryClient);
    expect(order).toEqual(["lead", "note"]);
    expect(h.store.get("kramasha-offline-queue:user-1")).toHaveLength(0);
    expect(b.queued).toBe(true);
  });

  it("counts 'already exists' as sent, so a retry never duplicates", async () => {
    await queueOne();
    h.expense.mockRejectedValue({ code: "23505", message: "duplicate key value violates unique constraint" });
    await q.flushOfflineQueue(queryClient);
    expect(h.store.get("kramasha-offline-queue:user-1")).toHaveLength(0);
  });

  it("an item edited while it was being sent goes again as an update, never a second create", async () => {
    setOnline(false);
    const { record } = await q.saveOrQueue("lead", lead, "Riya");
    setOnline(true);
    let release;
    h.lead.mockImplementation((p) => new Promise((res) => { release = () => res(p); }));
    h.leadUpdate.mockImplementation(async (id, p) => ({ id, ...p }));
    const flushing = q.flushOfflineQueue(queryClient);
    await new Promise((r) => setTimeout(r, 0));
    q.updateQueuedPayload(record.id, { name: "Riya Shah" }); // edited mid-send
    release();
    await flushing;
    await new Promise((r) => setTimeout(r, 20)); // the follow-up send
    expect(h.lead).toHaveBeenCalledTimes(1);
    expect(h.leadUpdate).toHaveBeenCalledTimes(1);
    expect(h.leadUpdate.mock.calls[0][0]).toBe(record.id);
    expect(h.leadUpdate.mock.calls[0][1].name).toBe("Riya Shah");
    expect(h.store.get("kramasha-offline-queue:user-1")).toHaveLength(0);
  });

  it("leaves an item waiting when the connection is still bad", async () => {
    await queueOne();
    h.expense.mockRejectedValue(new Error("Failed to fetch"));
    await q.flushOfflineQueue(queryClient);
    const saved = h.store.get("kramasha-offline-queue:user-1");
    expect(saved).toHaveLength(1);
    expect(saved[0].status).toBe("pending");
  });

  it("marks a refused item failed with a reason, and Try again makes it pending", async () => {
    await queueOne();
    h.expense.mockRejectedValue(new Error("Financial year is locked"));
    await q.flushOfflineQueue(queryClient);
    let saved = h.store.get("kramasha-offline-queue:user-1");
    expect(saved[0].status).toBe("failed");
    expect(saved[0].error).toMatch(/locked/);
    h.expense.mockResolvedValue({});
    await q.retryFailedItems(queryClient);
    saved = h.store.get("kramasha-offline-queue:user-1");
    expect(saved).toHaveLength(0);
  });

  it("sends nothing while offline", async () => {
    setOnline(false);
    await q.saveOrQueue("expense", { workspace_id: "w1", amount: 1 }, "x");
    await q.flushOfflineQueue(queryClient);
    expect(h.expense).not.toHaveBeenCalled();
  });
});

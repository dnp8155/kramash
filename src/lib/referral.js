// Refer & earn, browser side. An invite link is https://www.kramasha.com/register?ref=CODE (any page works).
// The code is remembered on this device for 30 days, so it still counts if the person signs up later, or signs in
// with Google (which leaves and comes back). Onboarding claims it once the new business exists.
import { supabase } from "@/lib/supabaseClient";
import { friendlyError } from "@/lib/friendlyError";

const KEY = "kramasha_ref";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
export const REFERRAL_DAYS = 15;

export function normalizeCode(raw) {
  const c = String(raw ?? "").toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{6,12}$/.test(c) ? c : "";
}

// Run once at start-up: a ?ref= in the address is saved (the newest invite wins).
export function captureReferralFromUrl(loc = typeof window !== "undefined" ? window.location : null) {
  try {
    if (!loc) return "";
    const code = normalizeCode(new URLSearchParams(loc.search).get("ref"));
    if (code) localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
    return code;
  } catch { return ""; }
}

// A code typed in on the sign-up page ("Have an invite code?"): saved the same way as one from a link.
export function saveReferralCode(raw) {
  const code = normalizeCode(raw);
  if (!code) return "";
  try { localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() })); } catch { /* storage off: it can't be kept */ }
  return code;
}

export function getStoredReferral() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!v?.code || Date.now() - Number(v.at || 0) > KEEP_MS) return "";
    return normalizeCode(v.code);
  } catch { return ""; }
}

export function clearStoredReferral() {
  try { localStorage.removeItem(KEY); } catch { /* storage off */ }
}

export function inviteLink(code) {
  return `https://www.kramasha.com/register?ref=${encodeURIComponent(code)}`;
}

async function call(body) {
  const { data, error } = await supabase.functions.invoke("referralProgram", { body });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context?.json())?.error || msg; } catch { /* keep the generic message */ }
    const e = new Error(friendlyError({ message: msg })); // no technical "Edge Function" wording for the person
    e.status = Number(error.context?.status) || 0; // 0 = the server was never reached
    throw e;
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

// Who invited this person (for the sign-up page). Never throws: no banner is the worst case.
export async function fetchInviteInfo(code) {
  try { return await call({ action: "info", code }); } catch { return { valid: false }; }
}
export const fetchMyReferrals = (workspaceId) => call({ action: "mine", workspace_id: workspaceId });

// After the new business is created. Clears the saved code once it's used, or once it can't be used.
export async function claimStoredReferral(workspaceId) {
  const code = getStoredReferral();
  if (!code) return null;
  try {
    const res = await call({ action: "claim", workspace_id: workspaceId, code });
    clearStoredReferral();
    return res;
  } catch (e) {
    // The server said this invite can't be used (400/403): forget the code. Not reached, or a server hiccup: keep it,
    // so the next try (or support) can still use it.
    if (e?.status === 400 || e?.status === 403) clearStoredReferral();
    return { ok: false, error: e?.message };
  }
}

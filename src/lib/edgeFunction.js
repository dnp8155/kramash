// Direct Edge Function caller — bypasses supabase.functions.invoke which
// throws "Failed to send a request to the Edge Function" in some environments.
// Uses fetch() directly to the Supabase Edge Function URL.
// Passes the user's Supabase session token (if logged in) for authenticated calls,
// falls back to the anon key for public/unauthenticated calls.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabaseConfig";
import supabase from "@/lib/supabaseClient";
import { trackSaving } from "@/lib/savingTracker";
import { assertFunctionAllowed } from "@/lib/suspension";
import { GENERIC_ERROR, isTechnicalMessage } from "@/lib/friendlyError";

const EDGE_URL = `${SUPABASE_URL}/functions/v1`;

/**
 * Invoke a Supabase Edge Function via direct fetch.
 * Returns the parsed JSON response, or throws { message, data: { error } } on failure.
 */
async function invokeEdgeFunctionRaw(name, payload) {
  // Get the current user's session token for authenticated calls
  let authToken = SUPABASE_ANON_KEY;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      authToken = session.access_token;
    }
  } catch { /* not logged in — use anon key */ }

  let resp;
  try {
    resp = await fetch(`${EDGE_URL}/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${authToken}`,
        "apikey": SUPABASE_ANON_KEY,
      },
      body: JSON.stringify(payload || {}),
    });
  } catch {
    // No internet / connection dropped: plain wording instead of the browser's "Failed to fetch".
    throw { message: GENERIC_ERROR, data: { error: GENERIC_ERROR }, network: true };
  }

  const text = await resp.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { error: text }; }

  if (!resp.ok || body?.error) {
    // The server's own message is kept (e.g. "Incorrect password"); a bare technical failure becomes generic wording.
    const raw = typeof body?.error === "string" ? body.error : "";
    const message = !raw || isTechnicalMessage(raw) ? GENERIC_ERROR : raw;
    const err = { message, data: { ...(typeof body === "object" && body ? body : {}), error: message } };
    if (resp.status) err.status = resp.status;
    throw err;
  }

  return body;
}
// Counted as in-flight work so the global saving indicator covers server-side processing too.
// Reads (get* functions, and the client quotation page's load) and the inquiry form's background spam-check
// are not saves, so they must not show "Saving…" (or the "don't close" prompt) while a page is simply loading.
const READ_FUNCTIONS = new Set(["clientViewQuotation", "agentChat"]);
const isBackgroundCall = (name, payload) => /^get[A-Z]/.test(name) || READ_FUNCTIONS.has(name) || payload?.action === "challenge" || (name === "submitEventReview" && payload?.action === "get") || (name === "gmailAccount" && payload?.action === "status");

export function invokeEdgeFunction(name, payload) {
  assertFunctionAllowed(name); // a suspended workspace is read-only
  if (isBackgroundCall(name, payload)) return invokeEdgeFunctionRaw(name, payload);
  return trackSaving(() => invokeEdgeFunctionRaw(name, payload));
}

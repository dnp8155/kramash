// One database call for small counts the app asks for often (supabase/migrations/0083_one_call_reads.sql).
// Each helper returns null when the function isn't there yet (migration not run) or the call fails,
// so the caller falls back to its old separate requests and nothing breaks.
import { supabase } from "@/lib/supabaseClient";

// Functions the server said don't exist (migration not run yet): skip them for the rest of this visit
// instead of paying one failed request every time before the fallback.
const missing = new Set();
const isMissingFunction = (error) =>
  error?.code === "PGRST202" || error?.code === "42883" || error?.status === 404 || /could not find the function/i.test(error?.message || "");

async function rpc(name, args) {
  if (missing.has(name)) return null;
  try {
    const { data, error } = await supabase.rpc(name, args);
    if (error) {
      if (isMissingFunction(error)) missing.add(name);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

// For tests.
export function _resetMissing() { missing.clear(); }

const isCount = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0;

// { events, team_members, services, leads } as numbers, or null.
export async function fetchUsageCounts(workspaceId) {
  if (!workspaceId) return null;
  const d = await rpc("workspace_usage", { p_workspace_id: workspaceId });
  if (!d || !["events", "team_members", "services", "leads"].every((k) => isCount(d[k]))) return null;
  return { events: Number(d.events), team_members: Number(d.team_members), services: Number(d.services), leads: Number(d.leads) };
}

// { yearIds, hasData }, or null.
export async function fetchFyLockInfo(workspaceId) {
  if (!workspaceId) return null;
  const d = await rpc("workspace_fy_lock_info", { p_workspace_id: workspaceId });
  if (!d || !Array.isArray(d.year_ids) || typeof d.has_data !== "boolean") return null;
  return { yearIds: d.year_ids, hasData: d.has_data };
}

// New website messages + open support tickets (0 for non-admins), or null.
export async function fetchAdminAttentionCount() {
  const d = await rpc("admin_attention_count", {});
  return isCount(d) ? Number(d) : null;
}

// ---- Whole pages in one call ----
// Rows get the same created_date / updated_date aliases the table requests add (supabaseClient.js),
// so the pages read them exactly as before.
const alias = (r) => (r && typeof r === "object"
  ? { ...r, ...(r.created_at ? { created_date: r.created_at } : {}), ...(r.updated_at ? { updated_date: r.updated_at } : {}) }
  : r);
const rows = (v) => (Array.isArray(v) ? v.map(alias) : null);
// Every listed key must be an array, or the reply is not trusted (null → old requests).
function lists(d, keys) {
  const out = {};
  for (const k of keys) {
    const v = rows(d?.[k]);
    if (!v) return null;
    out[k] = v;
  }
  return out;
}

// Event details page. null = use the old requests. { event: null } = no such event in this workspace.
export async function fetchEventPage(workspaceId, eventId) {
  if (!workspaceId || !eventId) return null;
  const d = await rpc("event_page_data", { p_workspace_id: workspaceId, p_event_id: eventId });
  if (!d || typeof d !== "object") return null;
  const l = lists(d, ["assignments", "service_assignments", "transactions", "members", "roles", "services",
    "service_providers", "categories", "quotations", "invoices"]);
  if (!l) return null;
  return { ...l, event: alias(d.event) || null, client: alias(d.client) || null, job_sheet: alias(d.job_sheet) || null };
}

// Event details page, clash-check part: bookings, day plans, leave, and the other events those bookings are on.
export async function fetchEventContext(workspaceId, eventId) {
  if (!workspaceId || !eventId) return null;
  const d = await rpc("event_page_context", { p_workspace_id: workspaceId, p_event_id: eventId });
  return lists(d, ["assignments", "day_assignments", "block_dates", "other_events"]);
}

// Team page.
export async function fetchTeamPage(workspaceId) {
  if (!workspaceId) return null;
  const d = await rpc("team_page_data", { p_workspace_id: workspaceId });
  return lists(d, ["members", "roles", "assignments", "team_payments", "block_dates", "service_assignments",
    "service_providers", "expense_transactions", "day_assignments", "services", "events"]);
}

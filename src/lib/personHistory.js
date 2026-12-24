// Delete or archive a client / team member.
// Anyone with history (work, documents or payments) is archived, never deleted, so old events, quotations,
// invoices and statements keep reading correctly. Someone with no history at all (a duplicate, a typo, a test
// entry) can be deleted for good. The database refuses a delete that would lose history (migration 0086), so
// this is the friendly front of a rule the server also enforces.
import { supabase } from "@/lib/supabaseClient";
import { base44 } from "@/api/base44Client";

const count = async (entity, query) => ((await base44.entities[entity].filter(query, undefined, 1000)) || []).length;

// Before migration 0086 is run there is no person_history_counts(): count the same things directly.
async function fallbackCounts(kind, id) {
  if (kind === "client") {
    const [events, quotations, invoices, payments, milestones, leads] = await Promise.all([
      count("Event", { client_id: id }),
      count("Quotation", { client_id: id }),
      count("Invoice", { client_id: id }),
      count("FinancialTransaction", { client_id: id }),
      count("PaymentMilestone", { client_id: id }),
      count("Lead", { converted_client_id: id }),
    ]);
    return { events, quotations, invoices, payments, milestones, leads };
  }
  // Services and roles are used in too many places (quotation lines by name, packages, day plans) to count
  // safely from here: until migration 0087 is in, treat them as used, so they can only be archived.
  if (kind === "service" || kind === "role") return { unknown: 1 };
  const [assigned, services, payments] = await Promise.all([
    base44.entities.EventTeamAssignment.filter({ team_member_id: id }, undefined, 1000),
    count("EventServiceAssignment", { provider_id: id }),
    count("FinancialTransaction", { team_member_id: id }),
  ]);
  const assignments = (assigned || []).filter((a) => a.assignment_status !== "removed").length;
  return { assignments, services, payments };
}

// { events, quotations, … } for a client, { assignments, services, payments } for a team member,
// { bookings, quotations, events, days, packages } for a service, { members, bookings, quotations, packages } for a role.
export async function loadPersonHistory(kind, id) {
  const { data, error } = await supabase.rpc("person_history_counts", { p_kind: kind, p_id: id });
  if (!error && data && typeof data === "object") return data;
  return fallbackCounts(kind, id);
}

export const historyTotal = (counts) =>
  Object.values(counts || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);

// Which button to offer. Not known yet (still loading, or the check failed) counts as history: never offer
// Delete unless we are sure there is nothing to lose.
export const removeAction = (counts) => (counts && historyTotal(counts) === 0 ? "delete" : "archive");

// "3 events, 2 invoices and payments" — only the parts that exist, in plain words.
export function describeHistory(kind, counts, { t = (s) => s, workSingular = "event", workPlural = "events" } = {}) {
  const c = counts || {};
  const part = (n, one, many) => (n > 0 ? `${n} ${n === 1 ? t(one) : t(many)}` : null);
  const parts = kind === "client"
    ? [
        part(c.events, workSingular, workPlural),
        part(c.quotations, "quotation", "quotations"),
        part(c.invoices, "invoice", "invoices"),
        part(c.milestones, "payment plan", "payment plans"),
        part(c.leads, "converted lead", "converted leads"),
      ]
    : kind === "service"
    ? [
        part(c.bookings, "booking", "bookings"),
        part(c.quotations, "quotation", "quotations"),
        part(c.events, workSingular, workPlural),
        part(c.days, "day plan", "day plans"),
        part(c.packages, "package", "packages"),
      ]
    : kind === "role"
    ? [
        part(c.members, "team member", "team members"),
        part(c.bookings, "work booking", "work bookings"),
        part(c.quotations, "quotation", "quotations"),
        part(c.packages, "package", "packages"),
      ]
    : [
        part(c.assignments, "work booking", "work bookings"),
        part(c.services, "service", "services"),
      ];
  const list = parts.filter(Boolean);
  if (c.payments > 0) list.push(t("payments"));
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(", ")} ${t("and")} ${list[list.length - 1]}`;
}

// The server says no (someone added history in the meantime).
export const isHistoryRefusal = (e) => /client_has_history|member_has_history|service_in_use|role_in_use/.test(String(e?.message || e || ""));

export const isArchivedClient = (c) => c?.status === "archived";

// Pickers for new work from services / roles: active ones only, plus the one already chosen.
export const activeOr = (list, keepId) =>
  (list || []).filter((x) => x?.status !== "inactive" || (keepId && x.id === keepId));

// Pickers for new work: no archived clients, except the one already chosen (an old record keeps showing it).
export const pickableClients = (list, keepId) =>
  (list || []).filter((c) => !isArchivedClient(c) || (keepId && c.id === keepId));

// Bring an archived client back (Clients page "Archived" filter, client page).
export async function restoreClient(id) {
  return base44.entities.Client.update(id, { status: "active", archived_at: null });
}

// Changing the business type swaps the role and service lists for the new industry's samples. Old ones that were
// never used are deleted; ones used anywhere are only switched off (inactive), so no booking or quotation loses
// them. A new sample with the same name as a kept one turns that one back on (keeping its own rate and details)
// instead of making a twin. One row failing doesn't stop the rest.
// kind: "role" | "service"; entity: "TeamRole" | "Service"; samples: the new profile's list.
export async function replaceSetupList(kind, entity, workspaceId, samples) {
  const api = base44.entities[entity];
  const existing = (await api.filter({ workspace_id: workspaceId }, undefined, 1000)) || [];
  const kept = new Map();
  for (const row of existing) {
    let used = true;
    try { used = removeAction(await loadPersonHistory(kind, row.id)) === "archive"; } catch { /* can't tell: keep it */ }
    if (!used) {
      try { await api.delete(row.id); continue; } catch { /* in use after all (server said no): keep it */ }
    }
    kept.set(String(row.name || "").trim().toLowerCase(), row);
    if (row.status !== "inactive") { try { await api.update(row.id, { status: "inactive" }); } catch { /* left as is */ } }
  }
  const fresh = [];
  for (const s of samples || []) {
    const twin = kept.get(String(s.name || "").trim().toLowerCase());
    if (twin) { try { await api.update(twin.id, { status: "active" }); } catch { /* left as is */ } }
    else fresh.push({ ...s, workspace_id: workspaceId, status: "active" });
  }
  if (fresh.length > 0) await api.bulkCreate(fresh);
}

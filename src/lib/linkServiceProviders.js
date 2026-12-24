// Linking earlier service entries to a team member.
//
// A service on an event can be given to a name that was only typed (not a team member). That entry keeps the name as
// text (provider_name_snapshot) and has no provider_id. When the same person is added as a team member later, the old
// entries can be connected to him here: only provider_id is set. Amounts, payments and the typed name stay as they are
// (payments are tied to the entry itself, so they follow it).
import { base44 } from "@/api/base44Client";
import { normalizeProviderName } from "@/lib/serviceProviderService";

const nameKey = (s) => normalizeProviderName(s).toLowerCase();

// Entries that carry this person's name but are not linked to anyone yet (capitals and extra spaces don't matter).
export function entriesForMember(assignments, member) {
  const key = nameKey(member?.name);
  if (!key) return [];
  return (assignments || []).filter(
    (a) => !a.provider_id && a.assignment_status !== "removed" && nameKey(a.provider_name_snapshot) === key,
  );
}

// { entries, events } for the list: entries to link and their events by id (for the title and date).
export async function loadEarlierEntries(workspaceId, member) {
  if (!workspaceId || !member?.id || member.is_self) return { entries: [], events: {} };
  const all = await base44.entities.EventServiceAssignment.filter({ workspace_id: workspaceId }, "-created_date", 1000);
  const entries = entriesForMember(all, member);
  const events = {};
  await Promise.all(
    [...new Set(entries.map((a) => a.event_id))].slice(0, 50).map(async (id) => {
      try {
        const ev = await base44.entities.Event.get(id);
        if (ev && ev.workspace_id === workspaceId) events[id] = ev;
      } catch { /* the entry is still listed, just without the event name */ }
    }),
  );
  return { entries, events };
}

// Sets provider_id on each entry. Returns how many were linked and how many failed (they stay as they were).
export async function linkEntriesToMember(entries, memberId) {
  let linked = 0;
  let failed = 0;
  for (const a of entries) {
    try {
      await base44.entities.EventServiceAssignment.update(a.id, { provider_id: memberId });
      linked += 1;
    } catch {
      failed += 1;
    }
  }
  return { linked, failed };
}

// A team member whose name is the same as this typed name (capitals and extra spaces don't matter), if there is one.
// Used to offer "link" instead of "add" so the same person is not added twice.
export function findMemberByName(members, name) {
  const key = nameKey(name);
  if (!key) return null;
  return (members || []).find((m) => !m.is_self && m.status !== "inactive" && nameKey(m.name) === key) || null;
}

/**
 * Centralized React Query invalidation key sets per entity.
 *
 * Every page that displays an entity's data uses a query key that starts with
 * one of these prefixes. When the entity changes (create/update/delete), we
 * invalidate all matching prefixes so every page refreshes — dashboard, lists,
 * detail pages, financial, team, calendar, etc.
 *
 * Used by:
 *   - useRealtimeSync (realtime push from the server)
 *   - mutation sites (manual invalidation after a write)
 *
 * Keep this map in sync with the queryKey prefixes used across the app.
 */
export const ENTITY_INVALIDATION_KEYS = {
  Event: [
    ["events"],
    ["event"],
    ["dashboard"],
    ["dashboard-events"],
    ["dashboard-transactions"],
    ["dashboard-assignments"],
    ["dashboard-blockdates"],
    ["financial"],
    ["plan-usage"]
  ],
  Client: [
    ["clients"],
    ["client"],
    ["dashboard"],
    ["dashboard-clients"]
  ],
  TeamMember: [
    ["team"],
    ["team-member"],
    ["dashboard"],
    ["dashboard-members"],
    ["financial"],
    ["plan-usage"]
  ],
  Lead: [
    ["leads"],
    ["plan-usage"]
  ],
  TeamRole: [
    ["team"],
    ["rate-estimator"]
  ],
  StorageDrive: [
    ["storage-drives"],
    ["storage-locations"]
  ],
  StorageLocation: [
    ["storage-locations"]
  ],
  EventDeliverable: [
    ["event-deliverables"]
  ],
  Service: [
    ["rate-estimator"],
    ["plan-usage"]
  ],
  Quotation: [
    ["quotations"],
    ["quotation"]
  ],
  QuotationItem: [
    ["quotation"]
  ],
  Invoice: [
    ["invoices"],
    ["invoice"],
    ["financial"],
    ["event"]
  ],
  InvoiceItem: [
    ["invoice"]
  ],
  FinancialTransaction: [
    ["events-payouts"],
    ["financial"],
    ["event"],
    ["dashboard"],
    ["dashboard-transactions"]
  ],
  EventTeamAssignment: [
    ["events-payouts"],
    ["event"],
    ["team"],
    ["team-member"],
    ["dashboard"],
    ["dashboard-assignments"]
  ],
  EventDayAssignment: [
    ["event"],
    ["dashboard"],
    ["dashboard-assignments"]
  ],
  EventServiceAssignment: [
    ["events-payouts"],
    ["event"],
    ["financial"]
  ],
  ServiceProvider: [
    ["event"]
  ],
  ExpenseCategory: [
    ["financial"]
  ],
  TeamBlockDate: [
    ["team"],
    ["team-member"],
    ["dashboard"],
    ["dashboard-blockdates"]
  ],
  EventReminder: [
    ["event"]
  ],
  PaymentMilestone: [
    ["event"],
    ["financial"],
    ["dashboard"],
    ["dashboard-transactions"]
  ],
  QuotationPackage: [
    ["quotation"]
  ],
  FinancialYear: [
    ["financial"]
  ]
};

/**
 * Invalidate all React Query caches that depend on the given entity.
 * Use this after any mutation (create/update/delete) so every page that
 * displays the entity's data refreshes.
 *
 * @param {import("@tanstack/react-query").QueryClient} queryClient
 * @param {string} entityName - e.g. "Event", "FinancialTransaction"
 */
export function invalidateEntity(queryClient, entityName) {
  const keys = ENTITY_INVALIDATION_KEYS[entityName];
  if (!keys) return;
  keys.forEach((prefix) => queryClient.invalidateQueries({ queryKey: prefix }));
}

/**
 * Invalidate multiple entities at once (convenience wrapper).
 */
export function invalidateEntities(queryClient, entityNames) {
  (entityNames || []).forEach((name) => invalidateEntity(queryClient, name));
}

/**
 * Invalidate only the *related* query prefixes for an entity, skipping the
 * first prefix (the entity's own main list). This avoids triggering an
 * immediate refetch of the main list — which under backend latency can
 * return stale data and overwrite optimistic UI updates. Related pages
 * (dashboard, detail, financial, etc.) are still invalidated so they
 * refresh when next mounted.
 *
 * Use together with upsertOptimistic() to keep the main list in sync
 * without a refetch race.
 *
 * @param {import("@tanstack/react-query").QueryClient} queryClient
 * @param {string} entityName
 */
export function invalidateRelated(queryClient, entityName) {
  const keys = ENTITY_INVALIDATION_KEYS[entityName];
  if (!keys || keys.length <= 1) return;
  keys.slice(1).forEach((prefix) =>
    queryClient.invalidateQueries({ queryKey: prefix })
  );
}

/**
 * Optimistically insert/update a record inside a cached query list without
 * triggering a refetch. Combined with invalidateRelated(), this gives instant
 * UI feedback while avoiding the stale-refetch race that can revert the
 * display to pre-save data.
 *
 * @param {import("@tanstack/react-query").QueryClient} queryClient
 * @param {Array} queryKey - exact key of the list query to update
 * @param {object} record - the newly created/updated record
 * @param {(data:any)=>Array} getList - extracts the array from cached data
 * @param {(data:any, newList:Array)=>object} setList - returns new data with replaced list
 */
export function upsertOptimistic(queryClient, queryKey, record, getList, setList) {
  queryClient.setQueryData(queryKey, (old) => {
    if (!old) return old;
    const list = getList(old);
    if (!Array.isArray(list)) return old;
    const idx = list.findIndex((item) => item.id === record.id);
    const newList =
      idx >= 0
        ? list.map((item) => (item.id === record.id ? { ...item, ...record } : item))
        : [record, ...list];
    return setList(old, newList);
  });
}
// Mark a payment as voided on screen at once (event page + Financial page caches).
// Returns an undo function to call if the save then fails.
export function optimisticVoid(queryClient, workspaceId, eventId, txId) {
  const evKey = ["event", eventId, workspaceId];
  const finKey = ["financial", workspaceId];
  const prevEv = queryClient.getQueryData(evKey);
  const prevFin = queryClient.getQueryData(finKey);
  const mark = (list) => list.map((t) => (t.id === txId ? { ...t, status: "VOID" } : t));
  if (Array.isArray(prevEv?.transactions)) queryClient.setQueryData(evKey, { ...prevEv, transactions: mark(prevEv.transactions) });
  if (Array.isArray(prevFin?.allTx)) queryClient.setQueryData(finKey, { ...prevFin, allTx: mark(prevFin.allTx) });
  return () => {
    if (prevEv) queryClient.setQueryData(evKey, prevEv);
    if (prevFin) queryClient.setQueryData(finKey, prevFin);
    // Put back what was on screen, then re-read the truth so nothing changed meanwhile is overwritten.
    queryClient.invalidateQueries({ queryKey: evKey });
    queryClient.invalidateQueries({ queryKey: finKey });
  };
}

// Change cached data on screen at once. fn(oldData) returns the new data.
// Returns an undo function to call if the save then fails.
export function patchCache(queryClient, queryKey, fn) {
  const prev = queryClient.getQueryData(queryKey);
  if (prev !== undefined) queryClient.setQueryData(queryKey, fn(prev));
  return () => {
    if (prev !== undefined) queryClient.setQueryData(queryKey, prev);
    queryClient.invalidateQueries({ queryKey });
  };
}

// Add or update one record in a name-sorted list (team members, roles, services), keeping the order.
export function upsertSortedByName(list, record) {
  if (!Array.isArray(list) || !record?.id) return list;
  const next = list.some((r) => r.id === record.id)
    ? list.map((r) => (r.id === record.id ? { ...r, ...record } : r))
    : [...list, record];
  return next.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
}

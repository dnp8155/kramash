// Phase 5 financial service: workspace-scoped transaction queries,
// derived totals, and payment-status helpers.
// All totals are derived from FinancialTransaction records — no stored totals.

import { base44 } from "@/api/base44Client";
import {
  getExpenseCategoryPresets,
  methodCategory,
  dateInFY
} from "@/constants/financeConfig";

// The workspace's business category, so seeded defaults fit its kind of business.
async function workspaceCategory(workspaceId) {
  try { return (await base44.entities.Workspace.get(workspaceId))?.business_category || "OTHER"; } catch { return "OTHER"; }
}

// ---- Queries ----

// Load transactions for a workspace with optional filters.
// FY + payment-method-category are applied client-side (date/category based);
// event_id and transaction_type are pushed to the backend filter.
export async function loadTransactions(workspaceId, {
  fyLabel = null,
  eventId = null,
  transactionType = null,
  paymentMethod = null
} = {}) {
  if (!workspaceId) return [];
  const query = { workspace_id: workspaceId };
  if (eventId) query.event_id = eventId;
  if (transactionType && transactionType !== "All") query.transaction_type = transactionType;
  const list = await base44.entities.FinancialTransaction.filter(query, "-transaction_date", 1000);
  let res = list || [];
  if (fyLabel) res = res.filter((t) => dateInFY(t.transaction_date, fyLabel));
  if (paymentMethod && paymentMethod !== "All") {
    res = res.filter((t) => methodCategory(t.payment_method) === paymentMethod);
  }
  return res;
}

// Load all transactions for a workspace (no FY filter) — used for FY breakdown.
export async function loadAllTransactions(workspaceId) {
  if (!workspaceId) return [];
  const list = await base44.entities.FinancialTransaction.filter(
    { workspace_id: workspaceId }, "-transaction_date", 2000
  );
  return list || [];
}

// ---- Derived totals (active transactions only) ----

export function activeTransactions(transactions) {
  return (transactions || []).filter((t) => t.status === "ACTIVE");
}

export function sumByType(transactions, type) {
  return (transactions || [])
    .filter((t) => t.transaction_type === type && t.status === "ACTIVE")
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
}

export function totalReceived(transactions) {
  return sumByType(transactions, "CLIENT_RECEIPT");
}

export function totalTeamPaid(transactions) {
  return sumByType(transactions, "TEAM_PAYMENT");
}

export function totalExpenses(transactions) {
  return sumByType(transactions, "BUSINESS_EXPENSE");
}

// Total Paid = Team Payments + Business Expenses.
export function totalPaid(transactions) {
  return totalTeamPaid(transactions) + totalExpenses(transactions);
}

// Actual cash-based profit = Received - Team Paid - Expenses.
export function actualProfit(transactions) {
  return totalReceived(transactions) - totalPaid(transactions);
}

// ---- Per-event summary ----

export function eventFinancialSummary(event, transactions, assignments, serviceAssignments) {
  const baseContractValue = Number(event?.contract_value) || 0;
  const evTx = (transactions || []).filter(
    (t) => t.event_id === event?.id && t.status === "ACTIVE"
  );
  const received = sumByType(evTx, "CLIENT_RECEIPT");
  const teamPaid = sumByType(evTx, "TEAM_PAYMENT");
  const expenses = sumByType(evTx, "BUSINESS_EXPENSE");
  const teamAgreed = (assignments || [])
    .filter((a) => a.assignment_status !== "removed")
    .reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0);
  // Add-on total from service assignments
  const addonTotal = (serviceAssignments || [])
    .filter((a) => a.assignment_status !== "removed" && a.is_addon)
    .reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0);
  // Misc expenses (billable extras stored on the event) — add to contract value
  let miscTotal = 0;
  try {
    const miscArr = event?.misc_expenses_json ? JSON.parse(event.misc_expenses_json) : [];
    if (Array.isArray(miscArr)) {
      miscTotal = miscArr.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    }
  } catch { /* ignore parse errors */ }
  const contractValue = baseContractValue + addonTotal + miscTotal;
  const pending = Math.max(0, contractValue - received);
  const overpaid = received > contractValue ? received - contractValue : 0;
  const profit = received - teamPaid - expenses;
  return { baseContractValue, addonTotal, miscTotal, contractValue, received, pending, overpaid, teamAgreed, teamPaid, expenses, profit };
}

// The client has paid the full contract value (base + add-ons + extras). The owner's own share (Self as a team
// member or service provider) is never paid out separately: it is covered once the client has paid in full, so it
// then counts as paid instead of remaining.
export function clientPaidInFull(transactions, event, contractValue) {
  const total = Number(contractValue ?? event?.contract_value) || 0;
  if (total <= 0 || !event?.id) return false;
  const paid = (transactions || [])
    .filter((t) => t.event_id === event.id && t.transaction_type === "CLIENT_RECEIPT" && t.status === "ACTIVE")
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  return paid >= total - 0.01;
}

// The event's status dot is held back (orange, "Team / services pending") when the client has paid in full but an
// external team member or service provider is still not fully paid. The owner's own share needs no payment.
// ONE rule used by both the Events list and the event's details page, so the two dots can never disagree.
export function eventPayoutsPending({ teamAssignments, serviceAssignments, isSelf, teamPaidOf, servicePaidOf }) {
  const rate = (a) => Number(a.agreed_rate) || 0;
  return (
    (teamAssignments || []).some((a) => a.assignment_status !== "removed" && !isSelf(a.team_member_id) && teamPaidOf(a) < rate(a)) ||
    (serviceAssignments || []).some((a) => a.assignment_status !== "removed" && !(a.provider_id && isSelf(a.provider_id)) && servicePaidOf(a) < rate(a))
  );
}

// ---- Per-assignment team paid ----

export function assignmentPaid(transactions, assignmentId) {
  if (!assignmentId) return 0;
  return (transactions || [])
    .filter(
      (t) =>
        t.team_assignment_id === assignmentId &&
        t.transaction_type === "TEAM_PAYMENT" &&
        t.status === "ACTIVE"
    )
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
}

// Total paid for a specific service assignment (from linked transactions).
export function serviceAssignmentPaid(transactions, serviceAssignmentId) {
  if (!serviceAssignmentId) return 0;
  return (transactions || [])
    .filter(
      (t) =>
        t.service_assignment_id === serviceAssignmentId &&
        t.transaction_type === "BUSINESS_EXPENSE" &&
        t.status === "ACTIVE"
    )
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
}

// All team payments for a member across assignments.
export function memberPaidTotal(transactions, memberId) {
  return (transactions || [])
    .filter(
      (t) =>
        t.team_member_id === memberId &&
        t.transaction_type === "TEAM_PAYMENT" &&
        t.status === "ACTIVE"
    )
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
}

// ---- Derived payment status ----

export function clientPaymentStatus(received, contractValue) {
  if (contractValue <= 0) return received > 0 ? "Overpaid" : "Pending";
  if (received <= 0) return "Pending";
  if (received < contractValue) return "Partially Paid";
  if (received === contractValue) return "Paid";
  return "Overpaid";
}

export function teamPaymentStatus(paid, agreedRate) {
  if (agreedRate <= 0) return paid > 0 ? "Overpaid" : "Unpaid";
  if (paid <= 0) return "Unpaid";
  if (paid < agreedRate) return "Partial";
  if (paid === agreedRate) return "Paid";
  return "Overpaid";
}

// ---- Method breakdown (Cash vs Online) ----

export function methodBreakdown(transactions) {
  const online = { received: 0, paid: 0 };
  const cash = { received: 0, paid: 0 };
  for (const t of activeTransactions(transactions)) {
    const bucket = methodCategory(t.payment_method) === "Cash" ? cash : online;
    if (t.transaction_type === "CLIENT_RECEIPT") bucket.received += Number(t.amount) || 0;
    else bucket.paid += Number(t.amount) || 0;
  }
  return { online, cash };
}

// ---- Expense categories ----

export async function ensureDefaultExpenseCategories(workspaceId) {
  if (!workspaceId) return 0;
  // Gracefully skip on rate-limit / transient errors — this is a best-effort
  // seed that runs on Financial page mount; it should never crash the page.
  let existing = [];
  try {
    existing = await base44.entities.ExpenseCategory.filter(
      { workspace_id: workspaceId }, "name", 100
    );
  } catch {
    return 0;
  }
  if (existing && existing.length > 0) return 0;
  try {
    const created = await base44.entities.ExpenseCategory.bulkCreate(
      getExpenseCategoryPresets(await workspaceCategory(workspaceId)).map((n) => ({
        workspace_id: workspaceId,
        name: n,
        status: "active"
      }))
    );
    return Array.isArray(created) ? created.length : 0;
  } catch {
    return 0;
  }
}

export async function loadExpenseCategories(workspaceId) {
  if (!workspaceId) return [];
  const list = await base44.entities.ExpenseCategory.filter(
    { workspace_id: workspaceId }, "name", 100
  );
  return list || [];
}

// ---- Client-side transaction wrappers (void / edit / delete with reconciliation) ----
// Replaces the Edge Functions that are not deployed on Supabase.

import { voidTransaction as voidTxn, deleteTransactionFn, editTransaction as editTxn } from "@/lib/clientEdgeFunctions";

export async function voidTransaction(workspaceId, transactionId, reason = "") {
  return voidTxn(workspaceId, transactionId, reason);
}

export async function deleteTransaction(workspaceId, transactionId) {
  return deleteTransactionFn(workspaceId, transactionId);
}

export async function editTransaction(workspaceId, transactionId, changes) {
  return editTxn(workspaceId, transactionId, changes);
}

// ---- Relationship security (client-side guard before create) ----

// Verify event + client belong to the workspace and are linked.
export async function verifyClientPaymentRefs(workspaceId, eventId, clientId) {
  if (!workspaceId || !eventId || !clientId) return false;
  try {
    const [ev, cl] = await Promise.all([
      base44.entities.Event.get(eventId),
      base44.entities.Client.get(clientId)
    ]);
    if (!ev || ev.workspace_id !== workspaceId) return false;
    if (ev.client_id !== clientId) return false;
    if (!cl || cl.workspace_id !== workspaceId) return false;
    return true;
  } catch (e) {
    return false;
  }
}

// Verify event + assignment + member belong to the workspace and are linked.
export async function verifyTeamPaymentRefs(workspaceId, eventId, assignmentId, memberId) {
  if (!workspaceId || !eventId || !assignmentId) return false;
  try {
    const [ev, a] = await Promise.all([
      base44.entities.Event.get(eventId),
      base44.entities.EventTeamAssignment.get(assignmentId)
    ]);
    if (!ev || ev.workspace_id !== workspaceId) return false;
    if (!a || a.workspace_id !== workspaceId) return false;
    if (a.event_id !== eventId) return false;
    if (a.team_member_id !== memberId) return false;
    return true;
  } catch (e) {
    return false;
  }
}
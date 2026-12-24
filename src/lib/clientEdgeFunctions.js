// Client-side replacements for Edge Functions that are not deployed on Supabase.
// All logic that previously ran server-side is implemented here using direct
// Supabase entity operations via the base44 compatibility layer.

import { base44 } from "@/api/base44Client";
import { invokeEdgeFunction } from "@/lib/edgeFunction";
import { todayISO } from "@/lib/dates";
import { quotationDayTimes } from "@/lib/daySchedule";
import { supabase } from "@/lib/supabaseClient";
import { round2, includedDates } from "@/lib/quotationCalc";
import { acceptedQuotationsOfEvent, combinedTotal, familyKey } from "@/lib/eventQuotations";
import { deriveInvoiceStatus } from "@/lib/invoiceService";
import { allocateEventReceipts } from "@/lib/invoiceAllocation";
import { allocateReceivedToMilestones } from "@/lib/milestoneAllocation";
import { buildPasswordUpdate, CLEARED_PORTAL_FIELDS } from "@/lib/clientPortalAccess";

// ---- Helpers ----

function generateSecureToken(byteLength = 24) {
  const arr = new Uint8Array(byteLength);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generatePassword() {
  // Numeric like an OTP so a client can read it out or remember it. 6 digits, uniformly random (no modulo bias).
  const arr = new Uint32Array(1);
  const limit = 4294967296 - (4294967296 % 1000000);
  do { crypto.getRandomValues(arr); } while (arr[0] >= limit);
  return String(arr[0] % 1000000).padStart(6, "0");
}

function computeMilestoneStatus(paid, due, dueDate) {
  if (due <= 0) return "upcoming";
  if (paid >= due) return "paid";
  if (paid > 0) return "partially_paid";
  const today = todayISO();
  if (dueDate && dueDate < today) return "overdue";
  if (dueDate && dueDate <= today) return "due";
  return "upcoming";
}

// Reconcile invoice from ACTIVE CLIENT_RECEIPT transactions
async function reconcileInvoice(workspaceId, invoiceId) {
  if (!workspaceId || !invoiceId) return null;
  const inv = await base44.entities.Invoice.get(invoiceId);
  if (!inv || inv.workspace_id !== workspaceId) return null;
  const txns = await base44.entities.FinancialTransaction.filter(
    { workspace_id: workspaceId, invoice_id: invoiceId, transaction_type: "CLIENT_RECEIPT", status: "ACTIVE" },
    "-transaction_date", 200
  );
  const paid = round2((txns || []).reduce((s, t) => s + (Number(t.amount) || 0), 0));
  const grandTotal = Number(inv.grand_total) || 0;
  const balance = round2(Math.max(0, grandTotal - paid));
  const status = deriveInvoiceStatus({ ...inv, amount_paid: paid });
  return base44.entities.Invoice.update(invoiceId, { amount_paid: paid, balance_due: balance, status });
}

// Reconcile milestone from ACTIVE CLIENT_RECEIPT transactions
// Brings every issued invoice of an event in line with the client's payments: payments entered on an invoice count for it,
// and payments entered on the event or a milestone count towards the event's invoices (see invoiceAllocation.js).
// Returns how many invoices changed.
export async function reconcileEventInvoices(workspaceId, eventId) {
  if (!workspaceId || !eventId) return 0;
  // Milestones follow the same receipts, so a payment added straight on the event also moves them. They touch only
  // milestone rows, so they run alongside the invoice work instead of before it.
  const milestonesDone = reconcileEventMilestonePayments(workspaceId, eventId).catch(() => { /* the milestone screen still shows the split */ });
  const [invoices, receipts] = await Promise.all([
    base44.entities.Invoice.filter({ workspace_id: workspaceId, event_id: eventId }, "invoice_date", 200),
    base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, event_id: eventId, transaction_type: "CLIENT_RECEIPT", status: "ACTIVE" }, "transaction_date", 1000),
  ]);
  const writes = [];
  for (const plan of allocateEventReceipts(invoices || [], receipts || [])) {
    const inv = (invoices || []).find((i) => i.id === plan.id);
    const balance = round2(Math.max(0, (Number(inv.grand_total) || 0) - plan.amount_paid));
    const status = deriveInvoiceStatus({ ...inv, amount_paid: plan.amount_paid });
    if (round2(Number(inv.amount_paid) || 0) === plan.amount_paid && round2(Number(inv.balance_due) || 0) === balance && inv.status === status) continue;
    writes.push(base44.entities.Invoice.update(inv.id, { amount_paid: plan.amount_paid, balance_due: balance, status }));
  }
  // Each invoice is its own row, so they are saved together; the first failure is still reported to the caller.
  await Promise.all(writes);
  await milestonesDone;
  return writes.length;
}

// Saves, on each milestone, how much of the client's money has reached it (linked payments first, the rest in order).
export async function reconcileEventMilestonePayments(workspaceId, eventId) {
  const [milestones, receipts] = await Promise.all([
    base44.entities.PaymentMilestone.filter({ workspace_id: workspaceId, event_id: eventId }, "sort_order", 200),
    base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, event_id: eventId, transaction_type: "CLIENT_RECEIPT", status: "ACTIVE" }, "transaction_date", 1000),
  ]);
  if (!milestones?.length) return 0;
  const writes = [];
  for (const m of allocateReceivedToMilestones(milestones, receipts || [])) {
    const old = milestones.find((x) => x.id === m.id);
    if (round2(Number(old.paid_amount) || 0) === m.paid_amount && old.status === m.status) continue;
    writes.push(base44.entities.PaymentMilestone.update(m.id, { paid_amount: m.paid_amount, status: m.status }));
  }
  await Promise.all(writes);
  return writes.length;
}

// Invoices opened from an older build can still say "due" for money already received. Fixes them once per session per event.
const healedEvents = new Set();
export async function healInvoicePayments(workspaceId, eventIds = []) {
  // Different events never share an invoice, so they are healed a few at a time (4 together, like the Financial page's
  // loads): all at once could be dozens of events and trip the server's rate limit. A failed one is tried again next time.
  const todo = [...new Set(eventIds.filter(Boolean))].filter((id) => !healedEvents.has(id));
  todo.forEach((id) => healedEvents.add(id));
  let changed = 0;
  for (let i = 0; i < todo.length; i += 4) {
    const counts = await Promise.all(todo.slice(i, i + 4).map((id) => reconcileEventInvoices(workspaceId, id).catch(() => {
      healedEvents.delete(id); // shows as before; retried on the next visit
      return 0;
    })));
    changed += counts.reduce((a, b) => a + b, 0);
  }
  return changed;
}

async function reconcileMilestone(workspaceId, milestoneId) {
  if (!workspaceId || !milestoneId) return null;
  const [m, txns] = await Promise.all([
    base44.entities.PaymentMilestone.get(milestoneId),
    base44.entities.FinancialTransaction.filter(
      { workspace_id: workspaceId, milestone_id: milestoneId, transaction_type: "CLIENT_RECEIPT", status: "ACTIVE" },
      "-transaction_date", 200
    ),
  ]);
  if (!m || m.workspace_id !== workspaceId) return null;
  const paid = round2((txns || []).reduce((s, t) => s + (Number(t.amount) || 0), 0));
  const due = Number(m.due_amount) || 0;
  const status = computeMilestoneStatus(paid, due, m.due_date || "");
  return base44.entities.PaymentMilestone.update(milestoneId, { paid_amount: paid, status });
}

async function reconcileAfterTransactionChange(workspaceId, invoiceId, milestoneId, eventId) {
  // The invoice and the milestone are different rows, so they are brought up to date together. The event-wide pass
  // runs after both: it rewrites the same invoices and milestones, so it must have the last word.
  const results = {};
  await Promise.all([
    invoiceId ? reconcileInvoice(workspaceId, invoiceId).then((r) => { results.invoice = r; }).catch(() => {}) : null,
    milestoneId ? reconcileMilestone(workspaceId, milestoneId).then((r) => { results.milestone = r; }).catch(() => {}) : null,
  ]);
  if (eventId) { try { await reconcileEventInvoices(workspaceId, eventId); } catch { /* */ } }
  return results;
}

// ---- Simple CRUD creates ----

// createTeamMember — direct create with auto-color + self enforcement
export async function createTeamMember(payload) {
  const { workspace_id, ...rest } = payload;
  return createWithPlanCheck("createTeamMember", payload, () => createTeamMemberDirect(payload));
}

// The direct version: same Self rule and colour pick, no server plan check.
async function createTeamMemberDirect(payload) {
  const { workspace_id, ...rest } = payload;
  // One lookup serves both the single-Self check and the colour pick.
  const existing = (rest.is_self || !rest.color)
    ? await base44.entities.TeamMember.filter({ workspace_id }, "name", 500)
    : [];
  // Enforce single Self per workspace
  if (rest.is_self && (existing || []).some((m) => m.is_self === true)) {
    throw { data: { error: "Self is already assigned to another member in this workspace." } };
  }
  // Auto-assign color if not provided
  if (!rest.color) {
    const palette = ["#0d9488","#6366f1","#ec4899","#f59e0b","#8b5cf6","#ef4444","#14b8a6","#f97316","#3b82f6","#84cc16","#a855f7","#06b6d4"];
    const usedColors = new Set((existing || []).map((m) => m.color).filter(Boolean));
    rest.color = palette.find((c) => !usedColors.has(c)) || palette[(existing?.length || 0) % palette.length];
  }
  return base44.entities.TeamMember.create({ ...rest, workspace_id });
}

// createEvent — direct create
export async function createEvent(payload) {
  return base44.entities.Event.create(payload);
}

// createLead — direct create
export async function createLead(payload) {
  return base44.entities.Lead.create(payload);
}

// Creates go through the server functions, which check the plan limit (createService / createTeamMember).
// If the server answers (limit reached, not allowed, bad request) that answer is final. If the function cannot be
// reached at all, fall back to the direct create so adding still works.
async function createWithPlanCheck(fn, payload, direct) {
  try {
    return await invokeEdgeFunction(fn, payload);
  } catch (err) {
    if ([400, 401, 403, 409].includes(err?.status)) throw err;
    return direct();
  }
}

// createService — plan-checked on the server, with the direct create as a fallback
export async function createService(payload) {
  return createWithPlanCheck("createService", payload, () => base44.entities.Service.create(payload));
}

// createTeamAssignment — direct create + sync team_member_ids on event
export async function createTeamAssignment(payload) {
  const { workspace_id, event_id, team_member_id, ...rest } = payload;
  // Fetch the independent lookups in one parallel round-trip (duplicate check,
  // member for the SELF guard, event for the team_member_ids sync below).
  const [existing, member, eventRecord] = await Promise.all([
    base44.entities.EventTeamAssignment.filter({
      workspace_id, event_id, team_member_id, assignment_status: "assigned"
    }),
    base44.entities.TeamMember.get(team_member_id),
    base44.entities.Event.get(event_id).catch(() => null)
  ]);
  if (existing && existing.length > 0) {
    throw { data: { error: "ALREADY_ASSIGNED", message: "This member is already assigned to this event." } };
  }
  // SELF guard — only one self per event
  if (member && member.is_self) {
    const selfAssignments = await base44.entities.EventTeamAssignment.filter({
      workspace_id, event_id, assignment_status: "assigned"
    });
    const others = await Promise.all((selfAssignments || []).map((a) => base44.entities.TeamMember.get(a.team_member_id)));
    if (others.some((m) => m && m.is_self)) {
      throw { data: { error: "SELF_ALREADY_ASSIGNED", message: "Owner / Self is already assigned to this event." } };
    }
  }
  const saved = await base44.entities.EventTeamAssignment.create({
    ...rest, workspace_id, event_id, team_member_id, assignment_status: "assigned"
  });
  // Sync team_member_ids on the event
  try {
    const ev = eventRecord;
    if (ev) {
      const currentIds = Array.isArray(ev.team_member_ids) ? [...ev.team_member_ids] : [];
      if (!currentIds.includes(team_member_id)) {
        currentIds.push(team_member_id);
        // Not awaited: the assignment is already saved, so the caller needn't wait for this bookkeeping.
        base44.entities.Event.update(event_id, { team_member_ids: currentIds }).catch(() => {});
      }
    }
  } catch { /* non-critical */ }
  return saved;
}

// ---- Payment operations ----

// recordPayment — team or service payment with SELF guard
export async function recordPayment(params) {
  const {
    kind, workspace_id, event_id,
    assignment_id, team_member_id, service_assignment_id,
    amount, payment_method, transaction_date,
    reference_number, notes, financial_year_id,
    // Rows the screen already has loaded (the event page): used for the checks instead of fetching them again, so
    // the payment is saved in one trip and shows at once. Only used when they are the same rows being paid.
    known = {}
  } = params;

  const amt = Number(amount);
  if (!amt || isNaN(amt) || amt <= 0) throw { data: { error: "Amount must be greater than zero." } };
  if (!financial_year_id) throw { data: { error: "financial_year_id required" } };

  const use = (row, id) => (row && row.id === id ? row : null);
  const kEvent = use(known.event, event_id);
  const kAssignment = kind === "team" ? use(known.assignment, assignment_id) : null;
  const kMember = kind === "team" ? use(known.member, team_member_id) : null;
  const kService = kind === "service" ? use(known.serviceAssignment, service_assignment_id) : null;
  // Fetch whatever the screen didn't have, in one parallel round-trip.
  const [ev, a, member, sa] = await Promise.all([
    kEvent || base44.entities.Event.get(event_id),
    kind === "team" ? (kAssignment || base44.entities.EventTeamAssignment.get(assignment_id)) : null,
    kind === "team" ? (kMember || base44.entities.TeamMember.get(team_member_id)) : null,
    kind === "service" ? (kService || base44.entities.EventServiceAssignment.get(service_assignment_id)) : null
  ]);
  if (!ev || ev.workspace_id !== workspace_id) throw { data: { error: "Event not found in this workspace." } };

  let payloadMemberId = "";
  let teamAssignmentId = "";
  let expenseCategoryName = "";
  let transactionType = "";

  if (kind === "team") {
    if (!a || a.workspace_id !== workspace_id || a.event_id !== event_id) {
      throw { data: { error: "Assignment not found for this event." } };
    }
    if (!member || member.workspace_id !== workspace_id) {
      throw { data: { error: "Team member not found in this workspace." } };
    }
    if (member.is_self) {
      throw { data: { error: "SELF_PAYMENT_BLOCKED", message: "The workspace owner cannot be paid as a team member." } };
    }
    payloadMemberId = team_member_id;
    teamAssignmentId = assignment_id;
    transactionType = "TEAM_PAYMENT";
  } else if (kind === "service") {
    if (!sa || sa.workspace_id !== workspace_id || sa.event_id !== event_id) {
      throw { data: { error: "Service assignment not found for this event." } };
    }
    if (sa.provider_id) {
      const provider = use(known.provider, sa.provider_id) || await base44.entities.TeamMember.get(sa.provider_id);
      if (provider && provider.workspace_id === workspace_id && provider.is_self) {
        throw { data: { error: "SELF_PAYMENT_BLOCKED", message: "The workspace owner cannot be paid as a service provider." } };
      }
    }
    expenseCategoryName = `Service: ${sa.service_name_snapshot || ""}`;
    transactionType = "BUSINESS_EXPENSE";
  } else {
    throw { data: { error: "kind must be 'team' or 'service'." } };
  }

  const create = () => base44.entities.FinancialTransaction.create({
    workspace_id, financial_year_id, event_id,
    transaction_type: transactionType,
    team_member_id: payloadMemberId || undefined,
    team_assignment_id: teamAssignmentId || undefined,
    service_assignment_id: kind === "service" ? service_assignment_id : undefined,
    expense_category_name_snapshot: expenseCategoryName || undefined,
    amount: amt, payment_method: payment_method || "Cash",
    transaction_date, reference_number: (reference_number || "").trim(),
    notes: (notes || "").trim(), status: "ACTIVE"
  });

  // Nothing came from the screen: everything above was just read from the server.
  if (!kEvent && !kAssignment && !kMember && !kService) return create();

  // Rows from the screen can be old (e.g. the booking or member was deleted on another phone). Save and re-read them
  // at the same time, so it's still one trip; if one is gone or moved, the payment is taken back and we say why.
  // Only "no such row" means gone; a slow or failed re-read keeps the row the screen had (the payment stays).
  const fresh = (p, had) => p.catch((err) => (err?.code === "PGRST116" ? null : had));
  const recheck = async () => {
    const [fe, fa, fm, fs] = await Promise.all([
      kEvent ? fresh(base44.entities.Event.get(event_id), ev) : ev,
      kAssignment ? fresh(base44.entities.EventTeamAssignment.get(assignment_id), a) : a,
      kMember ? fresh(base44.entities.TeamMember.get(team_member_id), member) : member,
      kService ? fresh(base44.entities.EventServiceAssignment.get(service_assignment_id), sa) : sa
    ]);
    if (!fe || fe.workspace_id !== workspace_id) return "This booking was deleted or moved. Please refresh and try again.";
    if (kind === "team" && (!fa || fa.workspace_id !== workspace_id || fa.event_id !== event_id)) return "This team assignment was removed. Please refresh and try again.";
    if (kind === "team" && (!fm || fm.workspace_id !== workspace_id)) return "This team member was removed. Please refresh and try again.";
    if (kind === "team" && fm?.is_self) return "The workspace owner cannot be paid as a team member.";
    if (kind === "service" && (!fs || fs.workspace_id !== workspace_id || fs.event_id !== event_id)) return "This service was removed from the booking. Please refresh and try again.";
    return "";
  };
  const [saved, checked] = await Promise.allSettled([create(), recheck()]);
  const problem = checked.status === "fulfilled" ? checked.value : "";
  if (problem) {
    let kept = false;
    if (saved.status === "fulfilled") {
      try { await base44.entities.FinancialTransaction.delete(saved.value.id); } catch {
        // Can't be deleted (e.g. a completed job's payments are locked): void it instead, so it never counts and a
        // retry doesn't double it. Voiding is owner-only; if that fails too, say the entry is still there.
        try { await base44.entities.FinancialTransaction.update(saved.value.id, { status: "VOID", void_reason: problem }); } catch { kept = true; }
      }
    }
    throw { data: { error: kept ? `${problem} The payment was still recorded (this job's payments are locked), so don't add it again; ask the owner to void it if needed.` : problem } };
  }
  if (saved.status === "rejected") throw saved.reason;
  return saved.value;
}

// recordInvoicePayment — create CLIENT_RECEIPT + update invoice + reconcile milestone
export async function recordInvoicePayment(params) {
  const { workspace_id, invoice_id, amount, payment_method, transaction_date,
    reference_number, notes, financial_year_id } = params;

  const amt = Number(amount);
  if (!amt || isNaN(amt) || amt <= 0) throw { data: { error: "Amount must be greater than zero." } };
  if (!financial_year_id) throw { data: { error: "financial_year_id required" } };

  // The invoice, the reference-number check and the payments so far are all read in one round-trip.
  const ref = String(reference_number || "").trim();
  const [inv, sameRef, existingTxns] = await Promise.all([
    base44.entities.Invoice.get(invoice_id),
    ref ? base44.entities.FinancialTransaction.filter({ workspace_id, invoice_id, reference_number: ref, status: "ACTIVE" }, "-transaction_date", 5) : null,
    base44.entities.FinancialTransaction.filter({ workspace_id, invoice_id, transaction_type: "CLIENT_RECEIPT", status: "ACTIVE" }, "-transaction_date", 200),
  ]);
  if (!inv || inv.workspace_id !== workspace_id) throw { data: { error: "Invoice not found in this workspace." } };
  if (inv.status === "cancelled") throw { data: { error: "Cannot record payments on a cancelled invoice." } };
  if (inv.status === "draft") throw { data: { error: "Invoice must be issued before recording payments." } };

  // Duplicate prevention
  if (sameRef && sameRef.length > 0) {
    throw { data: { error: "DUPLICATE_PAYMENT", message: "A payment with this reference number already exists." } };
  }

  const currentPaid = round2((existingTxns || []).reduce((s, t) => s + (Number(t.amount) || 0), 0));
  const grandTotal = Number(inv.grand_total) || 0;
  const newPaidAmount = round2(currentPaid + amt);

  if (newPaidAmount > grandTotal + 0.01) {
    throw { data: { error: "OVERPAYMENT_PREVENTED", message: `Payment would exceed invoice total. Current: ${currentPaid}, Total: ${grandTotal}` } };
  }

  const txn = await base44.entities.FinancialTransaction.create({
    workspace_id, financial_year_id,
    event_id: inv.event_id || undefined, invoice_id,
    client_id: inv.client_id || undefined, milestone_id: inv.milestone_id || undefined,
    transaction_type: "CLIENT_RECEIPT", amount: amt,
    payment_method: payment_method || "UPI", transaction_date,
    reference_number: (reference_number || "").trim(), notes: (notes || "").trim(),
    status: "ACTIVE"
  });

  const balanceDue = round2(Math.max(0, grandTotal - newPaidAmount));
  const newStatus = deriveInvoiceStatus({ grand_total: grandTotal, amount_paid: newPaidAmount, due_date: inv.due_date, status: inv.status });
  await base44.entities.Invoice.update(invoice_id, { amount_paid: newPaidAmount, balance_due: balanceDue, status: newStatus });

  if (inv.milestone_id) {
    try { await reconcileMilestone(workspace_id, inv.milestone_id); } catch { /* */ }
  }
  // Other payments for the same event may also count towards this invoice (and the next one).
  let finalPaid = newPaidAmount, finalBalance = balanceDue, finalStatus = newStatus;
  if (inv.event_id) {
    try {
      await reconcileEventInvoices(workspace_id, inv.event_id);
      const fresh = await base44.entities.Invoice.get(invoice_id);
      if (fresh) { finalPaid = Number(fresh.amount_paid) || 0; finalBalance = Number(fresh.balance_due) || 0; finalStatus = fresh.status; }
    } catch { /* the figures above are right for this payment */ }
  }

  return { success: true, transaction_id: txn.id, invoice_id, amount_paid: finalPaid, balance_due: finalBalance, status: finalStatus };
}

// voidTransaction — soft-delete + reconcile
export async function voidTransaction(workspaceId, transactionId, reason = "") {
  const txn = await base44.entities.FinancialTransaction.get(transactionId);
  if (!txn || txn.workspace_id !== workspaceId) throw { data: { error: "Transaction not found." } };
  if (txn.status === "VOID") throw { data: { error: "Transaction is already voided." } };
  const invoiceId = txn.invoice_id || "";
  const milestoneId = txn.milestone_id || "";
  // On a completed job the database requires a reason (and only the owner may void); it also stamps who / when.
  await base44.entities.FinancialTransaction.update(transactionId, { status: "VOID", ...(reason ? { void_reason: String(reason).trim() } : {}) });
  const reconciled = await reconcileAfterTransactionChange(workspaceId, invoiceId, milestoneId, txn.event_id || "");
  return { success: true, transaction_id: transactionId, voided: true, ...reconciled };
}

// deleteTransaction — hard delete + reconcile
export async function deleteTransactionFn(workspaceId, transactionId) {
  const txn = await base44.entities.FinancialTransaction.get(transactionId);
  if (!txn || txn.workspace_id !== workspaceId) throw { data: { error: "Transaction not found." } };
  const invoiceId = txn.invoice_id || "";
  const milestoneId = txn.milestone_id || "";
  await base44.entities.FinancialTransaction.delete(transactionId);
  const reconciled = await reconcileAfterTransactionChange(workspaceId, invoiceId, milestoneId, txn.event_id || "");
  return { success: true, transaction_id: transactionId, deleted: true, ...reconciled };
}

// editTransaction — update + reconcile
export async function editTransaction(workspaceId, transactionId, changes) {
  const txn = await base44.entities.FinancialTransaction.get(transactionId);
  if (!txn || txn.workspace_id !== workspaceId) throw { data: { error: "Transaction not found." } };
  const updates = {};
  if (changes.amount !== undefined) updates.amount = Number(changes.amount);
  if (changes.payment_method !== undefined) updates.payment_method = changes.payment_method;
  if (changes.transaction_date !== undefined) updates.transaction_date = changes.transaction_date;
  if (changes.reference_number !== undefined) updates.reference_number = changes.reference_number;
  if (changes.notes !== undefined) updates.notes = changes.notes;
  if (changes.financial_year_id !== undefined) updates.financial_year_id = changes.financial_year_id;
  await base44.entities.FinancialTransaction.update(transactionId, updates);
  const reconciled = await reconcileAfterTransactionChange(workspaceId, txn.invoice_id || "", txn.milestone_id || "", txn.event_id || "");
  return { success: true, transaction_id: transactionId, ...reconciled };
}

// ---- Toggle operations ----

// togglePublicLink — update Quotation with token generation
export async function togglePublicLink(params) {
  const { quotation_id, enabled, quotation_link_enabled, hide_team_names, portal_password } = params;
  const q = await base44.entities.Quotation.get(quotation_id);
  if (!q) throw { data: { error: "Quotation not found" } };
  const updates = {};
  if (enabled !== undefined) {
    updates.public_link_enabled = !!enabled;
    if (enabled && !q.public_token) updates.public_token = generateSecureToken();
  }
  // The quotation signing link (/q/<token>) has its own switch, independent of the project portal.
  if (quotation_link_enabled !== undefined) {
    updates.quotation_link_enabled = !!quotation_link_enabled;
    if (quotation_link_enabled && !q.public_token) updates.public_token = generateSecureToken();
  }
  if (hide_team_names !== undefined) updates.hide_team_names = !!hide_team_names;
  if (portal_password !== undefined) updates.client_access_password = portal_password ? String(portal_password).trim() : "";
  const updated = await base44.entities.Quotation.update(quotation_id, updates);
  return {
    public_link_enabled: !!updated.public_link_enabled,
    quotation_link_enabled: !!updated.quotation_link_enabled,
    public_token: updated.public_token || "",
    hide_team_names: !!updated.hide_team_names,
    client_access_password: updated.client_access_password || "",
    portal_view_count: Number(updated.portal_view_count) || 0,
    portal_first_viewed_at: updated.portal_first_viewed_at || "",
    portal_latest_viewed_at: updated.portal_latest_viewed_at || ""
  };
}

// toggleInvoicePublicLink — update Invoice with token generation
export async function toggleInvoicePublicLinkFn(invoiceId, enabled) {
  const inv = await base44.entities.Invoice.get(invoiceId);
  if (!inv) throw { data: { error: "Invoice not found" } };
  const updates = {};
  if (enabled !== undefined) {
    updates.public_link_enabled = !!enabled;
    if (enabled && !inv.public_token) updates.public_token = generateSecureToken();
  }
  const updated = await base44.entities.Invoice.update(invoiceId, updates);
  return {
    public_link_enabled: !!updated.public_link_enabled,
    public_token: updated.public_token || "",
    portal_view_count: Number(updated.portal_view_count) || 0,
    portal_first_viewed_at: updated.portal_first_viewed_at || "",
    portal_latest_viewed_at: updated.portal_latest_viewed_at || ""
  };
}

// ---- Portal access (team member) ----

export async function enableTeamPortalAccess(params) {
  const { team_member_id, workspace_id, action } = params;
  const member = await base44.entities.TeamMember.get(team_member_id);
  if (!member || member.workspace_id !== workspace_id) throw { data: { error: "Team member not found" } };
  if (member.is_self) throw { data: { error: "Portal access is not available for the workspace owner" } };

  if (action === "disable") {
    await base44.entities.TeamMember.update(team_member_id, CLEARED_PORTAL_FIELDS);
    return { success: true, enabled: false };
  }

  // Already enabled: hand back the existing link + password untouched, so sharing again never
  // invalidates what the team member already has.
  const alreadyOn = !!member.portal_access_enabled && !!member.portal_access_token;
  if (alreadyOn && member.portal_password_plain) {
    return {
      success: true, enabled: true, reused: true, password: member.portal_password_plain,
      login_url: `${window.location.origin}/team-login/${member.portal_access_token}`,
      access_token: member.portal_access_token, changed_at: member.portal_password_changed_at || null
    };
  }

  const accessToken = alreadyOn ? member.portal_access_token : generateSecureToken();
  const password = generatePassword();
  const update = {
    ...(await buildPasswordUpdate(alreadyOn ? member.portal_password_hash : "", password)),
    portal_access_token: accessToken, portal_access_enabled: true
  };
  await base44.entities.TeamMember.update(team_member_id, update);
  return {
    success: true, enabled: true, reused: false, password,
    login_url: `${window.location.origin}/team-login/${accessToken}`,
    access_token: accessToken, changed_at: update.portal_password_changed_at
  };
}

export async function updateTeamPortalPassword(params) {
  const { team_member_id } = params;
  const member = await base44.entities.TeamMember.get(team_member_id);
  const password = generatePassword();
  const update = await buildPasswordUpdate(member?.portal_password_hash || "", password);
  await base44.entities.TeamMember.update(team_member_id, update);
  return { password, changed_at: update.portal_password_changed_at, grace_until: update.portal_prev_password_until || null };
}

// ---- Quotation acceptance sync ----

export async function syncQuotationAcceptance(workspaceId, quotationId) {
  const quotation = await base44.entities.Quotation.get(quotationId);
  if (!quotation || quotation.workspace_id !== workspaceId) throw { data: { error: "Quotation not found" } };
  if (quotation.status !== "accepted") throw { data: { error: "Quotation must be accepted before syncing" } };

  const items = await base44.entities.QuotationItem.filter({ workspace_id: workspaceId, quotation_id: quotationId }, "sort_order", 500);

  let clientSnapshot = null, eventSnapshot = null;
  try { clientSnapshot = JSON.parse(quotation.client_snapshot || "{}"); } catch { /* */ }
  try { eventSnapshot = JSON.parse(quotation.event_snapshot || "{}"); } catch { /* */ }

  // 1. Create or update event
  let event = null, eventCreated = false;
  if (quotation.event_id) {
    try { event = await base44.entities.Event.get(quotation.event_id); if (!event || event.workspace_id !== workspaceId) event = null; } catch { /* */ }
  }
  // An event can have several accepted quotations (main + add-on). Its dates, total, team and services follow ALL of
  // them together, so syncing one never wipes out what another added. With one quotation this is exactly as before.
  const group = event ? await acceptedQuotationsOfEvent(base44, workspaceId, event.id, quotation) : [quotation];
  const itemsByQuote = await Promise.all(group.map((q) => (q.id === quotationId
    ? Promise.resolve(items || [])
    : base44.entities.QuotationItem.filter({ workspace_id: workspaceId, quotation_id: q.id }, "sort_order", 500).catch(() => []))));
  const allItems = itemsByQuote.flat();
  const quoteNumbers = group.map((q) => q.quotation_number).filter(Boolean).join(", ") || quotation.quotation_number;

  // The quotation stores a start/end range plus excluded_dates (it has no event_dates column), so the
  // event's days are the range minus the excluded ones — exactly what was selected on the quotation(s).
  const datesOf = (q) => {
    if (!q.start_date) return [];
    const d = includedDates(q.start_date, q.end_date || q.start_date, q.excluded_dates || []);
    return d.length ? d : [q.start_date];
  };
  let eventDates = [...new Set(group.flatMap(datesOf))].sort();
  const eventPayload = {
    client_id: quotation.client_id || "",
    title: clientSnapshot?.name ? `${clientSnapshot.name} — ${quotation.project_title || quotation.quotation_number}` : (quotation.project_title || quotation.quotation_number),
    event_type: eventSnapshot?.event_type || "",
    start_date: eventDates[0] || quotation.start_date || quotation.quotation_date,
    end_date: eventDates[eventDates.length - 1] || quotation.end_date || quotation.start_date || quotation.quotation_date,
    event_dates: eventDates,
    venue: eventSnapshot?.venue || "", venue_address: eventSnapshot?.venue_address || "",
    contract_value: combinedTotal(group),
    status: "upcoming", description: quotation.project_summary || "",
    notes: `Auto-synced from quotation ${quotation.quotation_number}`
  };
  if (event) {
    // An existing event keeps its identity: the title (and anything the user typed on the event
    // itself — type, venue, description, notes) is never overwritten by the quotation. Only the
    // schedule, value and client link follow the quotation.
    const updateData = {
      client_id: eventPayload.client_id || event.client_id || "",
      start_date: eventPayload.start_date,
      end_date: eventPayload.end_date,
      event_dates: eventPayload.event_dates,
      contract_value: eventPayload.contract_value,
      status: eventPayload.status,
      event_type: event.event_type || eventPayload.event_type,
      venue: event.venue || eventPayload.venue,
      venue_address: event.venue_address || eventPayload.venue_address,
      description: event.description || eventPayload.description,
    };
    if (event.status === "in-progress" || event.status === "completed") delete updateData.status;
    event = await base44.entities.Event.update(event.id, updateData);
  } else {
    event = await base44.entities.Event.create({ workspace_id: workspaceId, ...eventPayload });
    eventCreated = true;
  }
  const teamSynced = [], serviceSynced = [], milestonesSynced = [];

  // 1b. Day times from the quotation go to the event's Day plan — only for days that have no time of their own yet,
  // so a time typed on the event is never overwritten.
  try {
    const dayTimes = quotationDayTimes(allItems);
    const timedDates = Object.keys(dayTimes);
    if (timedDates.length) {
      const dayRows = await base44.entities.EventDayAssignment.filter({ workspace_id: workspaceId, event_id: event.id }, "date", 1000);
      for (const d of timedDates) {
        const row = (dayRows || []).find((r) => r.date === d);
        if (row?.start_time) continue;
        const times = { start_time: dayTimes[d].start, end_time: dayTimes[d].end || null };
        if (row) await base44.entities.EventDayAssignment.update(row.id, times);
        else await base44.entities.EventDayAssignment.create({ workspace_id: workspaceId, event_id: event.id, date: d, ...times });
      }
    }
  } catch { /* timing is optional; never block the sync */ }

  // 2. Sync team assignments
  // A person on several quotations of the event gets one assignment covering all their lines (dates and amounts added).
  const teamItems = allItems.filter((it) => it.item_type === "team" && it.team_member_id);
  const teamByMember = {};
  for (const it of teamItems) { (teamByMember[it.team_member_id] = teamByMember[it.team_member_id] || []).push(it); }
  // A quotation team line stores the ROLE name in `description`; its reference_id is the member's id once a
  // member is picked. Look the role up by name so the event gets the role chosen in the quotation (e.g. Hybrid
  // Photographer for someone whose main role is Reg Photographer), not the member's id.
  const roleRows = teamItems.length ? await base44.entities.TeamRole.filter({ workspace_id: workspaceId }, "name", 500) : [];
  const roleByName = {};
  for (const r of roleRows || []) roleByName[String(r.name || "").trim().toLowerCase()] = r.id;
  for (const [memberId, memberItems] of Object.entries(teamByMember)) {
    const first = memberItems[0];
    const agreedRate = memberItems.reduce((s, it) => s + (Number(it.line_total) || 0), 0);
    const workingDates = [...new Set(memberItems.map((it) => it.day_date).filter(Boolean))].sort();
    const existing = await base44.entities.EventTeamAssignment.filter({ workspace_id: workspaceId, event_id: event.id, team_member_id: memberId, assignment_status: "assigned" });
    const data = {
      // A person quoted in several roles gets ONE assignment: "Reg Photographer & Hybrid Photographer",
      // with the amounts of all their lines added together (agreedRate above).
      role_id: roleByName[String(first.description || "").trim().toLowerCase()] || null,
      role_name_snapshot: [...new Set(memberItems.map((it) => String(it.description || "").trim()).filter(Boolean))].join(" & "),
      member_type_snapshot: first.member_type || "",
      agreed_rate: agreedRate, rate_type: first.rate_type || "Per Event",
      working_dates: workingDates, booking_start_date: workingDates[0] || "", booking_end_date: workingDates[workingDates.length - 1] || "",
      notes: `Synced from quotation ${quoteNumbers}`
    };
    if (existing && existing.length > 0) await base44.entities.EventTeamAssignment.update(existing[0].id, data);
    else await base44.entities.EventTeamAssignment.create({ workspace_id: workspaceId, event_id: event.id, team_member_id: memberId, assignment_status: "assigned", ...data });
    teamSynced.push({ member_id: memberId });
  }
  await base44.entities.Event.update(event.id, { team_member_ids: Object.keys(teamByMember) });

  // 3. Sync service assignments
  const serviceItems = allItems.filter((it) => it.item_type === "service" && it.reference_id);
  const serviceByRef = {};
  for (const it of serviceItems) { (serviceByRef[it.reference_id] = serviceByRef[it.reference_id] || []).push(it); }
  for (const [serviceId, svcItems] of Object.entries(serviceByRef)) {
    const first = svcItems[0];
    const agreedRate = svcItems.reduce((s, it) => s + (Number(it.line_total) || 0), 0);
    const isAddon = svcItems.some((it) => it.is_addon);
    const existing = await base44.entities.EventServiceAssignment.filter({ workspace_id: workspaceId, event_id: event.id, service_id: serviceId, assignment_status: "assigned" });
    const data = { service_name_snapshot: first.name || "", agreed_rate: agreedRate, rate_type: first.rate_type || "Fixed", is_addon: isAddon, notes: `Synced from quotation ${quoteNumbers}` };
    if (existing && existing.length > 0) await base44.entities.EventServiceAssignment.update(existing[0].id, data);
    else await base44.entities.EventServiceAssignment.create({ workspace_id: workspaceId, event_id: event.id, service_id: serviceId, assignment_status: "assigned", ...data });
    serviceSynced.push({ service_id: serviceId });
  }
  await base44.entities.Event.update(event.id, { service_ids: Object.keys(serviceByRef) });

  // 4. Sync milestones
  let milestones = [];
  try { milestones = JSON.parse(quotation.payment_schedule_json || "[]"); } catch { /* */ }
  const grandTotal = Number(quotation.grand_total) || 0;
  // A revision (Q-001-R2) takes over the milestones its older revision (Q-001) created on this event, so the event never
  // holds two payment schedules for one quotation. Nothing is deleted; payments stay linked to the same milestones.
  try {
    if (event) {
      const fam = familyKey(quotation);
      const evQuotes = await base44.entities.Quotation.filter({ workspace_id: workspaceId, event_id: event.id });
      const olderIds = new Set((evQuotes || []).filter((q) => q.id !== quotationId && familyKey(q) === fam).map((q) => q.id));
      if (olderIds.size) {
        const evMilestones = await base44.entities.PaymentMilestone.filter({ workspace_id: workspaceId, event_id: event.id });
        const names = new Set((evMilestones || []).filter((m) => m.quotation_id === quotationId).map((m) => m.name));
        for (const m of (evMilestones || []).filter((x) => olderIds.has(x.quotation_id))) {
          if (names.has(m.name)) continue; // this revision already has its own milestone of that name
          await base44.entities.PaymentMilestone.update(m.id, { quotation_id: quotationId });
          names.add(m.name);
        }
      }
    }
  } catch { /* never block the sync */ }
  const existingMilestones = await base44.entities.PaymentMilestone.filter({ workspace_id: workspaceId, quotation_id: quotationId }, "sort_order", 100);
  for (let i = 0; i < milestones.length; i++) {
    const m = milestones[i];
    if (!m.name || !m.name.trim()) continue;
    const value = Math.max(0, Number(m.value) || 0);
    const dueAmount = m.type === "fixed" ? round2(value) : round2((grandTotal * value) / 100);
    let calculatedDueDate = m.due_date || "";
    if (m.due_date_type === "on_signing") calculatedDueDate = quotation.quotation_date || "";
    else if (m.due_date_type === "event_day") calculatedDueDate = event.start_date || "";
    else if (m.due_date_type === "day_after_event") {
      const endDate = event.end_date || event.start_date || "";
      if (endDate) { const d = new Date(endDate + "T00:00:00"); d.setDate(d.getDate() + 1); calculatedDueDate = d.toISOString().slice(0, 10); }
    }
    const existing = (existingMilestones || []).find((em) => em.name === m.name);
    const data = { event_id: event.id, client_id: quotation.client_id || null, name: m.name.trim(), description: m.due_condition || "", sort_order: i, milestone_type: m.type || "percent", milestone_value: value, due_amount: dueAmount, due_condition: m.due_condition || "", due_date: calculatedDueDate || null };
    if (existing) await base44.entities.PaymentMilestone.update(existing.id, { ...data, paid_amount: Number(existing.paid_amount) || 0 });
    else await base44.entities.PaymentMilestone.create({ workspace_id: workspaceId, quotation_id: quotationId, paid_amount: 0, status: "upcoming", ...data });
    milestonesSynced.push({ name: data.name });
  }

  // 5. Update quotation
  await base44.entities.Quotation.update(quotationId, { event_id: event.id, sync_pending: false, sync_completed_at: new Date().toISOString() });
  return {
    ok: true,
    event: { id: event.id, title: event.title, created: eventCreated },
    team_synced: teamSynced, service_synced: serviceSynced, milestones_synced: milestonesSynced
  };
}

// ---- Upgrade request ----

// One free month per workspace: used once the workspace has EVER had Pro given by Kramasha (a gift = source ADMIN,
// or the launch month = PROMOTIONAL), or once its request was turned down (each request is reviewed once).
// Paid (Razorpay) Pro never counts. (Requests auto-closed because the workspace was already Pro are APPROVED, not counted.)
export async function freeMonthUsed(workspace_id) {
  const [subs, rejected] = await Promise.all([
    base44.entities.WorkspaceSubscription.filter({ workspace_id }),
    base44.entities.UpgradeRequest.filter({ workspace_id, status: "REJECTED" }),
  ]);
  return (subs || []).some((x) => x.source === "ADMIN" || x.source === "PROMOTIONAL") || (rejected || []).length > 0;
}

export async function submitUpgradeRequest(params) {
  const { workspace_id, requested_plan, requested_pricing_id, note } = params;
  // One open request per workspace: a second tap (or another device) returns the one already sent.
  const open = await base44.entities.UpgradeRequest.filter({ workspace_id, status: "PENDING" });
  if (open?.length) return open[0];
  if (await freeMonthUsed(workspace_id)) throw new Error("A free month has already been used or reviewed for this workspace.");
  return base44.entities.UpgradeRequest.create({
    workspace_id, requested_plan: requested_plan || "PRO",
    requested_pricing_id: requested_pricing_id || "",
    status: "PENDING", requested_at: new Date().toISOString(), note: note || ""
  });
}

// ---- Generate notifications ----
// Moved to notificationService.js — see generateNotifications() and createNotification().
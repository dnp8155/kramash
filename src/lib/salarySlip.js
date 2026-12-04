// Salary slip for one team member (Team → member page → Salary slip): the work done and the payments made in a
// chosen period, and what is still due. Pure functions, so the numbers are easy to test; salarySlipPdf.js draws it.
//
// The numbers follow the member's Statement card (personStatementService), so the two always agree:
// - Work = their active team roles (agreed rate) plus any services they provide (agreed amount), each counted on
//   its first working day. A booking that spans two months is counted in the month it starts.
// - Payments = team payments to them, plus payments for their services, by payment date. Voided ones never count.
// - Balance = all work started up to the end of the period (or today, if that is earlier) minus everything paid up
//   to then, the same "work started" idea as the Statement's Due Now. Below zero, it was paid in advance.

const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// The ready-made periods in the picker. today: "YYYY-MM-DD" (local). fyStartMonth: the business's financial year
// start (Preferences; 4 = April, the Indian default).
export function slipPeriod(kind, today, fyStartMonth = 4) {
  const [y, m] = today.split("-").map(Number);
  const first = (yy, mm) => new Date(yy, mm - 1, 1);
  const last = (yy, mm) => new Date(yy, mm, 0);
  if (kind === "last_month") {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    return { from: isoDay(first(py, pm)), to: isoDay(last(py, pm)) };
  }
  if (kind === "this_fy") {
    const sm = Math.min(12, Math.max(1, Number(fyStartMonth) || 4));
    const start = m >= sm ? y : y - 1;
    // Starts on the 1st of the start month and ends the day before it a year later (1 Jan → 31 Dec of the same year).
    return { from: isoDay(first(start, sm)), to: isoDay(new Date(start + 1, sm - 1, 0)) };
  }
  return { from: isoDay(first(y, m)), to: isoDay(last(y, m)) };
}

// The day a piece of work counts on, the same way the Statement decides it has started: a role's booking start,
// else its first working day, else the event's start; a service, the event's start.
export function workDay(assignment, event, kind = "role") {
  if (kind === "service") return String(event?.start_date || assignment?.booking_start_date || "").slice(0, 10);
  const wd = Array.isArray(assignment?.working_dates) ? assignment.working_dates.filter(Boolean).slice().sort() : [];
  return String(assignment?.booking_start_date || wd[0] || event?.start_date || "").slice(0, 10);
}

const inRange = (d, from, to) => !!d && d >= from && d <= to;
const num = (v) => Number(v) || 0;

// person: the member's statement (buildPersonStatements) — its teamAssignments and serviceAssignments.
// transactions: the member's FinancialTransaction rows plus the business expenses (for service payments).
export function buildSalarySlip({ person, transactions = [], eventsById = {}, from, to, today }) {
  const team = (person?.teamAssignments || []).filter((a) => a.assignment_status !== "removed");
  const services = (person?.serviceAssignments || []).filter((a) => a.assignment_status !== "removed");
  const memberId = person?.member?.id;
  const svcIds = new Set(services.map((s) => s.id));

  const allWork = [
    ...team.map((a) => {
      const ev = eventsById[a.event_id];
      return { id: a.id, date: workDay(a, ev), title: ev?.title || "Booking", detail: a.role_name_snapshot || "", amount: num(a.agreed_rate), kind: "role" };
    }),
    ...services.map((s) => {
      const ev = eventsById[s.event_id];
      return { id: s.id, date: workDay(s, ev, "service"), title: ev?.title || "Booking", detail: s.service_name_snapshot || "Service", amount: num(s.agreed_rate), kind: "service" };
    }),
  ].sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  const allPayments = transactions
    .filter((t) => t.status === "ACTIVE" && (
      (t.transaction_type === "TEAM_PAYMENT" && memberId && t.team_member_id === memberId) ||
      (t.transaction_type === "BUSINESS_EXPENSE" && t.service_assignment_id && svcIds.has(t.service_assignment_id))
    ))
    .map((t) => {
      const ev = eventsById[t.event_id];
      return {
        id: t.id,
        date: String(t.transaction_date || "").slice(0, 10),
        method: t.payment_method || "",
        reference: t.reference_number || "",
        note: ev?.title || t.notes || "",
        amount: num(t.amount),
      };
    })
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  const work = allWork.filter((w) => inRange(w.date, from, to));
  const payments = allPayments.filter((p) => inRange(p.date, from, to));
  const earned = work.reduce((s, w) => s + w.amount, 0);
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  // Balance is taken at the end of the period, or today if the period ends later: work not started yet isn't due.
  const asOf = today && today < to ? today : to;
  const earnedToDate = allWork.filter((w) => w.date && w.date <= asOf).reduce((s, w) => s + w.amount, 0);
  const paidToDate = allPayments.filter((p) => p.date && p.date <= asOf).reduce((s, p) => s + p.amount, 0);
  const balance = earnedToDate - paidToDate;

  return {
    from, to, asOf, work, payments, earned, paid,
    earnedToDate, paidToDate,
    balanceDue: Math.max(0, balance),
    advance: Math.max(0, -balance),
    empty: work.length === 0 && payments.length === 0,
  };
}

// SS-202611-A1B2C3: the period's month and the end of the member id. Stable for the same member and period.
export function slipNumber(memberId, from) {
  const tail = String(memberId || "").replace(/-/g, "").slice(-6).toUpperCase() || "000000";
  return `SS-${String(from || "").slice(0, 7).replace("-", "")}-${tail}`;
}

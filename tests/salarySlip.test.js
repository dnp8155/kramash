// Salary slip (Team → member page): the numbers for a period, and that the PDF builds.
import { describe, it, expect } from "vitest";
import { buildSalarySlip, slipPeriod, slipNumber, workDay } from "@/lib/salarySlip";
import { generateSalarySlipPdf, salarySlipFilename } from "@/lib/salarySlipPdf";

const member = { id: "11111111-2222-3333-4444-a1b2c3d4e5f6", name: "Amit Kumar", profession: "Photographer", phone: "9825012345" };
const eventsById = {
  e1: { id: "e1", title: "Shah Wedding", start_date: "2026-11-05", end_date: "2026-11-06" },
  e2: { id: "e2", title: "Mehta Reception", start_date: "2026-11-20" },
  e3: { id: "e3", title: "Patel Engagement", start_date: "2026-10-12" },
  e4: { id: "e4", title: "Joshi Birthday", start_date: "2026-12-02" },
};
const person = {
  member,
  teamAssignments: [
    { id: "a1", event_id: "e1", role_name_snapshot: "Lead Photographer", agreed_rate: 8000 },
    { id: "a2", event_id: "e2", role_name_snapshot: "Candid", agreed_rate: 5000, working_dates: ["2026-11-21", "2026-11-20"] },
    { id: "a3", event_id: "e3", role_name_snapshot: "Assistant", agreed_rate: 3000 },
    { id: "a4", event_id: "e4", role_name_snapshot: "Lead Photographer", agreed_rate: 9000 },
    { id: "gone", event_id: "e2", agreed_rate: 99999, assignment_status: "removed" },
  ],
  serviceAssignments: [{ id: "s1", event_id: "e1", service_name_snapshot: "Drone", agreed_rate: 2000 }],
};
const transactions = [
  { id: "t1", status: "ACTIVE", transaction_type: "TEAM_PAYMENT", team_member_id: member.id, amount: 3000, transaction_date: "2026-10-20", payment_method: "UPI" },
  { id: "t2", status: "ACTIVE", transaction_type: "TEAM_PAYMENT", team_member_id: member.id, amount: 6000, transaction_date: "2026-11-10", payment_method: "Cash", event_id: "e1" },
  { id: "t3", status: "ACTIVE", transaction_type: "BUSINESS_EXPENSE", service_assignment_id: "s1", amount: 2000, transaction_date: "2026-11-12", payment_method: "Bank Transfer" },
  { id: "void", status: "VOID", transaction_type: "TEAM_PAYMENT", team_member_id: member.id, amount: 50000, transaction_date: "2026-11-11" },
  { id: "other", status: "ACTIVE", transaction_type: "TEAM_PAYMENT", team_member_id: "someone-else", amount: 7000, transaction_date: "2026-11-11" },
  { id: "rent", status: "ACTIVE", transaction_type: "BUSINESS_EXPENSE", amount: 15000, transaction_date: "2026-11-01" },
];

describe("salary slip periods", () => {
  it("this month, last month (across a new year) and the Indian financial year", () => {
    expect(slipPeriod("this_month", "2026-11-30")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(slipPeriod("this_month", "2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(slipPeriod("last_month", "2027-01-15")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(slipPeriod("this_fy", "2026-11-30")).toEqual({ from: "2026-04-01", to: "2027-03-31" });
    expect(slipPeriod("this_fy", "2027-02-01")).toEqual({ from: "2026-04-01", to: "2027-03-31" });
  });
  it("the financial year follows the business's start month", () => {
    expect(slipPeriod("this_fy", "2026-11-30", 1)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(slipPeriod("this_fy", "2026-03-15", 4)).toEqual({ from: "2025-04-01", to: "2026-03-31" });
  });
  it("work counts on its first working day", () => {
    expect(workDay(person.teamAssignments[1], eventsById.e2)).toBe("2026-11-20");
    expect(workDay(person.teamAssignments[0], eventsById.e1)).toBe("2026-11-05");
  });
});

describe("salary slip numbers", () => {
  const nov = buildSalarySlip({ person, transactions, eventsById, from: "2026-11-01", to: "2026-11-30" });
  it("lists only this period's work (roles and services) and skips removed roles", () => {
    expect(nov.work.map((w) => w.id)).toEqual(["a1", "s1", "a2"]);
    expect(nov.earned).toBe(8000 + 2000 + 5000);
  });
  it("lists only this member's active payments in the period, including service payments", () => {
    expect(nov.payments.map((p) => p.id)).toEqual(["t2", "t3"]);
    expect(nov.paid).toBe(8000);
  });
  it("balance as of the period end includes earlier months", () => {
    // Work up to 30 Nov: 3000 (Oct) + 15000 (Nov) = 18000. Paid up to then: 3000 + 8000 = 11000.
    expect(nov.balanceDue).toBe(7000);
    expect(nov.advance).toBe(0);
  });
  it("work not started yet isn't due: the balance stops at today when the period ends later", () => {
    const s = buildSalarySlip({ person, transactions, eventsById, from: "2026-11-01", to: "2026-11-30", today: "2026-11-15" });
    // Started by 15 Nov: Oct 3000 + 5 Nov 8000 + 2000 = 13000. Paid by then: 3000 + 8000 = 11000.
    expect(s.asOf).toBe("2026-11-15");
    expect(s.balanceDue).toBe(2000);
    expect(s.earned).toBe(15000); // the period still lists all its work
  });
  it("paying ahead shows as an advance, not a negative balance", () => {
    const extra = [...transactions, { id: "adv", status: "ACTIVE", transaction_type: "TEAM_PAYMENT", team_member_id: member.id, amount: 10000, transaction_date: "2026-11-28" }];
    const s = buildSalarySlip({ person, transactions: extra, eventsById, from: "2026-11-01", to: "2026-11-30" });
    expect(s.balanceDue).toBe(0);
    expect(s.advance).toBe(3000);
  });
  it("an empty period is flagged", () => {
    expect(buildSalarySlip({ person, transactions, eventsById, from: "2026-01-01", to: "2026-01-31" }).empty).toBe(true);
  });
  it("slip number and file name are stable", () => {
    expect(slipNumber(member.id, "2026-11-01")).toBe("SS-202611-D4E5F6");
    expect(salarySlipFilename(member, "2026-11-01")).toBe("Salary_Slip_Amit_Kumar_2026-11.pdf");
  });
});

describe("salary slip PDF", () => {
  it("builds a PDF, and a long period runs onto more pages", () => {
    const slip = buildSalarySlip({ person, transactions, eventsById, from: "2026-11-01", to: "2026-11-30" });
    const one = generateSalarySlipPdf({ slip, member, workspace: { name: "Krishna Shah Photography", city: "Vadodara", phone: "98250 00000" }, output: "arraybuffer" });
    expect(new TextDecoder().decode(new Uint8Array(one.data).slice(0, 5))).toBe("%PDF-");
    const many = { ...slip, work: Array.from({ length: 60 }, (_, i) => ({ date: "2026-11-01", title: `Booking ${i + 1}`, detail: "Lead Photographer", amount: 1000 })) };
    const long = generateSalarySlipPdf({ slip: many, member, workspace: { name: "Studio" }, output: "arraybuffer" });
    const text = new TextDecoder("latin1").decode(new Uint8Array(long.data));
    expect((text.match(/\/Type \/Page\b/g) || []).length).toBeGreaterThan(1);
  });
});

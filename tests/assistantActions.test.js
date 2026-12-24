import { describe, it, expect } from "vitest";
import { looksLikeAction, sanitizeProposal } from "../supabase/functions/_shared/assistantActions.ts";

const ctx = {
  today: "2026-12-09",
  events: [
    { ref: "E1", id: "ev-1", title: "Shah Wedding", client_id: "c-1", client_name: "Rahul Shah", dates: ["2026-12-14"], pending: 45000, status: "upcoming" },
    { ref: "E2", id: "ev-2", title: "Mehta Pre-wedding", client_id: "c-2", client_name: "Nisha Mehta", dates: ["2026-12-20"], pending: 0, status: "upcoming" },
  ],
  clients: [
    { ref: "C1", id: "c-1", name: "Rahul Shah", phone: "9876543210", email: "" },
    { ref: "C2", id: "c-2", name: "Nisha Mehta", phone: "9123456780", email: "nisha@example.com" },
  ],
};

describe("which messages become an action", () => {
  it("asks to do something", () => {
    for (const m of ["got 20k from Rahul by UPI", "Add a lead for Priya", "draft a reply to Nisha", "payment aaya 5000 Mehta se", "add Shah wedding on 14 Feb"]) expect(looksLikeAction(m)).toBe(true);
  });
  it("a pasted WhatsApp enquiry", () => {
    expect(looksLikeAction("Hi, I'm Priya. Looking for a photographer for my wedding on 12 Feb in Ahmedabad. Call me on 98765 43210")).toBe(true);
  });
  it("ordinary questions don't", () => {
    for (const m of ["how much is pending?", "what events do I have this week", "how do I share a quotation", "How do I add a team member?", "How much have I received this month?", "Who has not paid yet?", "Which clients have paid in full?", "How do I record an expense?", "Which events are booked next week?", "kitna payment mila is mahine"]) expect(looksLikeAction(m)).toBe(false);
  });
  it("a polite request is still an action", () => {
    expect(looksLikeAction("Can you add a lead for Priya, 98765 43210")).toBe(true);
    expect(looksLikeAction("please record 5000 received from Mehta")).toBe(true);
  });
});

describe("proposals are checked before they reach the card", () => {
  it("payment: ref becomes the real booking; amount, method and date are cleaned", () => {
    const out = sanitizeProposal({ intent: "record_payment", event_ref: "e1", amount: 20000, method: "UPI", payment_date: "2026-12-09" }, ctx);
    expect(out.proposal).toMatchObject({ kind: "record_payment", payment: { event_id: "ev-1", client_id: "c-1", amount: 20000, method: "UPI", date: "2026-12-09", pending: 45000 } });
  });
  it("payment: an invented booking or a future date is never used", () => {
    expect(sanitizeProposal({ intent: "record_payment", event_ref: "E9", amount: 100 }, ctx).question).toMatch(/Which booking/);
    expect(sanitizeProposal({ intent: "record_payment", event_ref: "E1", amount: 100, payment_date: "2027-01-01", method: "Bitcoin" }, ctx).proposal.payment).toMatchObject({ date: "2026-12-09", method: "Other" });
    expect(sanitizeProposal({ intent: "record_payment", event_ref: "E1", amount: -5 }, ctx).question).toMatch(/How much/);
  });
  it("payment: a booking without a client is not proposed", () => {
    const c2 = { ...ctx, events: [{ ...ctx.events[0], client_id: null }] };
    expect(sanitizeProposal({ intent: "record_payment", event_ref: "E1", amount: 100 }, c2).question).toMatch(/no client/);
  });
  it("lead: phone and dates are tidied; bad values dropped", () => {
    const out = sanitizeProposal({ intent: "create_lead", name: "Priya", phone: "+91 98765 43210", email: "not-an-email", dates: ["2027-02-13", "2027-02-12", "2027-02-30"], budget: 150000 }, ctx);
    expect(out.proposal.lead).toMatchObject({ name: "Priya", phone: "9876543210", email: "", event_dates: ["2027-02-12", "2027-02-13"], event_date: "2027-02-12", event_end_date: "2027-02-13", budget: 150000 });
  });
  it("booking: an existing client is reused, otherwise a new one is proposed; dates are required", () => {
    expect(sanitizeProposal({ intent: "create_event", client_ref: "C2", dates: ["2027-01-05"], event_type: "Engagement" }, ctx).proposal).toMatchObject({ client: { id: "c-2" }, event: { title: "Engagement — Nisha Mehta", start_date: "2027-01-05" } });
    expect(sanitizeProposal({ intent: "create_event", name: "Amit", dates: ["2027-01-05"] }, ctx).proposal.client).toMatchObject({ id: null, name: "Amit" });
    expect(sanitizeProposal({ intent: "create_event", name: "Amit" }, ctx).question).toMatch(/which date/i);
  });
  it("reply: goes to the client's number when known", () => {
    expect(sanitizeProposal({ intent: "draft_reply", client_ref: "C1", reply_text: "Hi Rahul, thank you!" }, ctx).proposal).toMatchObject({ kind: "draft_reply", to: { name: "Rahul Shah", phone: "9876543210" } });
  });
  it("no action: answered normally, even if the model asked something", () => {
    expect(sanitizeProposal({ intent: "none" }, ctx)).toBeNull();
    expect(sanitizeProposal({ intent: "none", question: "What would you like to add?" }, ctx)).toBeNull();
    expect(sanitizeProposal({ intent: "hack" }, ctx)).toBeNull();
  });
});

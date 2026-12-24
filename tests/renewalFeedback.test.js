// After Pro ends: an optional "why didn't you renew?" question; answers become a Help & Support ticket.
import { describe, it, expect, beforeEach } from "vitest";
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const { shouldAskRenewalFeedback, markFeedbackHandled, buildFeedbackTicket, RENEWAL_FEEDBACK_SUBJECT } = await import("@/lib/renewalFeedback");

const ended = { planCode: "FREE", planStatus: "expired", subscription: { id: "s1", source: "PAYMENT_GATEWAY", expires_at: "2026-11-20", billing_cycle: "SIX_MONTHS" } };

describe("renewal feedback", () => {
  beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; });
  it("asked of the owner once Pro has ended", () => {
    expect(shouldAskRenewalFeedback({ plan: ended, role: "owner" })).toBe(true);
  });
  it("not asked while Pro is on, of non-owners, of admin accounts, or never-Pro workspaces", () => {
    expect(shouldAskRenewalFeedback({ plan: { ...ended, planCode: "PRO", planStatus: "active" }, role: "owner" })).toBe(false);
    expect(shouldAskRenewalFeedback({ plan: ended, role: "manager" })).toBe(false);
    expect(shouldAskRenewalFeedback({ plan: { ...ended, isAdminAccount: true }, role: "owner" })).toBe(false);
    expect(shouldAskRenewalFeedback({ plan: { planCode: "FREE", planStatus: "free", subscription: null }, role: "owner" })).toBe(false);
  });
  it("once answered, skipped or closed: not asked again for that period", () => {
    markFeedbackHandled("s1", "skipped");
    expect(shouldAskRenewalFeedback({ plan: ended, role: "owner" })).toBe(false);
    expect(shouldAskRenewalFeedback({ plan: { ...ended, subscription: { ...ended.subscription, id: "s2" } }, role: "owner" })).toBe(true);
  });
  it("the ticket says why, in plain words, as low-priority feedback", () => {
    const t = buildFeedbackTicket({ reasons: ["Too expensive", "Other"], comment: " needs GST reports ", subscription: ended.subscription,
      workspace: { id: "w1", name: "Lumière" }, user: { id: "u1", full_name: "Riya", email: "r@x.in" } });
    expect(t).toMatchObject({ subject: RENEWAL_FEEDBACK_SUBJECT, category: "general", priority: "low", status: "open", workspace_id: "w1", user_id: "u1" });
    expect(t.message).toContain("Reasons: Too expensive, Other");
    expect(t.message).toContain("Comment: needs GST reports");
    expect(t.message).toContain("Paid Pro (SIX_MONTHS), ended 2026-11-20");
  });
});

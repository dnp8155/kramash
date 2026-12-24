import { describe, it, expect } from "vitest";
import { makeReferralCode, normalizeReferralCode, claimBlockReason, rewardUntil, addDaysIso, REFERRAL_DAYS, MAX_JOINS_PER_30_DAYS, MAX_REWARDS, inviterReady, inviterChecklist, sameContact } from "../supabase/functions/_shared/referralRules.ts";
import { normalizeCode, captureReferralFromUrl, getStoredReferral, clearStoredReferral } from "../src/lib/referral.js";

describe("referral codes", () => {
  it("are 8 characters with no look-alike letters or digits", () => {
    for (let i = 0; i < 200; i++) {
      const c = makeReferralCode((n) => Uint8Array.from({ length: n }, () => Math.floor(Math.random() * 256)));
      expect(c).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    }
  });
  it("typed or pasted codes are cleaned up; junk is rejected", () => {
    expect(normalizeReferralCode(" ab3d-ef7h ")).toBe("AB3DEF7H");
    expect(normalizeReferralCode("x")).toBe("");
    expect(normalizeReferralCode("<script>")).toBe("");
    expect(normalizeCode("ab3def7h")).toBe("AB3DEF7H");
  });
});

describe("who can use an invite", () => {
  const now = new Date("2026-12-09T10:00:00Z");
  const ok = { referrerWorkspaceId: "A", referrerOwnerId: "uA", inviteeWorkspaceId: "B", inviteeOwnerId: "uB", inviteeCreatedAt: "2026-12-09T09:00:00Z", now, alreadyReferred: false, hadProBefore: false, joinsLast30Days: 0 };
  it("a brand-new business with a valid code can", () => expect(claimBlockReason(ok)).toBeNull());
  it("an unknown code can't", () => expect(claimBlockReason({ ...ok, referrerWorkspaceId: null })).toMatch(/isn't valid/));
  it("your own link (same business or same owner) can't", () => {
    expect(claimBlockReason({ ...ok, inviteeWorkspaceId: "A" })).toMatch(/own invite/);
    expect(claimBlockReason({ ...ok, inviteeOwnerId: "uA" })).toMatch(/own invite/);
  });
  it("only once, only for businesses new to Pro, only right after joining", () => {
    expect(claimBlockReason({ ...ok, alreadyReferred: true })).toMatch(/already used/);
    expect(claimBlockReason({ ...ok, hadProBefore: true })).toMatch(/new to Kramasha Pro/);
    expect(claimBlockReason({ ...ok, inviteeCreatedAt: "2026-11-20T09:00:00Z" })).toMatch(/just joined/);
  });
  it("only a business that really uses Kramasha can invite", () => {
    expect(inviterReady({ events: 1, clients: 1, team: 1 })).toBe(true);
    expect(inviterReady({ events: 1, clients: 1, team: 0 })).toBe(false);
    expect(inviterChecklist({ events: 0, clients: 2, team: 1 }).filter((c) => !c.done).map((c) => c.key)).toEqual(["event"]);
    expect(claimBlockReason({ ...ok, inviterReady: false })).toMatch(/isn't active yet/);
  });
  it("same phone or email as the inviter, or too many joins from one device, can't", () => {
    expect(sameContact({ phone: "+91 98765 43210" }, { phone: "9876543210" })).toBe(true);
    expect(sameContact({ email: "A@x.com" }, { email: "a@x.com " })).toBe(true);
    expect(sameContact({ phone: "", email: "" }, { phone: "", email: "" })).toBe(false);
    expect(claimBlockReason({ ...ok, sameContactAsInviter: true })).toMatch(/own invite/);
    expect(claimBlockReason({ ...ok, joinsFromDevice30Days: 2 })).toMatch(/this device/);
  });
  it("one link can't be used without limit", () => {
    expect(claimBlockReason({ ...ok, joinsLast30Days: MAX_JOINS_PER_30_DAYS })).toMatch(/too many/);
  });
});

describe("the inviter's 15 days", () => {
  it("at most 10 rewards (150 days)", () => expect(MAX_REWARDS * REFERRAL_DAYS).toBe(150));
  it("not on Pro: 15 days from today", () => expect(rewardUntil("2026-12-09", null)).toBe("2026-12-24"));
  it("Pro already ended: from today", () => expect(rewardUntil("2026-12-09", "2026-12-01")).toBe("2026-12-24"));
  it("on Pro: added after the current end, no days lost", () => expect(rewardUntil("2026-12-09", "2027-03-10")).toBe(addDaysIso("2027-03-10", REFERRAL_DAYS)));
});

describe("invite link remembered on this device", () => {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  it("?ref= is saved and read back, and cleared after use", () => {
    expect(captureReferralFromUrl({ search: "?ref=ab3def7h" })).toBe("AB3DEF7H");
    expect(getStoredReferral()).toBe("AB3DEF7H");
    clearStoredReferral();
    expect(getStoredReferral()).toBe("");
  });
  it("an invalid ?ref= is ignored", () => {
    expect(captureReferralFromUrl({ search: "?ref=%3Cx%3E" })).toBe("");
    expect(getStoredReferral()).toBe("");
  });
});

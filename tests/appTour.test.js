// The guided tour must never show for existing (older) accounts, only for new owners, or after "Show me around".
import { describe, it, expect, beforeEach } from "vitest";
import { tourEligible, resetTour, readTourState } from "../src/lib/appTour.js";

// Tests run in Node: a small in-memory localStorage.
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear() };

const DAY = 24 * 60 * 60 * 1000;
const ws = (daysOld) => ({ created_date: new Date(Date.now() - daysOld * DAY).toISOString() });

describe("who sees the guided tour", () => {
  beforeEach(() => mem.clear());
  it("a new workspace owner sees it", () => {
    expect(tourEligible({ role: "owner", workspace: ws(2), userId: "u1" })).toBe(true);
  });
  it("an old account (over 14 days) never sees it", () => {
    expect(tourEligible({ role: "owner", workspace: ws(15), userId: "u1" })).toBe(false);
    expect(tourEligible({ role: "owner", workspace: ws(400), userId: "u1" })).toBe(false);
  });
  it("no creation date means no tour", () => {
    expect(tourEligible({ role: "owner", workspace: {}, userId: "u1" })).toBe(false);
    expect(tourEligible({ role: "owner", workspace: null, userId: "u1" })).toBe(false);
  });
  it("team members and others never see it, even in a new workspace", () => {
    for (const role of ["user", "admin", "client", null]) {
      expect(tourEligible({ role, workspace: ws(1), userId: "u1" })).toBe(false);
    }
  });
  it("an old account sees it only after tapping Show me around, and only that user", () => {
    resetTour("u1");
    expect(tourEligible({ role: "owner", workspace: ws(300), userId: "u1" })).toBe(true);
    expect(tourEligible({ role: "owner", workspace: ws(300), userId: "u2" })).toBe(false);
  });
});

describe("a new workspace starts the tour from the beginning", () => {
  beforeEach(() => mem.clear());
  it("forgets what the same person saw in an earlier workspace", () => {
    mem.set("kramasha_tour_v1:u1", JSON.stringify({ welcome: 1, pages: { "/events": 1 } }));
    resetTour("u1"); // called when onboarding creates the workspace
    const st = readTourState("u1");
    expect(st.welcome).toBeUndefined();
    expect(st.pages).toBeUndefined();
    expect(tourEligible({ role: "owner", workspace: ws(0), userId: "u1" })).toBe(true);
  });
});

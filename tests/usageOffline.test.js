import { describe, it, expect, vi, beforeEach } from "vitest";

// Offline / weak signal: usage counts must never come back as fake zeros (that showed the setup card on a set-up workspace).
const { db, rows } = vi.hoisted(() => {
  const db = { fail: false };
  const rows = (n) => async () => { if (db.fail) throw new TypeError("Failed to fetch"); return Array.from({ length: n }, (_, i) => ({ id: String(i) })); };
  return { db, rows };
});
vi.mock("@/api/base44Client", () => ({
  base44: { entities: { Event: { filter: rows(5) }, TeamMember: { filter: rows(3) }, Service: { filter: rows(2) }, Lead: { filter: rows(4) } } },
}));
vi.mock("@/lib/oneCall", () => ({ fetchUsageCounts: async () => null }));
vi.mock("@/lib/staggeredLoader", () => ({
  staggeredAllSettled: async (fns) => Promise.all(fns.map((f) => f().then((value) => ({ status: "fulfilled", value }), (reason) => ({ status: "rejected", reason })))),
}));

import { getUsage } from "@/lib/planService";

beforeEach(() => { db.fail = false; });

describe("getUsage when requests fail", () => {
  it("counts rows when the requests work", async () => {
    expect(await getUsage("w1")).toEqual({ events: 5, team_members: 3, services: 2, leads: 4 });
  });
  it("throws instead of returning zeros, so the last real counts stay", async () => {
    db.fail = true;
    await expect(getUsage("w1")).rejects.toThrow(/failed to fetch/i);
  });
});

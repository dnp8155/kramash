import { it, expect, vi, afterEach } from "vitest";
import { isThisWeek } from "../src/lib/dates.js";
afterEach(() => vi.useRealTimers());
it("this week is today and the next 6 days, also on a Sunday", () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-13T08:00:00Z")); // Sunday in India
  expect(["2026-12-13", "2026-12-14", "2026-12-19"].map(isThisWeek)).toEqual([true, true, true]);
  expect(["2026-12-12", "2026-12-20"].map(isThisWeek)).toEqual([false, false]);
});

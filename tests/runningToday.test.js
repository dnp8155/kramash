import { describe, it, expect, vi, afterEach } from "vitest";
import { isRunningTodayEvent, isOngoingEvent } from "@/lib/dates";

describe("events with non-consecutive dates", () => {
  afterEach(() => vi.useRealTimers());
  const ev = { start_date: "2026-12-10", end_date: "2026-12-15", event_dates: ["2026-12-10", "2026-12-11", "2026-12-15"] };
  const at = (d) => { vi.useFakeTimers(); vi.setSystemTime(new Date(`${d}T12:00:00`)); };

  it("is running on one of its later dates", () => { at("2026-12-11"); expect(isRunningTodayEvent(ev)).toBe(true); });
  it("is not running on a gap day, but has started", () => { at("2026-12-13"); expect(isRunningTodayEvent(ev)).toBe(false); expect(isOngoingEvent(ev)).toBe(true); });
  it("its first day counts as today, not running", () => { at("2026-12-10"); expect(isRunningTodayEvent(ev)).toBe(false); });
});

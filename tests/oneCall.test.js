import { describe, it, expect, vi, beforeEach } from "vitest";

const rpc = vi.fn();
vi.mock("@/lib/supabaseClient", () => ({ supabase: { rpc: (...a) => rpc(...a) } }));
const { fetchUsageCounts, fetchFyLockInfo, fetchAdminAttentionCount, _resetMissing } = await import("@/lib/oneCall");

beforeEach(() => { rpc.mockReset(); _resetMissing(); });

describe("fetchUsageCounts", () => {
  it("returns the four numbers from one call", async () => {
    rpc.mockResolvedValue({ data: { events: 12, team_members: "3", services: 5, leads: 0 }, error: null });
    expect(await fetchUsageCounts("w1")).toEqual({ events: 12, team_members: 3, services: 5, leads: 0 });
    expect(rpc).toHaveBeenCalledWith("workspace_usage", { p_workspace_id: "w1" });
  });
  it("returns null on an error or a bad shape, so the old requests run", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    expect(await fetchUsageCounts("w1")).toBeNull();
    rpc.mockResolvedValueOnce({ data: { events: 1 }, error: null });
    expect(await fetchUsageCounts("w1")).toBeNull();
    rpc.mockRejectedValueOnce(new Error("offline"));
    expect(await fetchUsageCounts("w1")).toBeNull();
  });
  it("stops asking once the function is missing (migration not run)", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function" } });
    expect(await fetchUsageCounts("w1")).toBeNull();
    expect(await fetchUsageCounts("w1")).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("keeps trying after an ordinary failure", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "timeout" } });
    await fetchUsageCounts("w1");
    rpc.mockResolvedValueOnce({ data: { events: 1, team_members: 1, services: 1, leads: 1 }, error: null });
    expect(await fetchUsageCounts("w1")).not.toBeNull();
  });
  it("needs a workspace", async () => {
    expect(await fetchUsageCounts("")).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("fetchFyLockInfo", () => {
  it("maps the reply", async () => {
    rpc.mockResolvedValue({ data: { year_ids: ["a", "b"], has_data: true }, error: null });
    expect(await fetchFyLockInfo("w1")).toEqual({ yearIds: ["a", "b"], hasData: true });
  });
  it("rejects a bad shape", async () => {
    rpc.mockResolvedValue({ data: { year_ids: null, has_data: true }, error: null });
    expect(await fetchFyLockInfo("w1")).toBeNull();
  });
});

describe("fetchAdminAttentionCount", () => {
  it("returns the number, 0 included", async () => {
    rpc.mockResolvedValue({ data: 0, error: null });
    expect(await fetchAdminAttentionCount()).toBe(0);
    rpc.mockResolvedValue({ data: 4, error: null });
    expect(await fetchAdminAttentionCount()).toBe(4);
  });
  it("returns null on failure", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "x" } });
    expect(await fetchAdminAttentionCount()).toBeNull();
  });
});

const { fetchEventPage, fetchEventContext, fetchTeamPage } = await import("@/lib/oneCall");

const evLists = { assignments: [], service_assignments: [], transactions: [{ id: "t1", created_at: "2026-12-01T00:00:00Z" }], members: [], roles: [], services: [], service_providers: [], categories: [], quotations: [], invoices: [] };

describe("fetchEventPage", () => {
  it("returns the page with the same date aliases as table requests", async () => {
    rpc.mockResolvedValue({ data: { ...evLists, event: { id: "e1", created_at: "x", updated_at: "y" }, client: null, job_sheet: null }, error: null });
    const out = await fetchEventPage("w1", "e1");
    expect(out.event).toMatchObject({ id: "e1", created_date: "x", updated_date: "y" });
    expect(out.transactions[0].created_date).toBe("2026-12-01T00:00:00Z");
    expect(out.client).toBeNull();
    expect(rpc).toHaveBeenCalledWith("event_page_data", { p_workspace_id: "w1", p_event_id: "e1" });
  });
  it("keeps a missing event as event: null (page shows not found)", async () => {
    rpc.mockResolvedValue({ data: { ...evLists, event: null, client: null, job_sheet: null }, error: null });
    expect((await fetchEventPage("w1", "e1")).event).toBeNull();
  });
  it("falls back (null) when a list is missing", async () => {
    rpc.mockResolvedValue({ data: { event: { id: "e1" } }, error: null });
    expect(await fetchEventPage("w1", "e1")).toBeNull();
  });
});

describe("fetchEventContext / fetchTeamPage", () => {
  it("event context needs all four lists", async () => {
    rpc.mockResolvedValue({ data: { assignments: [], day_assignments: [], block_dates: [], other_events: [{ id: "e2" }] }, error: null });
    expect((await fetchEventContext("w1", "e1")).other_events).toEqual([{ id: "e2" }]);
    rpc.mockResolvedValue({ data: { assignments: [] }, error: null });
    expect(await fetchEventContext("w1", "e1")).toBeNull();
  });
  it("team page needs every list", async () => {
    const full = Object.fromEntries(["members", "roles", "assignments", "team_payments", "block_dates", "service_assignments",
      "service_providers", "expense_transactions", "day_assignments", "services", "events"].map((k) => [k, []]));
    rpc.mockResolvedValue({ data: full, error: null });
    expect(await fetchTeamPage("w1")).toEqual(full);
    rpc.mockResolvedValue({ data: { ...full, events: null }, error: null });
    expect(await fetchTeamPage("w1")).toBeNull();
  });
});

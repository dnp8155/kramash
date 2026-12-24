// Delete or archive a client / team member: delete only with no history, archive otherwise, never lose work.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";

const h = vi.hoisted(() => ({ rpc: vi.fn(), filter: {}, update: vi.fn() }));

vi.mock("@/lib/supabaseClient", () => ({ supabase: { rpc: (...a) => h.rpc(...a) } }));
vi.mock("@/api/base44Client", () => ({
  base44: {
    entities: new Proxy({}, {
      get: (_, name) => ({
        filter: async (q) => (h.filter[name] ? h.filter[name](q) : []),
        update: (...a) => h.update(name, ...a),
      }),
    }),
  },
}));

const {
  loadPersonHistory, historyTotal, removeAction, describeHistory, isHistoryRefusal, pickableClients, restoreClient, isArchivedClient,
} = await import("@/lib/personHistory");

const NONE = { events: 0, quotations: 0, invoices: 0, payments: 0, milestones: 0, leads: 0 };

beforeEach(() => { h.rpc.mockReset(); h.update.mockReset(); h.filter = {}; });

describe("which button to offer", () => {
  it("(a) a client with no history can be deleted", async () => {
    h.rpc.mockResolvedValue({ data: NONE, error: null });
    const counts = await loadPersonHistory("client", "c1");
    expect(h.rpc).toHaveBeenCalledWith("person_history_counts", { p_kind: "client", p_id: "c1" });
    expect(historyTotal(counts)).toBe(0);
    expect(removeAction(counts)).toBe("delete");
  });

  it("(b) a client with an event is only offered Archive", async () => {
    h.rpc.mockResolvedValue({ data: { ...NONE, events: 1 }, error: null });
    expect(removeAction(await loadPersonHistory("client", "c1"))).toBe("archive");
  });

  it("a team member who was only paid is archived, not deleted", async () => {
    h.rpc.mockResolvedValue({ data: { assignments: 0, services: 0, payments: 1 }, error: null });
    expect(removeAction(await loadPersonHistory("team", "m1"))).toBe("archive");
  });

  it("not knowing yet (loading or failed) never offers Delete", () => {
    expect(removeAction(null)).toBe("archive");
    expect(removeAction({ unknown: 1 })).toBe("archive");
  });

  it("before migration 0086 it counts directly; removed bookings don't count", async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: "function does not exist" } });
    h.filter.EventTeamAssignment = () => [{ assignment_status: "removed" }];
    expect(removeAction(await loadPersonHistory("team", "m1"))).toBe("delete");
    h.filter.FinancialTransaction = (q) => (q.team_member_id ? [{ id: "t1" }] : []);
    expect(removeAction(await loadPersonHistory("team", "m1"))).toBe("archive");
    h.filter.Event = (q) => (q.client_id === "c9" ? [{ id: "e1" }] : []);
    expect(removeAction(await loadPersonHistory("client", "c9"))).toBe("archive");
  });
});

describe("the confirm text", () => {
  it("names the real counts with the business's own word", () => {
    expect(describeHistory("client", { ...NONE, events: 3, invoices: 2, payments: 4 }, { workSingular: "project", workPlural: "projects" }))
      .toBe("3 projects, 2 invoices and payments");
    expect(describeHistory("client", { ...NONE, events: 1 })).toBe("1 event");
    expect(describeHistory("team", { assignments: 2, services: 0, payments: 0 })).toBe("2 work bookings");
    expect(describeHistory("client", NONE)).toBe("");
  });
});

describe("(c) the server refuses to delete a client that has history", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0086_client_archive_and_delete_guard.sql", import.meta.url), "utf8");
  it("has a BEFORE DELETE guard on clients and team members", () => {
    expect(sql).toMatch(/CREATE TRIGGER clients_guard_delete BEFORE DELETE ON clients/);
    expect(sql).toMatch(/CREATE TRIGGER team_members_guard_delete BEFORE DELETE ON team_members/);
  });
  it("counts events (the cascade that would lose them) and the other history", () => {
    for (const table of ["events", "quotations", "invoices", "financial_transactions", "payment_milestones", "leads"]) {
      expect(sql).toContain(`FROM ${table} WHERE`);
    }
    expect(sql).toMatch(/assignment_status IS DISTINCT FROM 'removed'/);
  });
  it("the app recognises the refusal", () => {
    expect(isHistoryRefusal(new Error("client_has_history: this client has events"))).toBe(true);
    expect(isHistoryRefusal({ message: "member_has_history: …" })).toBe(true);
    expect(isHistoryRefusal(new Error("network"))).toBe(false);
  });
});

describe("(d) archived clients", () => {
  const list = [{ id: "a", name: "Active" }, { id: "b", name: "Old", status: "archived" }];
  it("are left out of pickers for new work", () => {
    expect(pickableClients(list).map((c) => c.id)).toEqual(["a"]);
  });
  it("still show on their own old record", () => {
    expect(pickableClients(list, "b").map((c) => c.id)).toEqual(["a", "b"]);
    expect(isArchivedClient(list[1])).toBe(true);
  });
});

describe("(e) restore", () => {
  it("sets the client active again and clears the archive date", async () => {
    h.update.mockResolvedValue({ id: "b", status: "active" });
    await restoreClient("b");
    expect(h.update).toHaveBeenCalledWith("Client", "b", { status: "active", archived_at: null });
  });
});

describe("services and roles", () => {
  it("a service used anywhere is archived; an unused one can be deleted", async () => {
    h.rpc.mockResolvedValue({ data: { bookings: 0, quotations: 0, events: 0, days: 0, packages: 0 }, error: null });
    expect(removeAction(await loadPersonHistory("service", "s1"))).toBe("delete");
    h.rpc.mockResolvedValue({ data: { bookings: 0, quotations: 0, events: 0, days: 0, packages: 1 }, error: null });
    expect(removeAction(await loadPersonHistory("service", "s1"))).toBe("archive");
  });
  it("a role held by a team member is archived", async () => {
    h.rpc.mockResolvedValue({ data: { members: 1, bookings: 0, quotations: 0, packages: 0 }, error: null });
    expect(removeAction(await loadPersonHistory("role", "r1"))).toBe("archive");
  });
  it("before migration 0087, services and roles can only be archived", async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: "function does not exist" } });
    expect(removeAction(await loadPersonHistory("service", "s1"))).toBe("archive");
    expect(removeAction(await loadPersonHistory("role", "r1"))).toBe("archive");
  });
  it("describes where they are used", () => {
    expect(describeHistory("service", { bookings: 4, quotations: 2, events: 0, days: 0, packages: 1 })).toBe("4 bookings, 2 quotations and 1 package");
    expect(describeHistory("role", { members: 1, bookings: 0, quotations: 0, packages: 0 })).toBe("1 team member");
  });
  it("recognises the server's refusal", () => {
    expect(isHistoryRefusal(new Error("service_in_use: …"))).toBe(true);
    expect(isHistoryRefusal(new Error("role_in_use: …"))).toBe(true);
  });
  it("the server guards services and roles too, including roles named on quotation lines and packages", () => {
    const sql = readFileSync(new URL("../supabase/migrations/0087_service_role_delete_guard.sql", import.meta.url), "utf8");
    expect(sql).toMatch(/CREATE TRIGGER services_guard_delete BEFORE DELETE ON services/);
    expect(sql).toMatch(/CREATE TRIGGER team_roles_guard_delete BEFORE DELETE ON team_roles/);
    expect(sql).toContain("FROM event_service_assignments WHERE service_id = p_id");
    expect(sql).toContain("lower(btrim(qi.description)) = r.lname");
    expect(sql).toContain("FROM quotation_packages");
  });
  it("pickers for new work leave out switched-off ones, except the one already chosen", async () => {
    const { activeOr } = await import("@/lib/personHistory");
    const list = [{ id: "a", status: "active" }, { id: "b", status: "inactive" }];
    expect(activeOr(list).map((x) => x.id)).toEqual(["a"]);
    expect(activeOr(list, "b").map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("changing the business type keeps used roles and services", () => {
  it("deletes unused, switches off used, and turns a same-name one back on (keeping its rate) instead of a twin", async () => {
    const calls = [];
    const { base44 } = await import("@/api/base44Client");
    const orig = Object.getOwnPropertyDescriptor(base44, "entities");
    const role = {
      filter: async () => [{ id: "r1", name: "Photographer", status: "active" }, { id: "r2", name: "Drone", status: "active" }],
      update: async (id, patch) => { calls.push(["update", id, patch]); },
      delete: async (id) => { calls.push(["delete", id]); },
      bulkCreate: async (list) => { calls.push(["create", list.map((x) => x.name)]); },
    };
    Object.defineProperty(base44, "entities", { value: new Proxy({}, { get: (_, n) => (n === "TeamRole" ? role : orig.value[n]) }), configurable: true });
    h.rpc.mockImplementation(async (_fn, { p_id }) => ({ data: { members: p_id === "r1" ? 2 : 0, bookings: 0, quotations: 0, packages: 0 }, error: null }));
    const { replaceSetupList } = await import("@/lib/personHistory");
    await replaceSetupList("role", "TeamRole", "w1", [{ name: "Photographer", default_rate: 5000 }, { name: "Planner" }]);
    Object.defineProperty(base44, "entities", orig);
    expect(calls).toEqual([
      ["update", "r1", { status: "inactive" }],
      ["delete", "r2"],
      ["update", "r1", { status: "active" }],
      ["create", ["Planner"]],
    ]);
  });
});

describe("the server counts packages saved by the app", () => {
  it("unwraps a package saved as a JSON string and matches role names loosely", () => {
    const sql = readFileSync(new URL("../supabase/migrations/0087_service_role_delete_guard.sql", import.meta.url), "utf8");
    expect(sql).toMatch(/jsonb_typeof\(j\) = 'string'/);
    expect(sql).toContain("lower(btrim(it ->> 'description')) = r.lname");
  });
});

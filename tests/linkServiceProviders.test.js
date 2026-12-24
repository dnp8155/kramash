// Linking earlier service entries (typed name only) to a team member who was added later.
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ updated: [] }));
vi.mock("@/api/base44Client", () => ({
  base44: { entities: {
    EventServiceAssignment: {
      filter: async () => [],
      update: async (id, p) => { if (id === "bad") throw new Error("x"); h.updated.push([id, p]); return {}; },
    },
    Event: { get: async (id) => ({ id, workspace_id: "w", title: `T${id}` }) },
  } },
}));

import { entriesForMember, linkEntriesToMember, findMemberByName } from "../src/lib/linkServiceProviders.js";

const asg = [
  { id: "1", provider_id: null, provider_name_snapshot: "ravi", assignment_status: "assigned" },
  { id: "2", provider_id: null, provider_name_snapshot: "  RAVI  ", assignment_status: "assigned" },
  { id: "3", provider_id: "m9", provider_name_snapshot: "Ravi", assignment_status: "assigned" }, // already linked
  { id: "4", provider_id: null, provider_name_snapshot: "Ravi", assignment_status: "removed" },  // removed
  { id: "5", provider_id: null, provider_name_snapshot: "Ravi K", assignment_status: "assigned" }, // different name
];

describe("entriesForMember", () => {
  it("matches the typed name ignoring capitals and extra spaces, and skips linked or removed entries", () => {
    expect(entriesForMember(asg, { name: "Ravi" }).map((a) => a.id)).toEqual(["1", "2"]);
  });
  it("finds nothing for an empty name", () => {
    expect(entriesForMember(asg, { name: "" })).toEqual([]);
  });
});

describe("linkEntriesToMember", () => {
  it("sets only provider_id, and counts the ones that failed", async () => {
    const r = await linkEntriesToMember([{ id: "1" }, { id: "bad" }, { id: "2" }], "m1");
    expect(r).toEqual({ linked: 2, failed: 1 });
    expect(h.updated).toEqual([["1", { provider_id: "m1" }], ["2", { provider_id: "m1" }]]);
  });
});

describe("findMemberByName", () => {
  const members = [
    { id: "a", name: "Ravi Kumar", status: "active" },
    { id: "b", name: "Owner", is_self: true, status: "active" },
    { id: "c", name: "Meena", status: "inactive" },
  ];
  it("finds a team member with the same name, ignoring capitals and extra spaces", () => {
    expect(findMemberByName(members, "  ravi   KUMAR ")?.id).toBe("a");
  });
  it("ignores the owner's own row, inactive members and unknown names", () => {
    expect(findMemberByName(members, "Owner")).toBeNull();
    expect(findMemberByName(members, "Meena")).toBeNull();
    expect(findMemberByName(members, "Someone")).toBeNull();
  });
});

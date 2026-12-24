// The event dot is held back (orange) while an external team member or service provider is unpaid.
// The Events list and the event's details page use this one rule, so their dots agree.
import { describe, it, expect, vi } from "vitest";

vi.mock("@/api/base44Client", () => ({ base44: { entities: {} } }));

import { eventPayoutsPending } from "../src/lib/financeService.js";

const self = (id) => id === "me";
const base = { isSelf: self, teamPaidOf: () => 0, servicePaidOf: () => 0 };

describe("eventPayoutsPending", () => {
  it("is false when nobody external is owed", () => {
    expect(eventPayoutsPending({ ...base, teamAssignments: [], serviceAssignments: [] })).toBe(false);
  });
  it("is true while an external team member is not fully paid", () => {
    const teamAssignments = [{ id: "a1", team_member_id: "ravi", agreed_rate: 1000 }];
    expect(eventPayoutsPending({ ...base, teamAssignments, serviceAssignments: [], teamPaidOf: () => 400 })).toBe(true);
    expect(eventPayoutsPending({ ...base, teamAssignments, serviceAssignments: [], teamPaidOf: () => 1000 })).toBe(false);
  });
  it("ignores the owner's own share and removed assignments", () => {
    const teamAssignments = [
      { id: "a1", team_member_id: "me", agreed_rate: 5000 },
      { id: "a2", team_member_id: "ravi", agreed_rate: 800, assignment_status: "removed" },
    ];
    expect(eventPayoutsPending({ ...base, teamAssignments, serviceAssignments: [] })).toBe(false);
  });
  it("is true while an external service provider is not fully paid, false for the owner as provider", () => {
    const external = [{ id: "s1", provider_id: "meena", agreed_rate: 700 }];
    const own = [{ id: "s2", provider_id: "me", agreed_rate: 700 }];
    expect(eventPayoutsPending({ ...base, teamAssignments: [], serviceAssignments: external })).toBe(true);
    expect(eventPayoutsPending({ ...base, teamAssignments: [], serviceAssignments: own })).toBe(false);
  });
});

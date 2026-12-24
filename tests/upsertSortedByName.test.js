import { describe, it, expect } from "vitest";
import { upsertSortedByName } from "@/lib/queryInvalidation";

describe("upsertSortedByName", () => {
  const list = [{ id: "a", name: "Aman" }, { id: "c", name: "Chirag" }];
  it("adds a new member in name order", () => {
    expect(upsertSortedByName(list, { id: "b", name: "Bhavna" }).map((r) => r.name)).toEqual(["Aman", "Bhavna", "Chirag"]);
  });
  it("updates an existing record instead of adding twice", () => {
    const out = upsertSortedByName(list, { id: "c", name: "Chirag P" });
    expect(out).toHaveLength(2);
    expect(out[1].name).toBe("Chirag P");
  });
  it("leaves the list alone without a saved id", () => {
    expect(upsertSortedByName(list, { name: "X" })).toBe(list);
  });
  it("does not change the original list", () => {
    upsertSortedByName(list, { id: "b", name: "Bhavna" });
    expect(list).toHaveLength(2);
  });
});

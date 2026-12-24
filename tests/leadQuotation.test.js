import { describe, it, expect } from "vitest";
import { leadQuotationTitle, leadQuotationDates, matchLeadClient, leadQuotationState } from "@/lib/leadQuotation";

describe("leadQuotationTitle", () => {
  it("joins the client's name and event type", () => {
    expect(leadQuotationTitle({ name: "Riya Shah", event_type: "Wedding" })).toBe("Riya Shah – Wedding");
    expect(leadQuotationTitle({ name: " Riya ", event_type: "" })).toBe("Riya");
    expect(leadQuotationTitle({})).toBe("");
  });
});

describe("leadQuotationDates", () => {
  it("uses start and end", () => {
    expect(leadQuotationDates({ event_date: "2027-01-10", event_end_date: "2027-01-12" })).toEqual({ start: "2027-01-10", end: "2027-01-12", excluded: [] });
  });
  it("end defaults to start, and never before it", () => {
    expect(leadQuotationDates({ event_date: "2027-01-10" })).toEqual({ start: "2027-01-10", end: "2027-01-10", excluded: [] });
    expect(leadQuotationDates({ event_date: "2027-01-10", event_end_date: "2027-01-05" }).end).toBe("2027-01-10");
  });
  it("picked days leave out the days between", () => {
    expect(leadQuotationDates({ event_dates: ["2027-01-12", "2027-01-10"] })).toEqual({ start: "2027-01-10", end: "2027-01-12", excluded: ["2027-01-11"] });
  });
  it("no dates gives null", () => {
    expect(leadQuotationDates({ name: "x" })).toBeNull();
  });
});

describe("matchLeadClient", () => {
  const clients = [{ id: "c1", phone: "+91 98765 43210" }, { id: "c2", phone: "" }];
  it("prefers the converted client, then the same phone", () => {
    expect(matchLeadClient({ converted_client_id: "c2", phone: "9876543210" }, clients)).toBe("c2");
    expect(matchLeadClient({ phone: "098765-43210" }, clients)).toBe("c1");
    expect(matchLeadClient({ phone: "123" }, clients)).toBe("");
    expect(matchLeadClient({ converted_client_id: "gone" }, clients)).toBe("");
  });
});

it("passes only what the editor needs", () => {
  const s = leadQuotationState({ id: "l1", name: "Riya", phone: "9", event_type: "Wedding", budget: 5, notes: "private" });
  expect(s.fromLead).toMatchObject({ id: "l1", name: "Riya", event_type: "Wedding" });
  expect(s.fromLead.notes).toBeUndefined();
});

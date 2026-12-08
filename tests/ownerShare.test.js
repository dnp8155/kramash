import { describe, it, expect } from "vitest";
import { clientPaidInFull } from "@/lib/financeService";

const ev = { id: "e1", contract_value: 10000 };
const rx = (amount, status = "ACTIVE") => ({ event_id: "e1", transaction_type: "CLIENT_RECEIPT", status, amount });

describe("owner share counts as paid once the client has paid in full", () => {
  it("not before the client has paid everything", () => { expect(clientPaidInFull([rx(6000)], ev)).toBe(false); });
  it("yes once paid in full, add-ons included", () => {
    expect(clientPaidInFull([rx(6000), rx(4000)], ev)).toBe(true);
    expect(clientPaidInFull([rx(10000)], ev, 12000)).toBe(false);
  });
  it("voided receipts and a zero contract don't count", () => {
    expect(clientPaidInFull([rx(10000, "VOID")], ev)).toBe(false);
    expect(clientPaidInFull([rx(500)], { id: "e1", contract_value: 0 })).toBe(false);
  });
});

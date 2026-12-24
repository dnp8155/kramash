import { describe, it, expect } from "vitest";
import { emailTypo } from "../src/lib/emailCheck.js";
import { phoneCountry, flagOf } from "../src/lib/phoneCountry.js";

describe("email typos (the only email check)", () => {
  it("flags clear typing mistakes", () => {
    for (const e of ["", "rahul", "rahul@", "rahul@gmail", "rahul@gmail.", "rahul@@gmail.com", "rahul@gmail..com", "rahul@.gmail.com", "rahul gmail.com"]) expect(emailTypo(e)).not.toBe("");
  });
  it("never refuses a correctly typed address, however unusual", () => {
    for (const e of ["rahul@gmail.com", "_john@x.com", "john-@x.com", "a.b+c@studio-aarav.in", "x@mailinator.com", "me@yahoo.co.uk", "ab_@x.com", "taro.@x.jp", "a..b@x.com", "x@y.xn--p1ai"]) expect(emailTypo(e)).toBe("");
  });
});

describe("middle shortening", async () => {
  const { midEllipsis } = await import("../src/lib/midEllipsis.js");
  it("keeps both ends and whole characters", () => {
    expect(midEllipsis("Engagements")).toBe("Enga…ents");
    expect(midEllipsis("Projects")).toBe("Projects");
    expect(midEllipsis("📸📸📸📸📸📸📸📸📸📸", 7)).toBe("📸📸📸…📸📸📸");
  });
});

describe("phone country", () => {
  it("Indian mobile without + is India", () => {
    expect(phoneCountry("98765 43210")).toMatchObject({ iso: "IN", code: "91", valid: true, flag: flagOf("IN") });
    expect(phoneCountry("98765")).toMatchObject({ iso: "IN", valid: false });
  });
  it("international numbers by their code (longest match)", () => {
    expect(phoneCountry("+44 7911 123456")).toMatchObject({ iso: "GB", code: "44", valid: true });
    expect(phoneCountry("+971 50 123 4567")).toMatchObject({ iso: "AE", code: "971" });
    expect(phoneCountry("+1 415 555 0100")).toMatchObject({ iso: "US", code: "1" });
    expect(phoneCountry("+999 123")).toMatchObject({ flag: "🌐" });
    expect(phoneCountry("+7 701 123 4567")).toMatchObject({ iso: "KZ" });
    expect(phoneCountry("+7 912 123 4567")).toMatchObject({ iso: "RU" });
    expect(phoneCountry("")).toBeNull();
  });
});

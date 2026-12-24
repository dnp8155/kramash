// Network / technical failures show plain wording; messages the server wrote for the person are kept.
import { describe, it, expect } from "vitest";
import { friendlyError, GENERIC_ERROR, isTechnicalMessage } from "../src/lib/friendlyError.js";
import { staggeredAllSettledKeepCache } from "../src/lib/staggeredLoader.js";

describe("friendlyError", () => {
  it("hides technical network wording", () => {
    for (const m of ["Failed to fetch", "Load failed", "Failed to send a request to the Edge Function", "Edge Function referralProgram failed (500)", "NetworkError when attempting to fetch resource."]) {
      expect(isTechnicalMessage(m)).toBe(true);
      expect(friendlyError(new Error(m))).toBe(GENERIC_ERROR);
    }
  });
  it("keeps a message written for the person", () => {
    expect(friendlyError(new Error("Incorrect password. Please try again."))).toBe("Incorrect password. Please try again.");
  });
  it("uses the fallback when there is no message", () => {
    expect(friendlyError(null)).toBe(GENERIC_ERROR);
    expect(friendlyError({}, "Nope")).toBe("Nope");
  });
});

describe("staggeredAllSettledKeepCache", () => {
  const boom = () => Promise.reject(new Error("TypeError: Failed to fetch"));
  const ok = () => Promise.resolve([1]);
  it("throws when every request failed on the network, so saved data is kept", async () => {
    await expect(staggeredAllSettledKeepCache([boom, boom], { waveDelay: 0 })).rejects.toThrow(/Failed to fetch/);
  });
  it("returns partial results when some requests worked", async () => {
    const r = await staggeredAllSettledKeepCache([ok, boom], { waveDelay: 0 });
    expect(r.map((x) => x.status)).toEqual(["fulfilled", "rejected"]);
  });
  it("returns real (non-network) failures as before", async () => {
    const r = await staggeredAllSettledKeepCache([() => Promise.reject(new Error("permission denied"))], { waveDelay: 0 });
    expect(r[0].status).toBe("rejected");
  });
});

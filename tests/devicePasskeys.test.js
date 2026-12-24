import { describe, it, expect, beforeEach } from "vitest";
import { deviceName, getDevicePasskeyIds, rememberDevicePasskey, forgetDevicePasskey, isOnThisDevice } from "@/lib/devicePasskeys";

const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; });

describe("deviceName", () => {
  it("names common devices", () => {
    expect(deviceName("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15")).toBe("Mac · Safari");
    expect(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("iPhone · Safari");
    expect(deviceName("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe("Android · Chrome");
    expect(deviceName("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("Windows · Edge");
    expect(deviceName("")).toBe("This device");
  });
});

describe("device passkey list", () => {
  it("remembers, de-duplicates and forgets", () => {
    rememberDevicePasskey("a"); rememberDevicePasskey("a"); rememberDevicePasskey("b");
    expect(getDevicePasskeyIds()).toEqual(["a", "b"]);
    forgetDevicePasskey("a");
    expect(getDevicePasskeyIds()).toEqual(["b"]);
  });
  it("survives bad storage", () => {
    store.kramasha_device_passkeys = "{not json";
    expect(getDevicePasskeyIds()).toEqual([]);
  });
});

describe("isOnThisDevice", () => {
  it("platform yes, cross-platform no, unknown only when creating", () => {
    expect(isOnThisDevice({ authenticatorAttachment: "platform" })).toBe(true);
    expect(isOnThisDevice({ authenticatorAttachment: "cross-platform" }, { creating: true })).toBe(false);
    expect(isOnThisDevice({})).toBe(false);
    expect(isOnThisDevice({}, { creating: true })).toBe(true);
  });
});

// Which passkeys live on THIS device (e.g. the Mac's Touch ID), so the lock screen can go straight to them
// instead of the browser's "scan a QR code / use a security key" sheet, which is what it shows when the only
// passkey is on another device (a phone). Kept only in this browser; the server list is unchanged.
const KEY = "kramasha_device_passkeys";

export function getDevicePasskeyIds() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function save(ids) {
  try { localStorage.setItem(KEY, JSON.stringify([...new Set(ids)].slice(-10))); } catch { /* storage unavailable */ }
}

export function rememberDevicePasskey(id) {
  if (id) save([...getDevicePasskeyIds(), id]);
}

export function forgetDevicePasskey(id) {
  save(getDevicePasskeyIds().filter((x) => x !== id));
}

// A passkey used or made right here (Touch ID, Windows Hello, phone fingerprint) rather than via another
// phone's QR code or a USB key. Browsers that don't say are treated as "here" only when creating one.
export function isOnThisDevice(credential, { creating = false } = {}) {
  const a = credential?.authenticatorAttachment;
  if (a === "platform") return true;
  if (a === "cross-platform") return false;
  return creating;
}

// A readable name for a new passkey, e.g. "Mac · Safari", "iPhone · Safari", "Android · Chrome".
export function deviceName(ua = typeof navigator !== "undefined" ? navigator.userAgent : "") {
  const os = /iPhone/.test(ua) ? "iPhone"
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1) ? "iPad"
    : /Android/.test(ua) ? "Android"
    : /Macintosh|Mac OS X/.test(ua) ? "Mac"
    : /Windows/.test(ua) ? "Windows"
    : /CrOS/.test(ua) ? "Chromebook"
    : /Linux/.test(ua) ? "Linux"
    : "";
  const browser = /Edg\//.test(ua) ? "Edge"
    : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari"
    : "";
  return [os, browser].filter(Boolean).join(" · ") || "This device";
}

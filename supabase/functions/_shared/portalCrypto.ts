// Shared password + token helpers for the per-client password-only portal gate.
// Uses Web Crypto (SubtleCrypto SHA-256) — available in Deno runtime.
// Passwords are stored as "salt:hash" so they are never persisted in plaintext.

function bytesToHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(byteLength: number): string {
  const arr = new Uint8Array(byteLength);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 48-char hex access token (used in the /client-login/<token> URL and as the session token).
export function generateAccessToken(): string {
  return randomHex(24);
}

// Short, human-shareable password: 6 digits like an OTP so it is easy to read out and remember.
// Passwords already issued (8-character letters/digits) keep working: they are only ever compared, never re-validated.
export function generatePassword(): string {
  const arr = new Uint32Array(1);
  const limit = 4294967296 - (4294967296 % 1000000);
  do { crypto.getRandomValues(arr); } while (arr[0] >= limit);
  return String(arr[0] % 1000000).padStart(6, "0");
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomHex(16);
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(salt + ":" + password));
  return `${salt}:${bytesToHex(digest)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  const sep = stored.indexOf(":");
  if (sep < 0) return false;
  const salt = stored.slice(0, sep);
  const hash = stored.slice(sep + 1);
  if (!salt || !hash) return false;
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(salt + ":" + password));
  return bytesToHex(digest) === hash;
}
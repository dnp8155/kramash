// Refer & earn rules, kept free of any database or Deno code so they can be tested (tests/referralRules.test.js).

// Days of Pro: the new business gets these on joining, the inviter gets the same once the new business pays.
export const REFERRAL_DAYS = 15;
// The most rewards one business can earn from inviting, ever (10 × 15 = 150 days). Invites still work after that:
// the new business gets its 15 days, and the inviter gets a thank-you.
export const MAX_REWARDS = 10;

// A business can only use an invite while it's new (set up within this many days).
export const CLAIM_WITHIN_DAYS = 7;
// At most this many new businesses can join with one code in 30 days (stops one person farming free trials).
export const MAX_JOINS_PER_30_DAYS = 25;

// At most this many new businesses can join from one device / network in 30 days (stops one person making account
// after account to collect free days, whichever link they use).
export const MAX_JOINS_PER_DEVICE_30_DAYS = 2;

// A business can only invite once it really uses Kramasha: a booking, a client and a team member (not just itself).
// This keeps throw-away accounts from handing out free Pro.
export type InviterCounts = { events: number; clients: number; team: number };
export function inviterChecklist(c: InviterCounts) {
  return [
    { key: "event", label: "Add your first booking", done: c.events > 0 },
    { key: "client", label: "Add a client", done: c.clients > 0 },
    { key: "team", label: "Add a team member (other than yourself)", done: c.team > 0 },
  ];
}
export const inviterReady = (c: InviterCounts) => inviterChecklist(c).every((x) => x.done);

// Same phone or email as the inviting business: almost certainly the same person.
export function sameContact(a: { phone?: string | null; email?: string | null }, b: { phone?: string | null; email?: string | null }): boolean {
  const ph = (v: unknown) => String(v ?? "").replace(/\D/g, "").slice(-10);
  const em = (v: unknown) => String(v ?? "").trim().toLowerCase();
  return (ph(a.phone).length === 10 && ph(a.phone) === ph(b.phone)) || (!!em(a.email) && em(a.email) === em(b.email));
}

// No 0/O or 1/I, so a code read aloud or typed from a screenshot can't be mistaken.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeReferralCode(random: (n: number) => Uint8Array, length = 8): string {
  const bytes = random(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

// What people paste or type: trims, upper-cases, drops spaces and dashes. Anything that isn't a code → "".
export function normalizeReferralCode(raw: unknown): string {
  const c = String(raw ?? "").toUpperCase().replace(/[\s-]/g, "");
  return /^[A-Z0-9]{6,12}$/.test(c) ? c : "";
}

export function addDaysIso(iso: string, n: number): string {
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Why a new business can't use this invite, or null when it can. Plain sentences, shown to the person.
export function claimBlockReason(p: {
  referrerWorkspaceId: string | null;
  referrerOwnerId: string | null;
  inviteeWorkspaceId: string;
  inviteeOwnerId: string;
  inviteeCreatedAt: string | null;
  now: Date;
  alreadyReferred: boolean;
  hadProBefore: boolean;
  joinsLast30Days: number;
  inviterReady?: boolean;
  joinsFromDevice30Days?: number;
  sameContactAsInviter?: boolean;
}): string | null {
  if (!p.referrerWorkspaceId) return "This invite link isn't valid.";
  if (p.inviterReady === false) return "This invite link isn't active yet.";
  if (p.referrerWorkspaceId === p.inviteeWorkspaceId || (p.referrerOwnerId && p.referrerOwnerId === p.inviteeOwnerId) || p.sameContactAsInviter) return "You can't use your own invite link.";
  if (p.alreadyReferred) return "This business has already used an invite.";
  if (p.hadProBefore) return "Invites are for businesses new to Kramasha Pro.";
  const created = p.inviteeCreatedAt ? Date.parse(p.inviteeCreatedAt) : NaN;
  if (!Number.isFinite(created) || p.now.getTime() - created > CLAIM_WITHIN_DAYS * 86400000) return "Invites can only be used by a business that has just joined.";
  if (p.joinsLast30Days >= MAX_JOINS_PER_30_DAYS) return "This invite link has been used too many times this month.";
  if ((p.joinsFromDevice30Days || 0) >= MAX_JOINS_PER_DEVICE_30_DAYS) return "Invites have already been used from this device recently.";
  return null;
}

// The inviter's reward: 15 days added after their current Pro ends (none, or already ended → from today).
export function rewardUntil(today: string, currentProEnd: string | null): string {
  const base = currentProEnd && currentProEnd >= today ? currentProEnd : today;
  return addDaysIso(base, REFERRAL_DAYS);
}

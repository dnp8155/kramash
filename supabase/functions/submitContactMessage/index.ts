import { withCors } from "../_shared/cors.ts";
// submitContactMessage — the form on the public Contact page. Anyone can send it (no sign-in). Saved to
// contact_messages for the Kramasha team (Admin → Support tickets → Website messages), and the platform admins get
// a push notification.
//
// Anti-spam, nothing for a person to solve:
//   1. A hidden field people never see (bots fill it in): such messages are "accepted" but dropped.
//   2. Too fast: sent less than 3 seconds after the form opened.
//   3. Limits, kept in the database so every server copy sees them: 5 per sender per hour (by a one-way
//      fingerprint of their network address) and 300 in total per hour; the same email + message is saved once per
//      day. Admins get a push for the first 10 messages an hour only, so a flood can't flood their phones.
//   4. Content rules: a real-looking email, sensible lengths, at most 2 web links in the message.
import { supabaseAdmin } from "../_shared/supabaseClient.ts";
import { sendPushToUser } from "../_shared/sendPush.ts";

const IP_MAX_PER_HOUR = 5;
const ALL_MAX_PER_HOUR = 300;
const PUSH_MAX_PER_HOUR = 10;
const SECRET = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

// One-way fingerprint of the sender's address (salted with a server secret), so the address itself is never stored.
async function senderHash(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`${SECRET}:contact:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
const MIN_FILL_MS = 3000;
const TOPICS = new Set(["general", "account", "billing", "bug", "idea", "partnership", "data"]);

const ipHits = new Map<string, number[]>();
const tooMany = (ip: string) => {
  const now = Date.now();
  const recent = (ipHits.get(ip) || []).filter((t) => now - t < 3600_000);
  ipHits.set(ip, recent);
  if (ipHits.size > 5000) ipHits.clear();
  return recent.length >= IP_MAX_PER_HOUR;
};
const noteHit = (ip: string) => ipHits.set(ip, [...(ipHits.get(ip) || []), Date.now()]);

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

Deno.serve(withCors(async (req) => {
  if (req.method !== "POST") return bad("Method not allowed", 405);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");

  // The address the edge network saw (cf-connecting-ip is set by Cloudflare and can't be faked by the sender).
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  if (tooMany(ip)) return bad("Too many messages from this device. Please try again in a while, or email contact@kramasha.com.", 429);

  // 1. Hidden field filled in: a bot. Say "sent" so it doesn't retry differently, but save nothing.
  if (clean(body.hp_field ?? body.company_site, 200)) return Response.json({ success: true });
  // 2. Too fast to be typed. The browser sends how long the form was open (filled_ms), measured on its own clock, so a
  // phone whose clock is set wrong isn't blocked. Older cached pages still send opened_at instead.
  const filled = Number(body.filled_ms);
  const opened = Number(body.opened_at) || 0;
  const tookMs = Number.isFinite(filled) && filled > 0 ? filled : (opened ? Date.now() - opened : 0);
  if (tookMs < MIN_FILL_MS) return bad("Please take a moment to write your message, then send it again.");

  const name = clean(body.name, 80);
  const email = clean(body.email, 160).toLowerCase();
  const phone = clean(body.phone, 24).replace(/[^\d+\-\s()]/g, "");
  const topic = TOPICS.has(String(body.topic)) ? String(body.topic) : "general";
  const message = String(body.message ?? "").trim().slice(0, 4000);

  if (name.length < 2) return bad("Please enter your name.");
  if (/https?:|www\./i.test(name)) return bad("Please enter your name without a web address.");
  if (!/^[^\s@?&#/:<>"']+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) return bad("Please enter a valid email address, so we can reply.");
  if (message.length < 10) return bad("Please write a little more, so we know how to help.");
  if ((message.match(/https?:\/\/|www\./gi) || []).length > 2) return bad("Please include at most 2 links.");

  noteHit(ip);
  try {
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const dayAgo = new Date(Date.now() - 86400_000).toISOString();
    const sender = await senderHash(ip);
    const { count: fromSender } = await supabaseAdmin.from("contact_messages").select("id", { count: "exact", head: true }).eq("sender_hash", sender).gte("created_at", hourAgo);
    if ((fromSender || 0) >= IP_MAX_PER_HOUR) return bad("Too many messages from this device. Please try again in a while, or email contact@kramasha.com.", 429);
    const { count: lastHour } = await supabaseAdmin.from("contact_messages").select("id", { count: "exact", head: true }).gte("created_at", hourAgo);
    if ((lastHour || 0) >= ALL_MAX_PER_HOUR) return bad("We're getting a lot of messages right now. Please email contact@kramasha.com instead.", 429);
    const { data: dup } = await supabaseAdmin.from("contact_messages").select("id").eq("email", email).eq("message", message).gte("created_at", dayAgo).limit(1);
    if (dup && dup.length) return Response.json({ success: true }); // already have it

    const { error } = await supabaseAdmin.from("contact_messages").insert({ name, email, phone: phone || null, topic, message, sender_hash: sender });
    if (error) throw error;

    // Tell the platform admins (best effort; never fails the visitor's message). Only the first few each hour.
    if ((lastHour || 0) < PUSH_MAX_PER_HOUR) try {
      const { data: admins } = await supabaseAdmin.from("profiles").select("id").eq("role", "admin");
      await Promise.all((admins || []).map((a: { id: string }) =>
        sendPushToUser(a.id, "New website message", `${name}: ${message.slice(0, 90)}`, { url: "/admin/tickets" }, "kramasha-contact").catch(() => {})));
    } catch { /* push is optional */ }

    return Response.json({ success: true });
  } catch (_e) {
    return bad("Couldn't send your message. Please try again, or email contact@kramasha.com.", 500);
  }
}));

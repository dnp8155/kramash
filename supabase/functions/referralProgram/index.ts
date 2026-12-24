import { withCors } from "../_shared/cors.ts";
// referralProgram — Refer & earn. Deploy with --no-verify-jwt: "info" is used on the sign-up page before anyone is
// signed in. The other actions check the signed-in user themselves.
//   { action: "info", code }                 → the inviting business's name (public; nothing else is shown)
//   { action: "mine", workspace_id }         → owner only: the business's invite code (made on first use) and who joined
//   { action: "claim", workspace_id, code }  → owner of a brand-new business: 15 days of Pro, once
import { supabaseAdmin, getUserFromRequest } from "../_shared/supabaseClient.ts";
import { grantReferralDays, referralsEnabled } from "../_shared/referrals.ts";
import { REFERRAL_DAYS, MAX_REWARDS, claimBlockReason, makeReferralCode, normalizeReferralCode, inviterChecklist, inviterReady, sameContact, type InviterCounts } from "../_shared/referralRules.ts";

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const SECRET = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

// One-way, salted fingerprint of the caller's network address (the address itself is never stored).
async function ipHash(req: Request): Promise<string> {
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${SECRET}:referral:${ip}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

// How much the business really uses Kramasha: bookings (not cancelled), clients, team members other than itself.
async function usageCounts(workspaceId: string): Promise<InviterCounts> {
  const head = { count: "exact" as const, head: true };
  const [ev, cl, tm] = await Promise.all([
    supabaseAdmin.from("events").select("id", head).eq("workspace_id", workspaceId).neq("status", "cancelled"),
    supabaseAdmin.from("clients").select("id", head).eq("workspace_id", workspaceId),
    supabaseAdmin.from("team_members").select("id", head).eq("workspace_id", workspaceId).or("is_self.is.null,is_self.eq.false"),
  ]);
  return { events: ev.count || 0, clients: cl.count || 0, team: tm.count || 0 };
}

async function isOwner(userId: string, workspaceId: string) {
  const { data } = await supabaseAdmin.from("workspace_members").select("role").eq("workspace_id", workspaceId).eq("user_id", userId).limit(1);
  return data?.[0]?.role === "owner";
}

async function codeOwner(code: string) {
  const { data } = await supabaseAdmin.from("referral_codes").select("workspace_id").eq("code", code).maybeSingle();
  if (!data?.workspace_id) return null;
  const { data: ws } = await supabaseAdmin.from("workspaces").select("id, name, owner_user_id, plan_status, phone, email").eq("id", data.workspace_id).maybeSingle();
  return ws || null;
}

async function ensureCode(workspaceId: string): Promise<string> {
  const { data } = await supabaseAdmin.from("referral_codes").select("code").eq("workspace_id", workspaceId).maybeSingle();
  if (data?.code) return data.code;
  // A clash with an existing code is astronomically unlikely, but try a few times rather than fail.
  for (let i = 0; i < 5; i++) {
    const code = makeReferralCode((n) => crypto.getRandomValues(new Uint8Array(n)));
    const { error } = await supabaseAdmin.from("referral_codes").insert({ workspace_id: workspaceId, code });
    if (!error) return code;
    const { data: again } = await supabaseAdmin.from("referral_codes").select("code").eq("workspace_id", workspaceId).maybeSingle();
    if (again?.code) return again.code; // made by a second tab at the same moment
  }
  throw new Error("Could not create your invite code. Please try again.");
}

Deno.serve(withCors(async (req) => {
  if (req.method !== "POST") return bad("Method not allowed", 405);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");
  const action = String(body.action || "");

  try {
    // Switched off by the admin: no new invites are shown or accepted. Rewards for businesses that already joined are
    // still given when they pay (a promise already made).
    const enabled = await referralsEnabled();

    if (action === "info") {
      if (!enabled) return Response.json({ valid: false, paused: true });
      const code = normalizeReferralCode(body.code);
      const ws = code ? await codeOwner(code) : null;
      if (!ws || ws.plan_status === "suspended" || !inviterReady(await usageCounts(ws.id))) return Response.json({ valid: false });
      return Response.json({ valid: true, code, business: ws.name || "A Kramasha user", days: REFERRAL_DAYS });
    }

    const user = await getUserFromRequest(req);
    if (!user) return bad("Please sign in again.", 401);
    const workspaceId = String(body.workspace_id || "");
    if (!workspaceId) return bad("workspace_id required");
    if (!(await isOwner(user.id, workspaceId))) return bad("Only the business owner can do this.", 403);

    if (action === "mine") {
      // The link appears once the business really uses Kramasha (a booking, a client, a team member).
      const counts = await usageCounts(workspaceId);
      const ready = inviterReady(counts);
      const code = ready ? await ensureCode(workspaceId) : null;
      const { data: rows } = await supabaseAdmin.from("referrals")
        .select("id, referred_name, status, created_at, rewarded_at, referrer_reward_until")
        .eq("referrer_workspace_id", workspaceId).order("created_at", { ascending: false }).limit(200);
      const list = rows || [];
      const rewarded = list.filter((r: any) => r.status === "rewarded").length;
      return Response.json({
        code, ready, checklist: inviterChecklist(counts), days: REFERRAL_DAYS, paused: !enabled,
        stats: { joined: list.length, upgraded: list.filter((r: any) => r.status !== "joined").length, rewards: rewarded, max_rewards: MAX_REWARDS, days_earned: rewarded * REFERRAL_DAYS },
        referrals: list,
      });
    }

    if (action === "claim") {
      if (!enabled) return bad("Refer & Earn is paused right now, so this invite can't be used.");
      const code = normalizeReferralCode(body.code);
      if (!code) return bad("This invite link isn't valid.");
      const found = await codeOwner(code);
      // A suspended business's link can't be used (the sign-up page doesn't show it either).
      const referrer = found && found.plan_status !== "suspended" ? found : null;
      const { data: invitee } = await supabaseAdmin.from("workspaces").select("id, name, created_at, owner_user_id, phone, email").eq("id", workspaceId).maybeSingle();
      if (!invitee) return bad("Business not found.", 404);

      const { data: already } = await supabaseAdmin.from("referrals").select("id, referrer_workspace_id").eq("referred_workspace_id", workspaceId).maybeSingle();
      // One invite per person: a business they had before (even a deleted one) already used one.
      const { count: ownerUsed } = await supabaseAdmin.from("referrals").select("id", { count: "exact", head: true }).eq("referred_owner_id", user.id);
      // Same invite tapped twice (a retry): fine, nothing more to do.
      if (already && referrer && already.referrer_workspace_id === referrer.id) return Response.json({ ok: true, already: true });

      const { data: subs } = await supabaseAdmin.from("workspace_subscriptions").select("source").eq("workspace_id", workspaceId);
      const hadProBefore = (subs || []).some((s: any) => ["PAYMENT_GATEWAY", "ADMIN", "PROMOTIONAL", "REFERRAL"].includes(s.source));
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const { count } = referrer
        ? await supabaseAdmin.from("referrals").select("id", { count: "exact", head: true }).eq("referrer_workspace_id", referrer.id).gte("created_at", since)
        : { count: 0 };

      const fingerprint = await ipHash(req);
      const [{ count: fromDevice }, ready] = await Promise.all([
        supabaseAdmin.from("referrals").select("id", { count: "exact", head: true }).eq("claim_ip_hash", fingerprint).gte("created_at", since),
        referrer ? usageCounts(referrer.id).then(inviterReady) : Promise.resolve(false),
      ]);
      const reason = claimBlockReason({
        inviterReady: !referrer || ready, joinsFromDevice30Days: fromDevice || 0,
        sameContactAsInviter: !!referrer && sameContact(referrer, invitee),
        referrerWorkspaceId: referrer?.id || null, referrerOwnerId: referrer?.owner_user_id || null,
        inviteeWorkspaceId: workspaceId, inviteeOwnerId: invitee.owner_user_id || user.id, inviteeCreatedAt: user.created_at || invitee.created_at,
        now: new Date(), alreadyReferred: !!already || (ownerUsed || 0) > 0, hadProBefore, joinsLast30Days: count || 0,
      });
      if (reason) return bad(reason);

      // The row first: its unique key on the new business is what makes this once-only, even with two tabs.
      const { data: ref, error: refError } = await supabaseAdmin.from("referrals").insert({
        referrer_workspace_id: referrer!.id, referred_workspace_id: workspaceId, code, referred_name: invitee.name || null, referred_owner_id: user.id, status: "joined", claim_ip_hash: fingerprint,
      }).select("id").single();
      if (refError || !ref) return Response.json({ ok: true, already: true });

      try {
        const granted = await grantReferralDays(workspaceId, `Invited by ${referrer!.name || "a Kramasha user"}: ${REFERRAL_DAYS} days of Pro free`, user.id);
        if (granted?.subscriptionId) await supabaseAdmin.from("referrals").update({ invitee_subscription_id: granted.subscriptionId }).eq("id", ref.id);
        return Response.json({ ok: true, until: granted?.until || null, days: REFERRAL_DAYS, business: referrer!.name || null });
      } catch (e) {
        // Nothing given: free the invite so a retry can finish it.
        await supabaseAdmin.from("referrals").delete().eq("id", ref.id);
        throw e;
      }
    }

    return bad("Unknown action");
  } catch (e) {
    console.error("referralProgram", action, (e as Error)?.message || e);
    return bad("Something went wrong. Please try again.", 500);
  }
}));


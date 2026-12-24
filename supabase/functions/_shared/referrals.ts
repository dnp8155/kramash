// Refer & earn, the database side. Rules (days, limits, who may claim) live in referralRules.ts.
import { supabaseAdmin } from "./supabaseClient.ts";
import { PLAN_CODES, clearExpiryReminders } from "./planEngine.ts";
import { REFERRAL_DAYS, MAX_REWARDS, addDaysIso, rewardUntil } from "./referralRules.ts";
import { sendPushToUser } from "./sendPush.ts";

// The admin switch (Admin → Plans & Pricing). Missing or unreadable = on, so a hiccup never blocks a reward.
export async function referralsEnabled(): Promise<boolean> {
  try {
    const { data } = await supabaseAdmin.from("platform_settings").select("value").eq("key", "referrals_enabled").maybeSingle();
    return data?.value !== false;
  } catch { return true; }
}

const todayIso = () => new Date().toISOString().slice(0, 10);

async function proPlanId(): Promise<string | null> {
  const { data } = await supabaseAdmin.from("plans").select("id").eq("code", PLAN_CODES.PRO).limit(1);
  return data?.[0]?.id || null;
}

// The workspace's active Pro row that ends last (null when it isn't on Pro, or Pro has already ended).
async function currentPro(workspaceId: string, proId: string) {
  const { data } = await supabaseAdmin.from("workspace_subscriptions").select("*")
    .eq("workspace_id", workspaceId).eq("status", "ACTIVE").eq("plan_id", proId);
  const today = todayIso();
  const live = (data || []).filter((s: any) => !s.expires_at || String(s.expires_at).slice(0, 10) >= today)
    .sort((a: any, b: any) => String(b.expires_at || "9999").localeCompare(String(a.expires_at || "9999")));
  return live[0] || null;
}

// Give a workspace REFERRAL_DAYS of Pro. On Pro already: its current period is extended by that many days (a paid
// period stays a paid period, just longer). Not on Pro: a new Referral period starts today. Returns the new end date.
export async function grantReferralDays(workspaceId: string, note: string, actorUserId: string | null = null): Promise<{ until: string; subscriptionId: string } | null> {
  const proId = await proPlanId();
  if (!proId) return null;
  const today = todayIso();
  const live = await currentPro(workspaceId, proId);

  if (live && live.expires_at) {
    // Added in one step in the database, so two rewards arriving together both count (30 days, not 15).
    const { data: extended, error } = await supabaseAdmin.rpc("extend_subscription_days", { p_subscription_id: live.id, p_days: REFERRAL_DAYS, p_note: note });
    if (error) throw error;
    const until = String(extended || rewardUntil(today, String(live.expires_at).slice(0, 10))).slice(0, 10);
    await clearExpiryReminders(workspaceId);
    return { until, subscriptionId: live.id };
  }
  if (live && !live.expires_at) return { until: "", subscriptionId: live.id }; // Pro with no end date: nothing to add

  const until = addDaysIso(today, REFERRAL_DAYS);
  const { data: existing } = await supabaseAdmin.from("workspace_subscriptions").select("id").eq("workspace_id", workspaceId).eq("status", "ACTIVE");
  const { data: ws } = await supabaseAdmin.from("workspaces").select("owner_user_id, plan_status").eq("id", workspaceId).maybeSingle();
  // Saved first; only then are the old rows closed, so a failed save never leaves the workspace without a plan.
  const { data: sub, error } = await supabaseAdmin.from("workspace_subscriptions").insert({
    workspace_id: workspaceId, plan_id: proId, pricing_id: null, status: "ACTIVE",
    started_at: today, expires_at: until, auto_renew: false, source: "REFERRAL",
    assigned_price: 0, billing_cycle_snapshot: null, updated_by: actorUserId, created_by_id: ws?.owner_user_id || actorUserId,
    note,
  }).select("id").single();
  if (error || !sub?.id) throw new Error(error?.message || "Could not add the free Pro days");
  for (const s of existing || []) {
    if (s.id === sub.id) continue;
    await supabaseAdmin.from("workspace_subscriptions").update({ status: "CANCELLED", note: "Replaced by referral Pro days" }).eq("id", s.id);
  }
  // Never lift an admin suspension.
  if (ws?.plan_status !== "suspended") {
    await supabaseAdmin.from("workspaces").update({ plan_type: "pro", plan_status: "active" }).eq("id", workspaceId);
  }
  await clearExpiryReminders(workspaceId);
  return { until, subscriptionId: sub.id };
}

// Called after a Pro payment succeeds. If this business joined through an invite and this is its first payment,
// the inviter gets their 15 days (once: the row is claimed joined → rewarded before anything is given).
// Best effort: never throws, so it can never affect the payment itself.
export async function rewardReferrerFor(paidWorkspaceId: string): Promise<void> {
  try {
    const { data: pending } = await supabaseAdmin.from("referrals").select("id, referrer_workspace_id, referred_name")
      .eq("referred_workspace_id", paidWorkspaceId).eq("status", "joined").maybeSingle();
    if (!pending) return;
    // At most MAX_REWARDS rewards per inviting business. Past that the invite is closed as "capped" (a thank-you, no days).
    const { count: earned } = await supabaseAdmin.from("referrals").select("id", { count: "exact", head: true })
      .eq("referrer_workspace_id", pending.referrer_workspace_id).eq("status", "rewarded");
    const capped = (earned || 0) >= MAX_REWARDS;
    // Claimed joined → rewarded/capped in one step, so the browser check and the webhook can't both give days.
    const { data: claimed } = await supabaseAdmin.from("referrals")
      .update({ status: capped ? "capped" : "rewarded", rewarded_at: new Date().toISOString() })
      .eq("id", pending.id).eq("status", "joined")
      .select("id, referrer_workspace_id, referred_name");
    const row = claimed?.[0];
    if (!row) return;
    const name = row.referred_name || "A business you invited";
    let result = null;
    if (!capped) {
      try {
        result = await grantReferralDays(row.referrer_workspace_id, `Referral reward: ${name} upgraded to Pro`);
      } catch (e) {
        // Put it back so the next payment event (the webhook, a retry) can try again.
        await supabaseAdmin.from("referrals").update({ status: "joined", rewarded_at: null }).eq("id", row.id);
        throw e;
      }
      if (result?.until) await supabaseAdmin.from("referrals").update({ referrer_reward_until: result.until }).eq("id", row.id);
    }
    const added = !capped && !!result?.until;
    const { data: ws } = await supabaseAdmin.from("workspaces").select("owner_user_id").eq("id", row.referrer_workspace_id).maybeSingle();
    if (!ws?.owner_user_id) return;
    const title = "Thank You ✨";
    const message = added
      ? `${name} upgraded to Pro. ${REFERRAL_DAYS} days of Pro have been added to your plan.`
      : `${name} upgraded to Pro. Thank you for spreading the word about Kramasha!`;
    // In the bell (once: this code runs only for the caller that claimed the row), and as a push.
    await supabaseAdmin.from("notifications").insert({
      workspace_id: row.referrer_workspace_id, user_id: ws.owner_user_id, type: "general", title, message,
      related_entity_type: "referral", related_entity_id: row.id, read: false,
    }).then(() => {}, () => {});
    await sendPushToUser(ws.owner_user_id, title, message, { url: "/refer" }, "kramasha-referral", row.referrer_workspace_id).catch(() => {});
  } catch (e) {
    console.error("referral reward failed (payment is fine)", (e as Error)?.message || e);
  }
}

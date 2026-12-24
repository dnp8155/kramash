// Shared plan-resolution + limit-enforcement logic for Edge Functions.
// Uses supabaseAdmin (service role) to bypass RLS.

import { supabaseAdmin } from "./supabaseClient.ts";

export const PLAN_CODES = { FREE: "FREE", PRO: "PRO" };
export const SUB_STATUS = { ACTIVE: "ACTIVE", EXPIRED: "EXPIRED", CANCELLED: "CANCELLED", SUSPENDED: "SUSPENDED" };

export const BOOLEAN_LIMIT_KEYS = new Set([
  "pdf_export_enabled",
  "reminders_enabled",
  "notifications_enabled",
  "link_sharing_enabled",
  "client_portal_enabled",
  "team_portal_enabled",
  "excel_csv_export_enabled",
  "event_display_customization_enabled",
  "quotation_logo_enabled",
  "advanced_theme_enabled"
]);

export const UNLIMITED = 999999;

// Admin accounts the app treats as Pro without a subscription (EXEMPT_ADMIN_EMAILS in src/lib/planService.js).
// The server marks their workspaces as isAdminAccount, so push reminders and alerts reach them like any Pro
// workspace. Plan code and limits stay as they are, so admin stats and plan labels don't change.
export const PRO_EXEMPT_EMAILS = new Set(
  (Deno.env.get("PRO_EXEMPT_EMAILS") || "ns51@dipakpatel.site,krishnashahphotography@gmail.com")
    .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
);
// Push and notification alerts are allowed: Pro (notifications_enabled), or an admin account (not suspended).
export function pushAllowedFor(ctx: { limits?: Record<string, any>; isAdminAccount?: boolean; suspended?: boolean } | null | undefined): boolean {
  if (!ctx) return false;
  return ctx.limits?.notifications_enabled === true || (!!ctx.isAdminAccount && !ctx.suspended);
}

export function parseLimitValue(key: string, rawValue: string): number | boolean {
  if (BOOLEAN_LIMIT_KEYS.has(key)) return ["true", "1"].includes(String(rawValue).toLowerCase());
  const n = parseInt(String(rawValue), 10);
  return isNaN(n) ? UNLIMITED : n;
}

export function computeExpiry(startDateStr: string, durationMonths: number): string {
  const d = new Date(startDateStr + "T00:00:00");
  const originalDay = d.getDate();
  d.setMonth(d.getMonth() + durationMonths);
  if (d.getDate() !== originalDay) d.setDate(0);
  return d.toISOString().split("T")[0];
}

export function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

export async function verifyWorkspaceMembership(userId: string, workspaceId: string): Promise<boolean> {
  const { data: memberships } = await supabaseAdmin
    .from("workspace_members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .limit(1);
  if (memberships && memberships.length > 0) return true;

  const { data: ws } = await supabaseAdmin
    .from("workspaces")
    .select("owner_user_id")
    .eq("id", workspaceId)
    .single();
  if (ws && ws.owner_user_id === userId) return true;

  return false;
}

export async function resolvePlanContext(workspaceId: string) {
  const { data: subs } = await supabaseAdmin
    .from("workspace_subscriptions")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(50);

  const activeSub = (subs && subs.find((s) => s.status === SUB_STATUS.ACTIVE)) || (subs && subs[0]) || null;

  let planCode = PLAN_CODES.FREE;
  let planStatus = "free";
  let isExpired = false;
  let expiresAt: string | null = null;
  let subscription = activeSub;

  if (activeSub) {
    if (activeSub.plan_id) {
      const { data: plan } = await supabaseAdmin
        .from("plans")
        .select("*")
        .eq("id", activeSub.plan_id)
        .single();
      if (plan) planCode = plan.code;
    }
    // Valid through the whole expiry day (same rule as the app).
    if (activeSub.expires_at) {
      if (String(activeSub.expires_at).slice(0, 10) < todayStr() && activeSub.status === SUB_STATUS.ACTIVE) isExpired = true;
    }
    if (activeSub.status === SUB_STATUS.EXPIRED) isExpired = true;
    if (isExpired) {
      planCode = PLAN_CODES.FREE;
      planStatus = "expired";
    } else if (activeSub.status !== SUB_STATUS.ACTIVE) {
      // Cancelled or suspended never counts as Pro.
      planCode = PLAN_CODES.FREE;
      planStatus = String(activeSub.status || "").toLowerCase();
    } else {
      planStatus = "active";
    }
    expiresAt = activeSub.expires_at || null;
  }

  // A workspace can be suspended with no subscription row at all (Free), so the workspace's own flag counts too.
  const { data: wsRow } = await supabaseAdmin.from("workspaces").select("plan_status, owner_user_id").eq("id", workspaceId).single();
  const suspended = !!((wsRow && wsRow.plan_status === "suspended") || (activeSub && activeSub.status === SUB_STATUS.SUSPENDED));
  if (suspended) {
    planCode = PLAN_CODES.FREE;
    planStatus = "suspended";
  }

  const { data: plans } = await supabaseAdmin
    .from("plans")
    .select("*")
    .eq("code", planCode);
  const planRecord = (plans && plans[0]) || null;

  let limits: Record<string, any> = {};
  if (planRecord) {
    const { data: planLimits } = await supabaseAdmin
      .from("plan_limits")
      .select("*")
      .eq("plan_id", planRecord.id)
      .eq("enabled", true);
    for (const pl of planLimits || []) {
      limits[pl.limit_key] = parseLimitValue(pl.limit_key, pl.limit_value);
    }
  }

  let storageGb = limits.max_storage_gb || 0;
  if (activeSub && activeSub.pricing_id && !isExpired) {
    const { data: pricing } = await supabaseAdmin
      .from("plan_pricings")
      .select("*")
      .eq("id", activeSub.pricing_id)
      .single();
    if (pricing && typeof pricing.storage_gb === "number") storageGb = pricing.storage_gb;
  }

  // Owned by an admin account (see PRO_EXEMPT_EMAILS).
  let isAdminAccount = false;
  if (wsRow?.owner_user_id && PRO_EXEMPT_EMAILS.size) {
    const { data: owner } = await supabaseAdmin.from("profiles").select("email").eq("id", wsRow.owner_user_id).maybeSingle();
    isAdminAccount = !!owner?.email && PRO_EXEMPT_EMAILS.has(String(owner.email).toLowerCase().trim());
  }

  return { planCode, planStatus, suspended, isExpired, expiresAt, subscription, limits, planRecord, storageGb, isAdminAccount };
}

export async function countUsage(workspaceId: string, resourceKey: string): Promise<number> {
  switch (resourceKey) {
    case "max_events": {
      const { data } = await supabaseAdmin.from("events").select("id").eq("workspace_id", workspaceId);
      return (data || []).length;
    }
    case "max_team_members": {
      const { data } = await supabaseAdmin.from("team_members").select("id").eq("workspace_id", workspaceId).eq("status", "active");
      return (data || []).length;
    }
    case "max_services": {
      const { data } = await supabaseAdmin.from("services").select("id").eq("workspace_id", workspaceId).eq("status", "active");
      return (data || []).length;
    }
    case "max_leads": {
      // A count only: no need to download every lead just to number them.
      const { count } = await supabaseAdmin.from("leads").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
      return count ?? 0;
    }
    default:
      return 0;
  }
}

export function checkResourceLimit(limits: Record<string, any>, resourceKey: string, currentUsage: number) {
  const limit = limits[resourceKey];
  if (limit === undefined || limit === null) return { allowed: true, limit: UNLIMITED, current: currentUsage };
  if (limit >= UNLIMITED) return { allowed: true, limit: UNLIMITED, current: currentUsage };
  return { allowed: currentUsage < limit, limit, current: currentUsage };
}

export async function resolveActiveSubscription(workspaceId: string) {
  const { data: subs } = await supabaseAdmin
    .from("workspace_subscriptions")
    .select("*")
    .eq("workspace_id", workspaceId)
    .in("status", ["ACTIVE", "SUSPENDED"])
    .order("created_at", { ascending: false })
    .limit(5);
  if (!subs || subs.length === 0) return null;
  const sub = subs[0];

  if (sub.status === "ACTIVE" && sub.expires_at) {
    const now = todayStr();
    if (sub.expires_at < now) {
      await supabaseAdmin
        .from("workspace_subscriptions")
        .update({ status: "EXPIRED", note: "Auto-expired (date check)" })
        .eq("id", sub.id);
      return { ...sub, status: "EXPIRED" };
    }
  }
  return sub;
}

export function getEffectivePlanCode(subscription: any): string {
  if (!subscription) return "FREE";
  if (subscription.status === "EXPIRED" || subscription.status === "CANCELLED") return "FREE";
  if (subscription.status === "SUSPENDED") return "FREE";
  return subscription.plan_code_snapshot || "FREE";
}

// Pro was renewed (paid, or given by an admin): the old "Pro ending" / "Pro expired" reminders no longer apply, so
// they leave the bell. They are cleared, not deleted (migration 0076): the kept row is what stops the same reminder
// from being made again. Before 0076 they are marked read instead. Best effort: never blocks the renewal.
export async function clearExpiryReminders(workspaceId: string): Promise<void> {
  try {
    const types = ["subscription_expiring", "subscription_expired"];
    const { error } = await supabaseAdmin.from("notifications")
      .update({ dismissed: true, read: true })
      .eq("workspace_id", workspaceId).in("type", types).eq("dismissed", false);
    if (error) {
      await supabaseAdmin.from("notifications").update({ read: true }).eq("workspace_id", workspaceId).in("type", types);
    }
  } catch (e) {
    console.warn("clearExpiryReminders failed", workspaceId, (e as Error)?.message || e);
  }
}

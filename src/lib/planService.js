import { base44 } from "@/api/base44Client";
import { staggeredAllSettled } from "@/lib/staggeredLoader";
import { fetchUsageCounts } from "@/lib/oneCall";

// Limit keys that are boolean feature flags vs numeric resource caps.
const BOOLEAN_KEYS = new Set([
  "pdf_export_enabled",
  "reminders_enabled",
  "notifications_enabled",
  "link_sharing_enabled",
  "client_portal_enabled",
  "team_portal_enabled",
  "excel_csv_export_enabled",
  "event_display_customization_enabled",
  "quotation_logo_enabled",
  "advanced_theme_enabled",
  "client_email_enabled"
]);

// Spec'd Free-plan caps, used only when the DB has no row for a key.
export const FREE_DEFAULT_LIMITS = { max_events: 5, max_team_members: 3, max_services: 5, max_leads: 50 };
// Existing rows use "1"/"0" as well as "true"/"false" for flags.
const parseFlag = (v) => ["true", "1"].includes(String(v).toLowerCase());
const UNLIMITED = 999999;

// Admin users exempt from plan limits — they get full Pro access without
// needing an active subscription. Only these specific emails are exempt.
const EXEMPT_ADMIN_EMAILS = new Set([
  "ns51@dipakpatel.site",
  "krishnashahphotography@gmail.com"
]);

let planConfigCache = null;
let planConfigLoadedAt = 0;
// Plan prices and limits are kept for a short while only, so a change made in Admin → Plans shows up within a couple of
// minutes (and straight away on Your Plan, which asks for fresh ones) — not only after the app is closed and reopened.
const PLAN_CONFIG_TTL_MS = 2 * 60 * 1000;

// Check if the current logged-in user is an exempt admin (by email).
async function isCurrentUserExempt() {
  try {
    const me = await base44.auth.me();
    const email = (me?.email || "").toLowerCase().trim();
    return EXEMPT_ADMIN_EMAILS.has(email);
  } catch {
    return false;
  }
}

// Load the global plan/pricing/limit configuration (readable by all authenticated users).
// A renewal = an earlier period of the same plan that ran up to (or past) the day before this one starts.
// The Free row every workspace gets at signup (ONBOARDING) and a Pro that lapsed long ago don't count,
// so a first Pro is welcomed as new, not "renewed". Pure, tested in tests/planRenewal.test.js.
export function isRenewalOf(activeSub, subs) {
  if (!activeSub || !Array.isArray(subs)) return false;
  const start = String(activeSub.started_at || activeSub.created_date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return false;
  const [y, m, d] = start.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  return subs.some((s) => s.id !== activeSub.id && s.source !== "ONBOARDING" && s.plan_id === activeSub.plan_id
    && !!s.expires_at && String(s.expires_at).slice(0, 10) >= prev);
}

export async function loadPlanConfig(force = false) {
  if (planConfigCache && !force && Date.now() - planConfigLoadedAt < PLAN_CONFIG_TTL_MS) return planConfigCache;
  // Sequential (waveSize=1) — avoids 3-call concurrent burst that triggers
  // 429 rate limits when this fires alongside page data queries on mount.
  const [plansR, pricingsR, allLimitsR] = await staggeredAllSettled([
    () => base44.entities.Plan.list(),
    () => base44.entities.PlanPricing.list(),
    () => base44.entities.PlanLimit.list()
  ], { waveSize: 1, waveDelay: 150 });
  // If the plan list itself failed (e.g. 429), don't cache an empty config —
  // that would resolve paying users to FREE. Throw so the caller retries.
  if (plansR.status !== "fulfilled" || !Array.isArray(plansR.value) || plansR.value.length === 0) {
    throw new Error("Failed to load plan config");
  }
  const plans = plansR.value;
  const pricings = pricingsR.status === "fulfilled" ? pricingsR.value : [];
  const allLimits = allLimitsR.status === "fulfilled" ? allLimitsR.value : [];
  const limitsByPlan = {};
  for (const pl of allLimits) {
    if (!pl.enabled) continue;
    const plan = plans.find((p) => p.id === pl.plan_id);
    if (!plan) continue;
    if (!limitsByPlan[plan.code]) limitsByPlan[plan.code] = {};
    limitsByPlan[plan.code][pl.limit_key] = BOOLEAN_KEYS.has(pl.limit_key)
      ? parseFlag(pl.limit_value)
      : parseInt(String(pl.limit_value), 10);
  }
  planConfigCache = { plans, pricings, limitsByPlan };
  planConfigLoadedAt = Date.now();
  return planConfigCache;
}

export function clearPlanConfigCache() {
  planConfigCache = null;
  planConfigLoadedAt = 0;
}

// Resolve the effective plan + limits for a workspace (checks expiry at resolution time).
export async function resolveWorkspacePlan(workspaceId) {
  const config = await loadPlanConfig();
  const [subs, isExempt] = await Promise.all([
    base44.entities.WorkspaceSubscription.filter(
      { workspace_id: workspaceId },
      "-created_date",
      50
    ),
    isCurrentUserExempt()
  ]);
  const activeSub = (subs && subs.find((s) => s.status === "ACTIVE")) || (subs && subs[0]) || null;

  let planCode = "FREE";
  let planStatus = "free";
  let isExpired = false;
  let expiresAt = null;
  let subscription = activeSub;

  if (activeSub) {
    const plan = config.plans.find((p) => p.id === activeSub.plan_id);
    if (plan) planCode = plan.code;
    if (activeSub.expires_at) {
      // Valid through the END of the expiry day (all cycles: 1 month, 6 months, 1 year...).
      const exp = new Date(String(activeSub.expires_at).slice(0, 10) + "T23:59:59.999");
      if (exp < new Date() && activeSub.status === "ACTIVE") isExpired = true;
    }
    const subStatus = String(activeSub.status || "ACTIVE").toUpperCase();
    if (subStatus === "EXPIRED") isExpired = true;
    if (isExpired) {
      planCode = "FREE";
      planStatus = "expired";
    } else if (subStatus !== "ACTIVE") {
      // Cancelled or suspended: Pro is only for an ACTIVE subscription. (The status is kept so the
      // Your Plan page can say "suspended" / "cancelled".)
      planCode = "FREE";
      planStatus = subStatus.toLowerCase();
    } else {
      planStatus = "active";
    }
    expiresAt = activeSub.expires_at || null;
  }

  // Exempt admin users get full Pro access regardless of subscription status.
  if (isExempt) {
    planCode = "PRO";
    planStatus = "active";
    isExpired = false;
  }

  // For Pro users, ensure ALL boolean feature flags default to true even if
  // the Pro plan limits row is missing from the database. This prevents
  // features like Link Sharing, Client Portal, Team Portal from being
  // disabled for legitimate Pro subscribers due to missing config rows.
  const rawLimits = isExempt
    ? {
        // Exempt admins get every numeric limit as unlimited and every
        // boolean feature flag enabled, regardless of what PRO defines.
        ...Object.fromEntries(
          Object.keys(config.limitsByPlan["PRO"] || {}).map((k) => [
            k,
            BOOLEAN_KEYS.has(k) ? true : UNLIMITED
          ])
        ),
        max_events: UNLIMITED,
        max_team_members: UNLIMITED,
        max_services: UNLIMITED,
        max_storage_gb: UNLIMITED,
        max_leads: UNLIMITED,
        pdf_export_enabled: true,
        reminders_enabled: true,
        notifications_enabled: true,
        link_sharing_enabled: true,
        client_portal_enabled: true,
        team_portal_enabled: true,
        excel_csv_export_enabled: true,
        event_display_customization_enabled: true,
        quotation_logo_enabled: true,
        advanced_theme_enabled: true,
        client_email_enabled: true
      }
    : (config.limitsByPlan[planCode] || {});

  // Pro users: fill in any missing boolean feature flags as `true`.
  // This handles the case where the Pro plan_limits rows don't exist
  // in the database but the user has an active Pro subscription.
  const limits = (planCode === "PRO" || isExempt)
    ? {
        ...rawLimits,
        pdf_export_enabled: rawLimits.pdf_export_enabled ?? true,
        reminders_enabled: rawLimits.reminders_enabled ?? true,
        notifications_enabled: rawLimits.notifications_enabled ?? true,
        link_sharing_enabled: rawLimits.link_sharing_enabled ?? true,
        client_portal_enabled: rawLimits.client_portal_enabled ?? true,
        team_portal_enabled: rawLimits.team_portal_enabled ?? true,
        excel_csv_export_enabled: rawLimits.excel_csv_export_enabled ?? true,
        event_display_customization_enabled: rawLimits.event_display_customization_enabled ?? true,
        quotation_logo_enabled: rawLimits.quotation_logo_enabled ?? true,
        advanced_theme_enabled: rawLimits.advanced_theme_enabled ?? true,
        client_email_enabled: rawLimits.client_email_enabled ?? true,
      }
    // PDF export is available on every plan, so the stored flag (seeded as off for Free) is never allowed to turn it off.
    : { ...FREE_DEFAULT_LIMITS, ...rawLimits, pdf_export_enabled: true };

  // Resolve per-billing-cycle storage from the active subscription's pricing.
  let storageGb = limits.max_storage_gb || 0;
  if (activeSub && activeSub.pricing_id && !isExpired) {
    const subPricing = config.pricings.find((p) => p.id === activeSub.pricing_id);
    if (subPricing && typeof subPricing.storage_gb === "number") {
      storageGb = subPricing.storage_gb;
    }
  }

  return {
    planCode,
    planStatus,
    // Kramasha admin account (built-in list): Pro is included, so Your Plan shows no plans to buy.
    isAdminAccount: !!isExempt,
    isExpired,
    expiresAt,
    subscription,
    hadEarlierSubscription: isRenewalOf(activeSub, subs),
    limits,
    storageGb,
    plans: config.plans,
    pricings: config.pricings,
    limitsByPlan: config.limitsByPlan
  };
}

// What Free and Pro each get, for the Plan Comparison table on the Your Plan page. Same fallbacks the app uses
// when a plan has no row for a setting: Free uses the spec'd caps and every feature off except PDF export;
// Pro is unlimited with every feature on.
export function comparisonLimits(limitsByPlan = {}) {
  const freeRaw = limitsByPlan.FREE || {};
  const proRaw = limitsByPlan.PRO || {};
  const numeric = ["max_events", "max_team_members", "max_services", "max_leads"];
  const free = { ...FREE_DEFAULT_LIMITS, ...freeRaw, pdf_export_enabled: true };
  const pro = {};
  for (const k of numeric) pro[k] = proRaw[k] ?? UNLIMITED;
  for (const k of BOOLEAN_KEYS) pro[k] = proRaw[k] ?? true;
  for (const k of BOOLEAN_KEYS) free[k] = !!free[k];
  return { free, pro };
}

// Count real usage from database records.
// Uses staggered loading to avoid 429 rate limits from concurrent calls.
export async function getUsage(workspaceId) {
  // One call that returns just the four numbers (0083_one_call_reads.sql)...
  const counts = await fetchUsageCounts(workspaceId);
  if (counts) return counts;
  // Offline: the requests below can only fail, so don't send them (the last real counts stay on screen).
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new TypeError("Failed to fetch (offline)");
  // ...or, until that migration is run, the old way: four requests, counting the rows.
  const [evR, mbR, svR, ldR] = await staggeredAllSettled([
    () => base44.entities.Event.filter({ workspace_id: workspaceId }),
    () => base44.entities.TeamMember.filter({ workspace_id: workspaceId, status: "active" }),
    () => base44.entities.Service.filter({ workspace_id: workspaceId, status: "active" }),
    () => base44.entities.Lead.filter({ workspace_id: workspaceId })
  ], { waveSize: 1, waveDelay: 200 });
  // Offline or a failed request: don't report 0s (that made a set-up workspace look new and showed the setup card).
  // Throwing keeps the last real counts on screen until the next refresh works.
  const failed = [evR, mbR, svR, ldR].find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
  return {
    events: evR.status === "fulfilled" ? (evR.value || []).length : 0,
    team_members: mbR.status === "fulfilled" ? (mbR.value || []).length : 0,
    services: svR.status === "fulfilled" ? (svR.value || []).length : 0,
    leads: ldR.status === "fulfilled" ? (ldR.value || []).length : 0
  };
}

export function canCreateResource(limits, key, currentUsage) {
  const limit = limits[key];
  if (limit === undefined || limit === null) return { allowed: true, limit: UNLIMITED };
  if (limit >= UNLIMITED) return { allowed: true, limit: UNLIMITED };
  return { allowed: currentUsage < limit, limit };
}

export function canUseFeature(limits, key) {
  return !!limits[key];
}

export const PLAN_UNLIMITED = UNLIMITED;
// "Why didn't you renew?" — asked once after a Pro period ends (Your Plan + one slim bar in the app). Optional, never
// blocking. Answers go to Help & Support as a ticket (category general = feedback), so admins read and reply there.
export const RENEWAL_REASONS = [
  "Too expensive",
  "Not using it enough",
  "Missing a feature I need",
  "Something didn't work well",
  "Found another app",
  "Business is slow / seasonal",
  "Was just trying it out",
  "Other",
];

export const RENEWAL_FEEDBACK_SUBJECT = "Pro not renewed: feedback";

const key = (subId) => `kramasha_renewal_feedback:${subId}`;
export function feedbackHandled(subId) {
  if (!subId) return true;
  try { return !!localStorage.getItem(key(subId)); } catch { return false; }
}
export function markFeedbackHandled(subId, how) {
  try { localStorage.setItem(key(subId), how); } catch { /* storage off: asked again next visit */ }
}

// Ask only when a Pro period has ended (paid or free launch/gift), the workspace is now on Free, and this person owns it.
export function shouldAskRenewalFeedback({ plan, role }) {
  const sub = plan?.subscription;
  return !!sub?.id && role === "owner" && !plan?.isAdminAccount && plan?.planCode !== "PRO"
    && plan?.planStatus === "expired" && !feedbackHandled(sub.id);
}

export function buildFeedbackTicket({ reasons, comment, subscription, workspace, user }) {
  const source = subscription?.source === "PROMOTIONAL" ? "Free launch month" : subscription?.source === "ADMIN" ? "Pro given by admin" : subscription?.source === "REFERRAL" ? "Referral Pro days" : "Paid Pro";
  const ended = String(subscription?.expires_at || "").slice(0, 10) || "unknown";
  const lines = [
    `Reasons: ${reasons.length ? reasons.join(", ") : "(none picked)"}`,
    `Comment: ${String(comment || "").trim() || "(none)"}`,
    "",
    `Plan: ${source}${(subscription?.billing_cycle_snapshot || subscription?.billing_cycle) ? ` (${subscription.billing_cycle_snapshot || subscription.billing_cycle})` : ""}, ended ${ended}`,
    `Workspace: ${workspace?.name || ""}`,
  ];
  return {
    workspace_id: workspace?.id,
    user_id: user?.id,
    user_name: user?.full_name || "",
    user_email: user?.email || "",
    subject: RENEWAL_FEEDBACK_SUBJECT,
    message: lines.join("\n"),
    category: "general",
    priority: "low",
    status: "open",
  };
}

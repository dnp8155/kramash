import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, X, MessageSquareHeart } from "lucide-react";
import { shouldAskRenewalFeedback, markFeedbackHandled } from "@/lib/renewalFeedback";
import { usePlan } from "@/hooks/usePlan";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useT } from "@/hooks/useT";
import { formatDate } from "@/lib/dates";
import { planValidity } from "@/lib/planValidity";
import { cn } from "@/lib/utils";

const SHOW_FROM_DAYS = 15; // from the day renewing opens, the same day the first reminder comes
const todayKey = () => new Date().toDateString();
const dismissKey = (subId) => `kramasha_pro_expiry_banner:${subId}`;
const dismissedToday = (subId) => { try { return localStorage.getItem(dismissKey(subId)) === todayKey(); } catch { return false; } };

// A slim bar across the app during Pro's last 15 days (owner only, not on Your Plan, which shows the full validity card).
// Amber, red in the last 2 days. Closing it hides it until tomorrow. Same placement as the suspended / update banners.
export default function ProExpiryBanner() {
  const t = useT();
  const { pathname } = useLocation();
  const { role } = useWorkspace();
  const { plan } = usePlan({ loadUsage: false });
  const sub = plan?.subscription;
  const v = plan?.planCode === "PRO" && !plan?.isAdminAccount && sub?.status === "ACTIVE" ? planValidity(sub) : null; // admins: Pro is included, no expiry nudges
  const [hidden, setHidden] = useState(() => (sub?.id ? dismissedToday(sub.id) : false));

  // The free launch month is only a month: its bar starts at 10 days.
  // Referral Pro is only 15 days: its bar starts at 5.
  const fromDays = sub?.source === "PROMOTIONAL" ? 10 : sub?.source === "REFERRAL" ? 5 : SHOW_FROM_DAYS;
  const show = !!v && !v.expired && v.daysLeft <= fromDays && role === "owner" && pathname !== "/plan" && !hidden && !(sub?.id && dismissedToday(sub.id));
  const urgent = v && v.daysLeft <= 2;
  const isLaunch = sub?.source === "PROMOTIONAL";
  // Whole phrases, so the Hindi / Gujarati app can translate them.
  const headline = !v ? ""
    : v.daysLeft === 0 ? t(isLaunch ? "Your free launch month ends today" : "Pro ends today")
    : v.daysLeft === 1 ? t(isLaunch ? "Your free launch month ends tomorrow" : "Pro ends tomorrow")
    : `${t(isLaunch ? "Free launch month" : "Pro")}: ${v.daysLeft} ${t("days left")}`;

  // After Pro ended: one slim, neutral bar asking why (until answered on Your Plan or closed here).
  const [askHidden, setAskHidden] = useState(false);
  const ask = !show && !askHidden && pathname !== "/plan" && shouldAskRenewalFeedback({ plan, role });
  const closeAsk = () => { if (sub?.id) markFeedbackHandled(sub.id, "closed"); setAskHidden(true); };

  const close = () => {
    try { localStorage.setItem(dismissKey(sub.id), todayKey()); } catch { /* storage off: hides for this visit */ }
    setHidden(true);
  };

  return (
    <AnimatePresence initial={false}>
      {ask && (
        <motion.div
          key="renewal-feedback-ask"
          role="status"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 34 }}
          className="overflow-hidden sticky top-0 z-30 bg-success text-success-foreground"
        >
          <div className="px-4 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] text-sm flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 min-w-0">
              <MessageSquareHeart className="w-4 h-4 shrink-0" />
              <span className="min-w-0">{t("Your Pro has ended. Mind telling us why you didn't renew?")}</span>
            </span>
            <span className="flex items-center gap-2 shrink-0">
              {/* Same shapes as the app's other banners, in green (blue = update, amber/red = Pro ending). */}
              <Link to="/plan#renewal-feedback" className="px-3 py-1 rounded-md border border-success-foreground/40 bg-success-foreground/15 hover:bg-success-foreground/25 transition-colors font-medium">{t("Tell us")}</Link>
              <button type="button" onClick={closeAsk} aria-label={t("Close")} title={t("Close")} className="w-8 h-8 rounded-full flex items-center justify-center bg-success-foreground/10 hover:bg-success-foreground/20 text-success-foreground transition-colors">
                <X className="w-4 h-4" />
              </button>
            </span>
          </div>
        </motion.div>
      )}
      {show && (
        <motion.div
          key="pro-expiry"
          role="status"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 34 }}
          className={cn("overflow-hidden sticky top-0 z-30", urgent ? "bg-destructive text-destructive-foreground" : "bg-warning text-warning-foreground")}
        >
          <div className="px-4 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] text-sm flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 min-w-0">
              <CalendarClock className="w-4 h-4 shrink-0" />
              <span className="min-w-0">
                {headline}
                <span className="opacity-80"> ({formatDate(v.expiresAt)}). {t("Renewing before it ends keeps your remaining days.")}</span>
              </span>
            </span>
            {/* Same shapes as the update banner (bordered action + plain round close), in this banner's own colours. */}
            <span className="flex items-center gap-2 shrink-0">
              <Link to="/plan" className={cn("px-3 py-1 rounded-md border transition-colors font-medium", urgent ? "border-destructive-foreground/40 bg-destructive-foreground/15 hover:bg-destructive-foreground/25" : "border-warning-foreground/40 bg-warning-foreground/15 hover:bg-warning-foreground/25")}>{t("Renew")}</Link>
              <button type="button" onClick={close} aria-label={t("Hide until tomorrow")} title={t("Hide until tomorrow")} className={cn("w-8 h-8 rounded-full flex items-center justify-center transition-colors", urgent ? "bg-destructive-foreground/10 hover:bg-destructive-foreground/20" : "bg-warning-foreground/10 hover:bg-warning-foreground/20")}>
                <X className="w-4 h-4" />
              </button>
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

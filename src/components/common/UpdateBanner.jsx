import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE, useReducedMotion } from "@/lib/motionVariants";
import { RefreshCw, X, Loader2 } from "lucide-react";
import { useServiceWorkerUpdate } from "@/hooks/usePWA";
import { APP_CONFIG } from "@/lib/appConfig";
import { useT } from "@/hooks/useT";
import AppLoadingScreen from "@/components/common/AppLoadingScreen";

export default function UpdateBanner() {
  const t = useT();
  const { updateAvailable, applyUpdate, installing } = useServiceWorkerUpdate();
  const [dismissed, setDismissed] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (updateAvailable) setDismissed(false);
  }, [updateAvailable]);

  // From the tap on "Update now" until the app restarts: the same branded splash as startup.
  if (installing) return <AppLoadingScreen label="Updating Kramasha…" />;

  const show = updateAvailable && !dismissed;

  // Slides open (and closed when dismissed) instead of popping in and pushing the page down in one jump.
  return (
    <AnimatePresence>
      {show && (
    <motion.div
      key="update-bar"
      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
      animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
      transition={{ duration: reduce ? 0.15 : 0.35, ease: EASE }}
      className="sticky top-0 z-30 overflow-hidden bg-primary"
    >
    <div className="bg-primary text-primary-foreground px-4 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] text-sm flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 min-w-0">
        <RefreshCw className="w-4 h-4 shrink-0" />
        <span>
          {t("A new version of Kramasha is available.")} <span className="opacity-80">{t("You are on")} v{APP_CONFIG.version}.</span>
        </span>
      </span>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={applyUpdate}
          disabled={installing}
          className="flex items-center gap-1.5 px-3 py-1 rounded-md border border-primary-foreground/40 bg-primary-foreground/15 hover:bg-primary-foreground/25 transition-colors font-medium disabled:opacity-70"
        >
          {installing ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t("Updating…")}</> : t("Update now")}
        </button>
        <button
          onClick={() => setDismissed(true)}
          aria-label={t("Dismiss")}
          className="w-8 h-8 rounded-full bg-primary-foreground/10 flex items-center justify-center text-primary-foreground hover:bg-primary-foreground/20 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}

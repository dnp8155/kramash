import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { WifiOff, Info } from "lucide-react";
import { useOnlineStatus } from "@/hooks/usePWA";
import { EASE, DURATION, useReducedMotion } from "@/lib/motionVariants";
import { useT } from "@/hooks/useT";
import OfflineHelpDialog from "@/components/common/OfflineHelpDialog";

// The inline banner (mounted by AppLayout, pushes the header down) registers itself here so the
// app-wide floating banner (login, onboarding, public pages, loading screens) steps aside and
// only one banner is ever shown.
let inlineMounts = 0;
const inlineListeners = new Set();
const notifyInline = () => inlineListeners.forEach((l) => l());
const subscribeInline = (l) => { inlineListeners.add(l); return () => inlineListeners.delete(l); };
const getInlineMounted = () => inlineMounts > 0;

// Mobile data off: signal bars with a slash, drawn like a lucide icon (lucide has no signal-off).
function SignalOff({ className }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M2 20h.01" /><path d="M7 20v-4" /><path d="M12 20v-8" /><path d="M17 20V8" /><path d="M22 4v16" /><path d="m2 2 20 20" />
    </svg>
  );
}

// Offline: the icon morphs between Wi-Fi off and mobile data off every few seconds (still for reduced motion).
function OfflineIcon({ reduceMotion }) {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    if (reduceMotion) { setMobile(false); return undefined; }
    const id = setInterval(() => setMobile((m) => !m), 2400);
    return () => clearInterval(id);
  }, [reduceMotion]);
  const Icon = mobile ? SignalOff : WifiOff;
  return (
    <span className="relative inline-flex w-4 h-4 shrink-0" aria-hidden="true">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={mobile ? "mobile" : "wifi"}
          className="absolute inset-0 inline-flex"
          initial={{ opacity: 0, scale: 0.6, rotate: -20, filter: "blur(2px)" }}
          animate={{ opacity: 1, scale: 1, rotate: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.6, rotate: 20, filter: "blur(2px)" }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <Icon className="w-4 h-4" />
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

// floating: fixed to the top of the viewport (for pages outside AppLayout).
export default function OfflineBanner({ floating = false }) {
  const t = useT();
  const online = useOnlineStatus();
  const reduceMotion = useReducedMotion();
  const [helpOpen, setHelpOpen] = useState(false);
  const inlineMounted = useSyncExternalStore(subscribeInline, getInlineMounted, () => false);

  useEffect(() => {
    if (floating) return undefined;
    inlineMounts += 1;
    notifyInline();
    return () => { inlineMounts -= 1; notifyInline(); };
  }, [floating]);

  const show = !online && !(floating && inlineMounted);

  // The last word and the (i) stay together on one line (works for every language's wording).
  const offlineText = t("You're offline. Some features may be unavailable.");
  const cut = Math.max(0, offlineText.lastIndexOf(" ") + 1); // no space (some languages): the (i) just follows the text
  const offlineHead = offlineText.slice(0, cut);
  const offlineTail = offlineText.slice(cut);

  return (
    <>
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={reduceMotion ? false : { height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
          transition={{ duration: DURATION, ease: EASE }}
          className={floating ? "overflow-hidden fixed inset-x-0 top-0 z-[90]" : "overflow-hidden shrink-0"}
          role="status"
        >
          <div className="bg-warning text-warning-foreground px-4 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] text-sm flex items-center justify-center gap-2 sticky top-0 z-30">
            <OfflineIcon reduceMotion={reduceMotion} />
            {/* The (i) sits inside the sentence, joined to its last word, so on a narrow screen it never drops onto a line of its own. */}
            <span className="min-w-0 text-center">
              {offlineHead}
              <span className={cut > 0 ? "whitespace-nowrap" : undefined}>{offlineTail}{"\u00a0"}
              <button type="button" onClick={() => setHelpOpen(true)} aria-label={t("What works offline")} title={t("What works offline")} className="inline-flex items-center justify-center w-6 h-6 -my-1 rounded-full align-middle hover:bg-black/10 active:bg-black/15">
                <Info className="w-4 h-4" aria-hidden="true" />
              </button>
              </span>
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
    {helpOpen && <OfflineHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />}
    </>
  );
}

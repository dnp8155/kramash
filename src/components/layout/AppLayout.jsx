import { motion } from "framer-motion";
import { useState, useEffect, useLayoutEffect, useRef, Suspense } from "react";
import { Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Sidebar from "@/components/layout/Sidebar";
import TopHeader from "@/components/layout/TopHeader";
import MobileNavigation from "@/components/layout/MobileNavigation";
import InstallPrompt from "@/components/common/InstallPrompt";
import PdfBrandingSync from "@/components/common/PdfBrandingSync";
import ErrorBoundary from "@/components/common/ErrorBoundary";
import AppLockGate from "@/components/security/AppLockGate";
import OfflineBanner from "@/components/common/OfflineBanner";
import SavedDataNotice from "@/components/common/SavedDataNotice";
import OfflineQueueNotice from "@/components/common/OfflineQueueNotice";
import SuspendedBanner from "@/components/common/SuspendedBanner";
import UpdateBanner from "@/components/common/UpdateBanner";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import WhatsNewDialog from "@/components/common/WhatsNewDialog";
import ProWelcomeDialog from "@/components/plan/ProWelcomeDialog";
import AppTour from "@/components/common/AppTour";
import OutsideWorkInvite from "@/components/outside/OutsideWorkInvite";
import PushPlanSync from "@/components/plan/PushPlanSync";
import ProExpiryBanner from "@/components/plan/ProExpiryBanner";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { useDotsHidden } from "@/hooks/useDisplayPreferences";
import { useThemeSync } from "@/hooks/useThemeSync";
import { useAppLock } from "@/hooks/useAppLock";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { syncNotifications } from "@/lib/notificationService";
import { refreshPushSubscription } from "@/lib/pushNotifications";
import { useKeepHeaderInView } from "@/hooks/useKeepHeaderInView";
import { rememberScroll, getSavedScroll, restoreScroll, guardTopOnArrival } from "@/lib/scrollRestore";
export default function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  useKeyboardShortcuts();
  const location = useLocation();
  const { workspaceId } = useWorkspace();
  const queryClient = useQueryClient();
  const navigationType = useNavigationType();
  const mainRef = useRef(null);
  const shellRef = useRef(null);
  useKeepHeaderInView(shellRef);
  const lastGenRef = useRef(null);
  const prevKeyRef = useRef(location.key);
  // The error boundary below is rebuilt per page; a save moving an editor to its own new address (keepScroll) keeps it.
  const boundaryKey = useRef(location.pathname);
  if (!location.state?.keepScroll) boundaryKey.current = location.pathname;
  const { isLocked, unlock } = useAppLock();
  // While locked, in-app toasts (a new booking, a payment…) stay hidden so nothing shows over the lock screen.
  useEffect(() => {
    const root = document.documentElement;
    if (isLocked) root.setAttribute("data-app-locked", "");
    else root.removeAttribute("data-app-locked");
    return () => root.removeAttribute("data-app-locked");
  }, [isLocked]);

  // App lock / passkey first: the update bar and pop-ups wait until the app is unlocked. A normal update is then
  // the user's choice ("Update now"); only a critical update installs by itself (usePWA.js, at a safe moment).

  useRealtimeSync();
  useDotsHidden();
  useThemeSync();

  // Save the outgoing page's scroll position. Done during render because the DOM still holds the old page here;
  // by the time effects run, the new page has replaced it and the browser has clamped the offset.
  if (prevKeyRef.current !== location.key) {
    rememberScroll(prevKeyRef.current, mainRef.current?.scrollTop ?? 0);
    prevKeyRef.current = location.key;
  }

  // The <main> pane is the scroll container (not the window), so ScrollToTop can't reset it —
  // without this a new page opens at the previous page's scroll offset.
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main || location.hash) return;
    // Back / forward: return to where this page was left. New navigation: start at the top.
    if (navigationType === "POP") return restoreScroll(main, getSavedScroll(location.key) ?? 0);
    // An editor moving to its own saved address (new quotation/invoice saved, revised…) stays where it was.
    if (location.state?.keepScroll) return;
    main.scrollTo({ top: 0, left: 0, behavior: "instant" });
    // Navigations that carry state (e.g. "open the feedback form") scroll on purpose, so only guard plain ones.
    if (!location.state) return guardTopOnArrival(main);
  }, [location.pathname, location.hash, navigationType]);

  // Tapping a push notification while the app is open: the service worker asks us to go to that page.
  const navigate = useNavigate();
  // ...and when the app was closed: the service worker left the wanted page in the cache. Used once, and only if
  // the tap was just now (so an old leftover can never move you).
  useEffect(() => {
    if (typeof caches === "undefined") return;
    (async () => {
      try {
        const nav = await caches.open("kramasha-nav-intent");
        const hit = await nav.match("/__nav_intent");
        if (!hit) return;
        await nav.delete("/__nav_intent");
        const { path, t } = await hit.json();
        if (typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && Date.now() - t < 30000 && path !== window.location.pathname) navigate(path);
      } catch { /* optional */ }
    })();
  }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    const onMessage = (e) => {
      if (e.data?.type !== "NOTIFICATION_NAVIGATE") return;
      const url = String(e.data.url || "");
      if (!url.startsWith("/") || url.startsWith("//")) return; // same-site paths only
      e.ports?.[0]?.postMessage("ok");
      navigate(url);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [navigate]);

  useEffect(() => {
    if (!workspaceId || lastGenRef.current === workspaceId) return;
    lastGenRef.current = workspaceId;
    // One scan on app open: tidies old reminders and makes any newly due ones (the bell reuses it for a minute).
    // The push subscription is also re-checked, so a phone that renewed it (or a changed server key) keeps getting pushes.
    const timer = setTimeout(() => {
      syncNotifications(workspaceId).finally(() => queryClient.invalidateQueries({ queryKey: ["notifications", workspaceId] }));
      refreshPushSubscription();
    }, 4000);
    return () => clearTimeout(timer);
  }, [workspaceId]);

  // overflow-clip (hidden is the fallback) so nothing can scroll the shell itself, e.g. a scrollIntoView deep inside.
  return (
    <div ref={shellRef} className="flex h-[100dvh] overflow-hidden overflow-clip bg-background">
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-in-out overflow-hidden ${
          sidebarCollapsed ? "w-16" : "w-64"
        }`}
      >
        <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed((v) => !v)} />
      </aside>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {!isLocked && <UpdateBanner />}
        <OfflineBanner />
        <SuspendedBanner />
        <ProExpiryBanner />
        <PdfBrandingSync />
        <TopHeader />
        {!isLocked && <SavedDataNotice />}
        {!isLocked && <OfflineQueueNotice />}
        {/* layoutScroll: framer-motion measures its sliding highlights (tabs) correctly while this pane scrolls. */}
        <motion.main layoutScroll ref={mainRef} className="flex-1 overflow-y-auto [overflow-anchor:none] scrollbar-thin [scrollbar-gutter:stable] pb-24 lg:pb-0">
          <ErrorBoundary key={boundaryKey.current}>
            <AppLockGate isLocked={isLocked} unlock={unlock}>
              <Suspense
                fallback={
                  <div className="p-6 space-y-4">
                    <div className="h-8 bg-muted skeleton-shimmer rounded-lg w-48" />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="h-20 bg-muted skeleton-shimmer rounded-[15px]" />
                      <div className="h-20 bg-muted skeleton-shimmer rounded-[15px]" />
                      <div className="h-20 bg-muted skeleton-shimmer rounded-[15px]" />
                      <div className="h-20 bg-muted skeleton-shimmer rounded-[15px]" />
                    </div>
                    <div className="h-64 bg-muted skeleton-shimmer rounded-[15px]" />
                  </div>
                }
              >
                <Outlet />
              </Suspense>
            </AppLockGate>
          </ErrorBoundary>
        </motion.main>
      </div>

      {/* Detail and editor pages use their own bottom bar (ActionDock) in place of this menu. The new quotation and
          new invoice editors have that bar too, so they hide the menu as well; other /new pages keep it. */}
      {!isLocked && !/^\/((events|quotation|invoices|clients|team)\/(?!new$)[^/]+(\/(edit|job-sheet))?|(quotation|invoices)\/new)$/.test(location.pathname) && <MobileNavigation />}
      {/* Pop-ups wait until the app is unlocked, so the lock screen always comes first. */}
      {!isLocked && (
        <>
          <InstallPrompt />
          <WhatsNewDialog />
          <ProWelcomeDialog />
          <OutsideWorkInvite />
          <AppTour />
          {/* The "turn on notifications" ask too: never on top of the lock screen. */}
          <PushPlanSync />
        </>
      )}
    </div>
  );
}
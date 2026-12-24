import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useAuth } from "@/lib/AuthContext";
import { useT } from "@/hooks/useT";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { tourEligible, readTourState, startWelcomeTour, showPageTip, scheduleTour, stopTour } from "@/lib/appTour";

// Starts the guided tour for new owners: the welcome tour on the Dashboard, one tip on each key page the first
// time. Leaving the page closes whatever tip is showing. Renders nothing.
export default function AppTour() {
  const { pathname } = useLocation();
  const { role, workspace } = useWorkspace();
  const { user } = useAuth();
  const t = useT();
  const term = useBusinessTerminology();
  const userId = user?.id;
  // Decided once per user per session: a re-render mid-tour (language, sidebar) must never switch it off.
  const who = `${userId}|${role}|${workspace?.id}`;
  const eligibleRef = useRef({ who: null, value: false });
  if (eligibleRef.current.who !== who || !eligibleRef.current.value) {
    eligibleRef.current = { who, value: tourEligible({ role, workspace, userId }) };
  }
  const eligible = eligibleRef.current.value;
  // Latest wording and terms, read when a tour starts.
  const tRef = useRef(t);
  const termRef = useRef(term);
  tRef.current = t;
  termRef.current = term;

  useEffect(() => {
    if (!eligible) return undefined;
    // A moment for the page to settle (and its first animation to finish) before pointing at things.
    let cancelWait = null;
    const timer = window.setTimeout(() => {
      cancelWait = scheduleTour(() => {
        // Dashboard: the welcome tour first; its own two-step walkthrough on a later visit.
        if ((pathname === "/dashboard" || pathname === "/events") && !readTourState(userId).welcome) startWelcomeTour({ userId, t: tRef.current, term: termRef.current });
        else showPageTip({ path: pathname, userId, t: tRef.current, term: termRef.current });
      });
    }, 1200);
    return () => { window.clearTimeout(timer); cancelWait?.(); stopTour(); };
  }, [pathname, eligible, userId]);

  return null;
}

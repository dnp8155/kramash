import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/AuthContext";

const UNLOCK_KEY = "kramasha_app_unlocked";
const ACTIVITY_KEY = "kramasha_last_activity";

function getUserField(user, field, defaultValue) {
  if (user && user[field] !== undefined && user[field] !== null) return user[field];
  if (user?.data && user.data[field] !== undefined && user.data[field] !== null) return user.data[field];
  return defaultValue;
}

// Shared app-lock state — single source of truth so the lock screen and the
// rest of the layout (e.g. the mobile nav bar) never disagree about whether
// the app is currently locked.
// Whether the app should be locked right now (also used for the very first render, so nothing, such as a
// "What's New" pop-up, can show for a moment before the lock screen).
function shouldBeLocked(user, appLockEnabled, relockAfter) {
  if (!user || !appLockEnabled) return false;
  try {
    if (sessionStorage.getItem(UNLOCK_KEY) !== "true") return true;
    if (relockAfter > 0) {
      const lastActivity = Number(sessionStorage.getItem(ACTIVITY_KEY) || Date.now());
      return Date.now() - lastActivity > relockAfter * 60 * 1000;
    }
  } catch { /* storage unavailable: treat as unlocked, as before */ }
  return false;
}

export function useAppLock() {
  const { user } = useAuth();
  const appLockEnabled = getUserField(user, "app_lock_enabled", false);
  const relockAfter = Number(getUserField(user, "app_lock_relock_after", 0));
  const [locked, setLocked] = useState(() => shouldBeLocked(user, appLockEnabled, relockAfter));
  const relockTimerRef = useRef(null);

  useEffect(() => {
    setLocked(shouldBeLocked(user, appLockEnabled, relockAfter));
  }, [user, appLockEnabled, relockAfter]);

  useEffect(() => {
    if (locked || !appLockEnabled || relockAfter <= 0) {
      if (relockTimerRef.current) { clearTimeout(relockTimerRef.current); relockTimerRef.current = null; }
      return;
    }
    const resetTimer = () => {
      sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()));
      if (relockTimerRef.current) clearTimeout(relockTimerRef.current);
      relockTimerRef.current = setTimeout(() => {
        sessionStorage.removeItem(UNLOCK_KEY);
        setLocked(true);
      }, relockAfter * 60 * 1000);
    };
    resetTimer();
    const events = ["mousedown", "keydown", "touchstart"];
    events.forEach((e) => window.addEventListener(e, resetTimer));
    return () => {
      events.forEach((e) => window.removeEventListener(e, resetTimer));
      if (relockTimerRef.current) clearTimeout(relockTimerRef.current);
    };
  }, [locked, appLockEnabled, relockAfter]);

  // Phones and installed apps freeze timers while the app is in the background, so the countdown above can't be
  // trusted there. When the app comes back to the front, compare the time since the last touch instead.
  useEffect(() => {
    if (!appLockEnabled || relockAfter <= 0) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (sessionStorage.getItem(UNLOCK_KEY) !== "true") return;
      const lastActivity = Number(sessionStorage.getItem(ACTIVITY_KEY) || Date.now());
      if (Date.now() - lastActivity > relockAfter * 60 * 1000) {
        sessionStorage.removeItem(UNLOCK_KEY);
        setLocked(true);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [appLockEnabled, relockAfter]);

  const unlock = () => {
    sessionStorage.setItem(UNLOCK_KEY, "true");
    sessionStorage.setItem(ACTIVITY_KEY, String(Date.now()));
    setLocked(false);
  };

  return { isLocked: !!(locked && user && appLockEnabled), unlock };
}

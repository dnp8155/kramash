// Web push subscription management.
// The actual sending (VAPID signing + payload encryption) has to stay
// server-side since it needs the VAPID private key — see the real Supabase
// Edge Functions this calls: getPushConfig, registerPushSubscription, and
// dispatchPushNotification (supabase/functions/*). This file is the missing
// client half that turns those into a working feature.
import { base44 } from "@/api/base44Client";

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    typeof Notification !== "undefined"
  );
}

function urlBase64ToUint8Array(base64String) {
  const cleanStr = base64String.trim().replace(/['"]/g, '');
  const padding = "=".repeat((4 - (cleanStr.length % 4)) % 4);
  const base64 = (cleanStr + padding).replace(/\-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Remembers that push was switched on on THIS device, so the app may quietly renew its subscription later
// (a phone can renew or drop it on its own). Switching it off on this device removes the mark.
// The mark holds the account's user id, so push renewed on its own never switches on for a DIFFERENT account that
// signs in on the same browser later. An older bare "1" mark (before the id was stored) still counts once and is
// upgraded to the id the next time push is renewed.
const DEVICE_ON_KEY = "kramasha_push_on_device";
// Accounts that switched push on on THIS device (their user ids). Signing out stops pushes here at once, but the
// account stays listed, so signing back in brings push back by itself (no need to switch it on again). Switching
// push off in Preferences removes the account. Another account signing in never gets this device's pushes unless
// it switched push on here itself. One device delivers one account at a time: the one signed in.
const WANTED_KEY = "kramasha_push_wanted";
const readWanted = () => {
  try { const v = JSON.parse(localStorage.getItem(WANTED_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
};
const setWanted = (userId, on) => {
  if (!userId) return;
  try {
    const list = readWanted().filter((id) => id !== userId);
    if (on) list.push(userId);
    localStorage.setItem(WANTED_KEY, JSON.stringify(list.slice(-20)));
  } catch { /* storage off */ }
};
const currentUserId = async () => {
  try {
    const { supabase } = await import("@/lib/supabaseClient");
    return (await supabase.auth.getSession())?.data?.session?.user?.id || "";
  } catch { return ""; }
};
const markDevice = async (on, { keepWanted = false } = {}) => {
  try {
    const uid = await currentUserId();
    if (!on) {
      // A device switched on before the "wanted" list existed: keep this account's choice when it signs out.
      if (keepWanted) {
        const old = localStorage.getItem(DEVICE_ON_KEY);
        if (old && (old === uid || old === "1")) setWanted(uid, true);
      }
      localStorage.removeItem(DEVICE_ON_KEY);
      if (!keepWanted) setWanted(uid, false);
      return;
    }
    localStorage.setItem(DEVICE_ON_KEY, uid || "1");
    setWanted(uid, true);
  } catch { /* storage off */ }
};
const deviceMarkedOn = (userId) => {
  try {
    const wanted = readWanted();
    if (userId && wanted.includes(userId)) return true;
    const v = localStorage.getItem(DEVICE_ON_KEY);
    // An old bare "1" mark only counts while no account is on the list (it can't say whose it was).
    return !!v && (v === userId || (v === "1" && wanted.length === 0));
  } catch { return false; }
};

const sameKey = (buf, bytes) => {
  if (!buf || !bytes) return true; // can't tell: leave the subscription as it is
  const a = new Uint8Array(buf);
  return a.length === bytes.length && a.every((v, i) => v === bytes[i]);
};

// This device's current push subscription, or null if not subscribed.
export async function getPushSubscription() {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

// Request notification permission, subscribe this device, and register the
// subscription with the server so dispatchPushNotification can reach it.
export async function enablePushNotifications() {
  if (!isPushSupported()) {
    throw new Error("Push notifications aren't supported on this device/browser.");
  }

  // Already allowed: no need to ask again (and no prompt when the app renews a subscription on its own).
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notifications are blocked for this site. Click the lock icon next to the address bar (or open your device settings), allow Notifications, then try again."
        : "Notification permission was not granted."
    );
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  const { vapidPublicKey } = await base44.functions.invoke("getPushConfig", {});
  if (!vapidPublicKey) throw new Error("Push notifications aren't configured on the server yet.");
  const serverKey = urlBase64ToUint8Array(vapidPublicKey);

  // A subscription made with an older server key can never receive pushes again: replace it.
  if (subscription && !sameKey(subscription.options?.applicationServerKey, serverKey)) {
    try { await subscription.unsubscribe(); } catch { /* replaced below anyway */ }
    subscription = null;
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serverKey });
  }

  await base44.functions.invoke("registerPushSubscription", { subscription: subscription.toJSON() });
  await markDevice(true);
  return subscription;
}

// Called once when the app opens. If push is on for this device, makes sure the server has its CURRENT subscription:
// phones renew subscriptions on their own, the server drops ones that stopped working, and a changed server key makes
// old ones useless. Any of those used to stop pushes silently while Preferences still said "Enabled on this device".
// Never asks for permission and never subscribes a device where push wasn't switched on.
export async function refreshPushSubscription() {
  try {
    if (!isPushSupported() || Notification.permission !== "granted") return;
    const uid = await currentUserId();
    if (!uid) return;
    const existing = await getPushSubscription();
    let legacy = false;
    try { legacy = !!existing && !localStorage.getItem(DEVICE_ON_KEY) && readWanted().length === 0; } catch { /* storage off */ }
    // Only an account that switched push on here gets this device's pushes. (A device subscribed before the app kept
    // this list counts once for whoever is signed in, as before.) Otherwise an account that never asked for push
    // would take this device away from the one that did.
    if (!deviceMarkedOn(uid) && !legacy) {
      // Still subscribed for someone else (e.g. signing out was cut short): this account must not receive those
      // pushes, so drop the browser's subscription. The server removes the dead link on its next send.
      if (existing) { try { await existing.unsubscribe(); } catch { /* already gone */ } }
      return;
    }
    await enablePushNotifications();
    try { window.dispatchEvent(new Event("kramasha:push-changed")); } catch { /* no window */ }
  } catch { /* best effort: Preferences can still switch it on by hand */ }
}

// Unsubscribe this device and remove its subscription row server-side.
export async function disablePushNotifications({ keepWanted = false } = {}) {
  await markDevice(false, { keepWanted });
  const subscription = await getPushSubscription();
  if (!subscription) return;
  const endpoint = subscription.endpoint;
  try { await subscription.unsubscribe(); } catch { /* already gone locally */ }
  try {
    const rows = await base44.entities.PushSubscription.filter({ endpoint });
    await Promise.all((rows || []).map((row) => base44.entities.PushSubscription.delete(row.id)));
  } catch { /* best-effort — dispatchPushNotification also prunes dead endpoints */ }
}

// On sign-out: this device must stop getting the account's pushes (client names, amounts…), and its app icon
// number is cleared. Signing in again and switching push on subscribes it afresh.
export async function forgetPushOnThisDevice() {
  try { (navigator.clearAppBadge?.() ?? navigator.setAppBadge?.(0))?.catch?.(() => {}); } catch { /* unsupported */ }
  try {
    // Signing out: no pushes here while signed out, but this account stays on the "wanted" list so signing back in
    // brings its push back by itself.
    await Promise.race([disablePushNotifications({ keepWanted: true }), new Promise((r) => setTimeout(r, 3000))]);
  } catch { /* never block signing out */ }
}

// Signed out from ANOTHER device ("Log out of all other devices", a password change…): pushes stop here at once,
// because the push link is dropped on this device (the server prunes the dead link on its next send). Unlike
// pressing Log out, the "push on" mark stays, so when this device signs in again the app opens with
// refreshPushSubscription() and subscribes afresh: notifications come back without switching them on again.
export async function pausePushOnThisDevice() {
  try { (navigator.clearAppBadge?.() ?? navigator.setAppBadge?.(0))?.catch?.(() => {}); } catch { /* unsupported */ }
  try {
    const subscription = await getPushSubscription();
    if (subscription) await Promise.race([subscription.unsubscribe(), new Promise((r) => setTimeout(r, 3000))]);
  } catch { /* never block the sign-in page */ }
}

// Send a real push to the current user's own subscribed devices, so they can
// verify delivery end-to-end from the settings screen.
export async function sendTestPushNotification(userId) {
  return base44.functions.invoke("dispatchPushNotification", {
    userId,
    title: "Kramasha Setup Complete",
    content: "Awesome! You will now receive important updates right here.",
    tag: "kramasha-test",
  });
}

// "Log out of all other devices": remove every push link of this account except this device's, so a phone that
// was signed out from here stops getting the account's pushes at once (its sign-in itself ends within the hour).
export async function forgetPushOnOtherDevices(userId) {
  if (!userId) return;
  const { supabase } = await import("@/lib/supabaseClient");
  const mine = (await getPushSubscription())?.endpoint;
  let query = supabase.from("push_subscriptions").delete().eq("user_id", userId);
  if (mine) query = query.neq("endpoint", mine);
  const { error } = await query;
  if (error) throw error;
}

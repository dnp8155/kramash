import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import GlobalErrorBoundary from '@/components/common/GlobalErrorBoundary'
import '@/index.css'
import '@/lib/apiConcurrency' // side-effect: patches base44 entities with concurrency limiting
import { applySavedTheme } from '@/lib/theme'
import { applyTextSize } from '@/lib/accessibilityPrefs'
import { initScrollbarAutoHide } from '@/lib/scrollbarAutoHide'
import { initInstallCapture } from '@/hooks/usePWA'
import { initOpenOwnLinksInBrowser } from '@/lib/openInBrowser'
import { initWhatsAppLinks } from '@/lib/openWhatsApp'
import { startEarlyData } from '@/lib/earlyData'
import { captureReferralFromUrl } from '@/lib/referral'

// The stylesheet loads without blocking the first paint (scripts/prerender.mjs), with the inline-styled loading screen
// covering the page meanwhile. Draw the app only once it has arrived, so nothing ever shows unstyled. (Gives up
// waiting after 5 s, before the 6 s splash fallback in index.html, and doesn't wait at all where the page loads it the usual way, like in development.)
function whenStylesReady() {
  const link = document.querySelector('link[data-app-css]');
  if (!link || link.sheet) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { link.media = 'all'; resolve(); };
    link.addEventListener('load', done, { once: true });
    link.addEventListener('error', done, { once: true });
    setTimeout(done, 5000);
  });
}

// The embedded inquiry form (shown inside a business's own website) gets a bare page: no splash, sign-in check,
// service worker or install prompt.
const isEmbed = typeof window !== "undefined" && window.location.pathname.startsWith("/embed/");

if (isEmbed) {
  document.getElementById('app-splash')?.remove();
  document.documentElement.style.background = "transparent";
  document.body.style.background = "transparent";
  Promise.all([import('@/EmbedApp'), whenStylesReady()]).then(([{ default: EmbedApp }]) => {
    ReactDOM.createRoot(document.getElementById('root')).render(<GlobalErrorBoundary><EmbedApp /></GlobalErrorBoundary>);
  });
} else {
// Public links / portals: start loading the page's data now, while its code is still downloading.
startEarlyData();

// Apply saved theme before React renders to prevent flash.
if (typeof window !== "undefined") {
  applyTextSize();
  applySavedTheme();
  // Android browsers/WebViews often skip the backdrop blur, which leaves "glass" panels see-through.
  // This lets the CSS use a solid fill there (iOS keeps the frosted look).
  if (/Android/i.test(navigator.userAgent)) document.documentElement.classList.add("is-android");
  // iPhone only (iPadOS reports itself as a Mac, so it's deliberately not matched here).
  if (/iPhone|iPod/.test(navigator.userAgent)) document.documentElement.classList.add("is-ios");
  initScrollbarAutoHide();
  captureReferralFromUrl(); // an invite link (?ref=CODE) is remembered for sign-up
  initInstallCapture(); // catch the browser's one-time install offer as early as possible
  initOpenOwnLinksInBrowser(); // in the installed app, our own "new tab" links open in the phone's browser
  initWhatsAppLinks(); // in the installed app, WhatsApp links open WhatsApp directly (no leftover browser sheet)

  // Disable the browser right-click context menu app-wide.
  window.addEventListener("contextmenu", (e) => e.preventDefault());
}

// Register service worker for PWA. We temporarily enable it in dev so Push Notifications can be tested.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

whenStylesReady().then(() => {
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<GlobalErrorBoundary><App /></GlobalErrorBoundary>);

// Remove the branded pre-mount splash right after React's first paint.
// The splash lives outside #root (see index.html) so it survives React's
// render instead of being wiped out mid-animation, and AppLoadingScreen is a
// pixel match for it — so by the time we remove it here, the identical-
// looking screen is already painted underneath and the swap is invisible.
// Double rAF waits for that paint to actually land before removing it.
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const splash = document.getElementById('app-splash');
    if (splash && splash.parentNode) {
      // Fade out (see #app-splash.leaving in index.html) instead of cutting away, then remove.
      splash.classList.add('leaving');
      window.setTimeout(() => { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 450);
    }
  });
});
});
}

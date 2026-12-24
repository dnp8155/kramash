// Guided tour for new business owners (driver.js), in two parts:
// - A short welcome tour on the Dashboard the first time: where bookings, clients, money and team live, how to add
//   things, search and ask the assistant. It skips anything not on screen (phones show a different nav).
// - One small tip the first time a key page opens (Events, Clients, Team, Financial, Quotation, Invoices, Leads).
// Only for owners of a workspace made in the last 14 days, so people already using Kramasha aren't interrupted.
// Preferences → Accessibility → "Show me around" replays everything. Seen state is kept per user on this device.
// The driver.js code and styles load only when a tour actually starts, so the app itself doesn't get heavier.

const KEY = "kramasha_tour_v1";
const NEW_FOR_MS = 14 * 24 * 60 * 60 * 1000;

let running = null; // the active driver, so two tours never overlap
let generation = 0; // bumped by stopTour(): a tour still loading when the page changes never starts
const REPLAY_FOR_MS = 14 * 24 * 60 * 60 * 1000;

const storeKey = (userId) => `${KEY}:${userId || "anon"}`;
export function readTourState(userId) {
  try { return JSON.parse(localStorage.getItem(storeKey(userId)) || "{}") || {}; } catch { return {}; }
}
function writeTourState(userId, patch) {
  try {
    const cur = readTourState(userId);
    localStorage.setItem(storeKey(userId), JSON.stringify({ ...cur, ...patch, pages: { ...(cur.pages || {}), ...(patch.pages || {}) } }));
  } catch { /* storage unavailable */ }
}
// "Show me around": forget what was seen, so the Dashboard starts the welcome tour again and each page shows its
// tip again. Works for 14 days from the tap, also for workspaces older than that.
export function resetTour(userId) {
  try { localStorage.setItem(storeKey(userId), JSON.stringify({ replayAt: Date.now() })); } catch { /* storage unavailable */ }
}

// Who gets the tour: the workspace owner, while the workspace is new (or when they asked to see it again).
export function tourEligible({ role, workspace, userId }) {
  if (role !== "owner" || !userId) return false;
  const replayAt = readTourState(userId).replayAt || 0;
  if (Date.now() - replayAt < REPLAY_FOR_MS) return true;
  const created = new Date(workspace?.created_date || workspace?.created_at || 0).getTime();
  return !!created && Date.now() - created < NEW_FOR_MS;
}

// The visible element for a data-tour name (the same name can be on the desktop sidebar and the phone nav).
function visible(name) {
  for (const el of document.querySelectorAll(`[data-tour="${name}"]`)) {
    const target = getComputedStyle(el).display === "contents" ? el.firstElementChild : el;
    if (!target) continue;
    const r = target.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(target).visibility !== "hidden") return target;
  }
  return null;
}
const firstVisible = (names) => names.map(visible).find(Boolean) || null;
const somethingOpen = () => !!document.querySelector('[role="dialog"], [role="alertdialog"]');

async function loadDriver() {
  const [{ driver }] = await Promise.all([import("driver.js"), import("driver.js/dist/driver.css")]);
  return driver;
}
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Loads driver.js, then starts the tour only if nothing changed meanwhile (page left, another tour started).
// Returns true when it is showing. A failed load (offline, chunk not cached) just means no tour this time.
async function launch(build) {
  if (running) return false;
  const gen = ++generation;
  running = "starting";
  let d = null;
  try {
    const driver = await loadDriver();
    if (gen !== generation) return false;
    const config = build();
    if (!config) { running = null; return false; }
    d = driver({
      ...BASE,
      animate: !reducedMotion(),
      smoothScroll: !reducedMotion(),
      ...config,
      // Re-measure once things settle after each step (the page scrolling to it, cards finishing their animation),
      // so the highlight sits exactly on the element.
      onHighlighted: () => { window.setTimeout(() => { if (running === d) { try { d.refresh(); } catch { /* closed */ } } }, 350); },
      onDestroyed: () => { if (running === d) running = null; },
    });
    running = d;
    d.drive();
    return true;
  } catch {
    try { d?.destroy(); } catch { /* never started */ }
    if (gen === generation) running = null;
    return false;
  }
}

const BASE = {
  popoverClass: "kramasha-tour",
  stagePadding: 6,
  stageRadius: 14,
  overlayOpacity: 0.45,
  allowClose: true,
  showProgress: true,
};

// Runs when nothing else is open (a welcome or update sheet first), checking for up to ~20 seconds.
// Returns a cancel function: leaving the page stops the waiting, so a tip never shows on another page.
function whenClear(fn) {
  let timer = 0;
  let tries = 10;
  const tick = () => {
    if (!somethingOpen()) { fn(); return; }
    if (tries-- > 0) timer = window.setTimeout(tick, 2000);
  };
  tick();
  return () => window.clearTimeout(timer);
}

export async function startWelcomeTour({ userId, t = (s) => s, term = {} }) {
  const st = readTourState(userId);
  const replaying = Date.now() - (st.replayAt || 0) < REPLAY_FOR_MS;
  if (st.welcome && !replaying) return;
  if (st.welcome && replaying && st.welcomeReplayed === st.replayAt) return; // already replayed for this tap
  const items = (term.workItemPlural || "Events").toLowerCase();
  const raw = [
    { title: t("Welcome to Kramasha"), description: t("A one-minute look around. You can skip it, and replay it anytime from Preferences → Accessibility.") },
    { targets: ["nav-events"], title: term.workItemPlural || t("Events"), description: t("All your {items} live here: dates, client, team, payments and status.").replace("{items}", items) },
    // The round + button (phones and tablets). Desktop has no single add button, so this step is skipped there.
    { targets: ["quick-add"], title: t("Add anything"), description: t("Add a booking, client, member or payment from here. On each page it adds what that page is about.") },
    { targets: ["nav-clients"], title: t("Clients"), description: t("Your clients with their bookings, quotations and portal access.") },
    { targets: ["nav-team"], title: t("Team"), description: t("Your team, who's free on which day, and what each person is owed.") },
    { targets: ["nav-financial"], title: t("Money"), description: t("Payments in and out, dues and reports, in one place.") },
    { targets: ["nav-quotation", "nav-more"], title: t("Quotations & more"), description: t("Quotations, invoices, leads and tools like the rate estimator are here.") },
    { targets: ["search"], title: t("Search"), description: t("Find any booking, client, quotation or person in a second.") },
    { targets: ["assistant"], title: t("Ask the assistant"), description: t("Ask how to do something, or about your own bookings and money.") },
    { title: t("Works offline too"), description: t("No internet? You still see your saved data, and can add a lead, a note or an expense. Tap the info icon in the banner for the list.") },
    { title: t("You're all set"), description: t("Each page shows a quick look the first time you open it. Have a great season!") },
  ];
  const shown = await launch(() => ({
    // Which steps to show is decided from what is on screen now (phones and desktops show different things), but
    // each step finds its element again when it opens: React may have redrawn it, and an old copy would put the
    // highlight in the wrong place.
    steps: raw
      .map((s) => {
        if (!s.targets) return { popover: { title: s.title, description: s.description } };
        return firstVisible(s.targets) ? { element: () => firstVisible(s.targets), popover: { title: s.title, description: s.description } } : null;
      })
      .filter(Boolean),
    nextBtnText: t("Next"),
    prevBtnText: t("Back"),
    doneBtnText: t("Done"),
    progressText: "{{current}} / {{total}}",
  }));
  // Seen once it has started, so a reload never restarts it.
  if (shown) writeTourState(userId, { welcome: 1, welcomeReplayed: st.replayAt || 0 });
}

// A short walkthrough per page, the first time it opens (after the welcome tour, never on top of it): only the
// main things, at most two steps, each pointing at the real button or box it talks about. On phones the add
// button is the round + at the bottom (it adds what that page is about), so "page-add" falls back to it.
// Steps whose element isn't on screen are skipped; a page with none left shows nothing.
const ADD = ["page-add", "quick-add"];
const PAGE_TOURS = {
  "/dashboard": [
    { targets: ["dash-stats"], title: "Your numbers", text: "Upcoming {items}, revenue and dues for this year, at a glance." },
    { targets: ["dash-upcoming"], title: "What's next", text: "Your next {items} show here. Tap one to open it." },
  ],
  "/events": [
    { targets: ADD, title: "Add new {item}", text: "Start here: date, client, team and payments, all in one place." },
    { targets: ["page-search"], title: "Find any {item}", text: "Search by client, venue or name." },
  ],
  "/clients": [
    { targets: ADD, title: "Add a client", text: "Add them once, then pick them for any {item} or quotation." },
    { targets: ["clients-portal"], title: "Client portal", text: "Give a client their own link to see their bookings and payments." },
  ],
  "/team": [
    { targets: ADD, title: "Add a team member", text: "Add name, phone and roles, then assign them to {items}." },
    { targets: ["team-tabs"], title: "Who's free", text: "Switch to Availability Calendar to see who's free on any date." },
  ],
  "/financial": [
    { targets: ADD, title: "Add a payment", text: "Record money received or paid, for any {item}, client or member. Expenses can even be saved offline." },
    { targets: ["fin-tabs"], title: "Your money, by view", text: "Payment activity, reports and financial years, one tab each." },
  ],
  "/quotation": [
    { targets: ADD, title: "Create a quotation", text: "Pick a client, add services and prices, then share it." },
    { targets: ["page-search"], title: "Find a quotation", text: "Search by client or number." },
  ],
  "/invoices": [
    { targets: ADD, title: "Create an invoice", text: "From an approved quotation, or from scratch." },
    { targets: ["page-search"], title: "Track invoices", text: "Search by client or number, and see what's still due." },
  ],
  "/leads": [
    { targets: ADD, title: "Add a lead", text: "Note every enquiry so none slips through. Works offline too." },
    { targets: ["lead-spam"], title: "Flag spam", text: "Tap the small shield to move junk enquiries out of your list. Pick Spam in the status filter to bring them back." },
  ],
  "/storage": [
    { targets: ["storage-drive"], title: "Add your drives", text: "First add the drives you keep your work on." },
    { targets: ADD, title: "Add storage", text: "Then note which drive and folder each {item} is saved in." },
  ],
  "/sign-pdf": [
    { targets: ["sign-upload"], title: "Sign a PDF", text: "Upload a PDF, draw or type your signature, and place it. It never leaves your device, and it works offline." },
  ],
};

export async function showPageTip({ path, userId, t = (s) => s, term = {} }) {
  const steps = PAGE_TOURS[path];
  if (!steps) return;
  const st = readTourState(userId);
  if (!st.welcome || st.pages?.[path]) return;
  const fill = (s) => t(s)
    .replace("{items}", (term.workItemPlural || "Events").toLowerCase())
    .replace("{item}", (term.workItemSingular || "event").toLowerCase());
  const shown = await launch(() => {
    // Same as the welcome tour: decide which steps are on screen now, find each element again when it opens.
    const live = steps
      .filter((s) => firstVisible(s.targets))
      .map((s) => ({ element: () => firstVisible(s.targets), popover: { title: fill(s.title), description: fill(s.text) } }));
    if (!live.length) return null;
    // The Dashboard's cards appear only after loading: wait for all of them (next visit) rather than show half.
    if (path === "/dashboard" && live.length < steps.length) return null;
    return {
      showProgress: live.length > 1,
      progressText: "{{current}} / {{total}}",
      nextBtnText: t("Next"),
      prevBtnText: t("Back"),
      doneBtnText: t("Got it"),
      steps: live,
    };
  });
  if (shown) writeTourState(userId, { pages: { [path]: 1 } });
}

export function scheduleTour(fn) { return whenClear(fn); }
export function stopTour() {
  generation += 1; // a tour still loading is dropped
  const d = running;
  running = null;
  if (d && d !== "starting") { try { d.destroy(); } catch { /* already gone */ } }
}

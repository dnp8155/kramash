// Runs after `vite build` (see "build" in package.json). Writes the real text of the public website pages into
// their HTML files, so search engines and AI assistants that read a page without running JavaScript (ChatGPT,
// Perplexity, Claude, Gemini, Bing…) see the whole page, not an empty shell.
//
//   /                -> dist/index.html        (served for "/"; the untouched app shell is kept as dist/app.html,
//                                              which vercel.json and the service worker use for every app page)
//   /about, /faq, …  -> dist/share-<page>.html (the copies vite.config.js already writes for link previews)
//
// Visitors see no difference: the loading screen still covers the page until the app starts, and the app then
// draws the same page. Also writes dist/llms.txt, a plain-text summary for AI assistants.
//
// It never fails the build: if a page can't be rendered, that page simply stays as it was.
import fs from "node:fs";
import path from "node:path";
import { createServer } from "vite";

const root = process.cwd();
const dist = path.join(root, "dist");
const SITE = "https://www.kramasha.com";

const PAGES = [
  { route: "/", file: "index.html" },
  { route: "/about", file: "share-about.html" },
  { route: "/faq", file: "share-faq.html" },
  { route: "/contact", file: "share-contact.html" },
  { route: "/pricing", file: "share-pricing.html" },
  { route: "/privacy", file: "share-privacy.html" },
  { route: "/terms", file: "share-terms.html" },
  { route: "/refund-policy", file: "share-refund.html" },
];

const log = (...a) => console.log("[prerender]", ...a);

// A few app modules read the browser (address, saved settings) as soon as they load. This is a bare stand-in for
// those reads only; the pages themselves are rendered to text and never "run" here.
function browserStandIn() {
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } }; };
  const url = new URL(SITE + "/");
  const noop = () => {};
  const g = globalThis;
  g.__KRAMASHA_PRERENDER__ = true; // e.g. closed FAQ answers are still written into the HTML (Collapse.jsx)
  g.window = g;
  g.self = g;
  g.location = { href: url.href, origin: url.origin, protocol: url.protocol, host: url.host, hostname: url.hostname, pathname: "/", search: "", hash: "", assign: noop, replace: noop, reload: noop };
  g.localStorage = mem();
  g.sessionStorage = mem();
  if (!g.navigator || !g.navigator.userAgent) {
    try { Object.defineProperty(g, "navigator", { value: { userAgent: "Mozilla/5.0 (prerender)", language: "en-IN", languages: ["en-IN"], onLine: true }, configurable: true }); } catch { /* keep */ }
  }
  g.matchMedia = () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop });
  g.addEventListener = noop;
  g.removeEventListener = noop;
  g.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  g.cancelAnimationFrame = (id) => clearTimeout(id);
  g.history = { state: null, pushState: noop, replaceState: noop, back: noop };
  // Elements: anything asked of them answers harmlessly.
  const el = () => new Proxy(function () {}, {
    get: (_t, k) => (k === "classList" ? { add: noop, remove: noop, toggle: noop, contains: () => false }
      : k === "style" ? {} : k === "dataset" ? {} : k === "children" || k === "childNodes" ? [] : k === Symbol.toPrimitive ? () => "" : el()),
    apply: () => undefined,
    set: () => true,
  });
  g.document = {
    readyState: "complete", visibilityState: "visible", hidden: false, cookie: "", title: "", referrer: "",
    documentElement: el(), head: el(), body: el(),
    addEventListener: noop, removeEventListener: noop,
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], getElementsByTagName: () => [],
    createElement: () => el(), createTextNode: () => el(),
  };
  for (const name of ["Element", "HTMLElement", "SVGElement", "Node", "Event", "CustomEvent", "IntersectionObserver", "ResizeObserver", "MutationObserver"]) {
    if (!g[name]) g[name] = class { constructor() {} observe() {} unobserve() {} disconnect() {} };
  }
  // React's note that layout effects don't run on the server is expected here (they run in the browser).
  const err = console.error.bind(console);
  console.error = (...a) => { if (typeof a[0] === "string" && a[0].includes("useLayoutEffect does nothing on the server")) return; err(...a); };
  g.screen = { width: 1280, height: 800 };
  g.innerWidth = 1280; g.innerHeight = 800;
}

// Plans and prices, read the same way the page does (public read), so the HTML has real prices.
async function fetchPlans(SUPABASE_URL, SUPABASE_ANON_KEY) {
  const get = async (table) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`${table}: HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };
  return Promise.all([get("plans"), get("plan_pricings")]);
}

async function main() {
  if (!fs.existsSync(path.join(dist, "index.html"))) { log("no dist/index.html, skipped"); return; }

  browserStandIn();
  const vite = await createServer({ root, logLevel: "error", server: { middlewareMode: true, hmr: false }, appType: "custom", optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { render, jsonLdFor } = await vite.ssrLoadModule("/src/prerender/entry.jsx");
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = await vite.ssrLoadModule("/src/lib/supabaseConfig.js");
    const { buildPlanData } = await vite.ssrLoadModule("/src/components/landing/Pricing.jsx");

    let planData = [];
    try {
      const [plans, pricings] = await fetchPlans(SUPABASE_URL, SUPABASE_ANON_KEY);
      planData = buildPlanData(plans, pricings);
      log(`plans: ${planData.length}`);
    } catch (e) {
      log(`plans not loaded (${e.message}); pricing shows without prices in the pre-rendered HTML`);
    }

    for (const page of PAGES) {
      const file = path.join(dist, page.file);
      if (!fs.existsSync(file)) { log(`${page.file} missing, skipped`); continue; }
      try {
        const body = render(page.route, { planData });
        const ld = jsonLdFor(page.route);
        let html = fs.readFileSync(file, "utf8");
        // The home page's FAQ block belongs to the home page only: other pages drop it (and /faq, /pricing add their own).
        if (page.route !== "/") html = html.replace(/\s*<!-- Structured Data: FAQPage[^>]*-->\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, "");
        // Function replacers: page text can contain "$&" or "$1", which a replacement string would expand.
        const ldTag = ld ? `    <script type="application/ld+json" id="page-jsonld">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n  </head>` : "";
        if (ld) html = html.replace("</head>", () => ldTag);
        html = html.replace(
          /<div id="root">[\s\S]*?<\/div>\s*(?=<!-- Branded splash)/,
          () => `<div id="root">${body}</div>\n    `
        );
        if (!html.includes(body.slice(0, 40))) throw new Error("couldn't find the root element");
        fs.writeFileSync(file, html);
        log(`${page.route} -> ${page.file} (${Math.round(body.length / 1024)} KB)`);
      } catch (e) {
        log(`${page.route} not pre-rendered: ${e.message}`);
      }
    }

    // llms.txt: a short plain-text guide to Kramasha for AI assistants (https://llmstxt.org).
    try {
      const { buildLlmsTxt } = await vite.ssrLoadModule("/src/prerender/llmsTxt.js");
      fs.writeFileSync(path.join(dist, "llms.txt"), buildLlmsTxt({ site: SITE, planData }));
      log("llms.txt written");
    } catch (e) {
      log(`llms.txt not written: ${e.message}`);
    }
  } finally {
    await vite.close();
  }
}

// Exit when done: app modules start timers (session checks etc.) that would keep Node running forever.
main().catch((e) => { log(`skipped: ${e.message}`); }).finally(() => process.exit(0));

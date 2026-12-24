import { describe, it, expect } from "vitest";
import fs from "node:fs";

// vercel.json sends only the app's own routes to the app; any other address gets dist/404.html with a real 404.
// So every route in App.jsx must be reachable through a rewrite, or it would show "Page not found" when opened
// directly (a link in an email, a refresh). Add a new route's first part to the last rewrite in vercel.json.
const vercel = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
const rewrites = vercel.rewrites;
const appRoutes = [...fs.readFileSync("src/App.jsx", "utf8").matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]);

// Enough of Vercel's matching for these rules: ":name" is one part, ":name(a|b)" one of a list, ":name*" the rest.
const toRegex = (source) => new RegExp("^" + source.replace(/\/:\w+(\(([^)]+)\))?(\*)?/g, (_, _g, list, star) =>
  star ? "(?:/.*)?" : list ? `/(?:${list})` : "/[^/]+") + "/?$");
const sample = (route) => route.replace(/:\w+/g, "abc123");
const served = (url) => url === "/" || rewrites.some((r) => toRegex(r.source).test(url));

describe("vercel.json routes", () => {
  it("serves every route in App.jsx", () => {
    const missing = appRoutes.filter((r) => r !== "*").map(sample).filter((u) => !served(u));
    expect(missing).toEqual([]);
  });

  it("does not send unknown addresses to the app (they get the 404 page)", () => {
    for (const u of ["/nope", "/wp-admin", "/events-old", "/random/path", "/assets/missing.js"]) expect(served(u)).toBe(false);
  });

  it("still serves links shared in emails and messages", () => {
    for (const u of ["/q/tok", "/invoice/tok", "/p/studio/inquiry", "/events/1/job-sheet", "/reset-password", "/admin/workspaces/1", "/dashboard?tab=x".split("?")[0]]) expect(served(u)).toBe(true);
  });
});

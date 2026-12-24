// Every /help?guide=<id> link in the app (offline info dialog, FAQ, old Preferences links) must open a real accordion
// in Help & Support → Help Center, and nothing may point at the removed Preferences "Guide" group.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (p) => fs.readFileSync(path.resolve(__dirname, "..", p), "utf8");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));

describe("help guide links", () => {
  const ids = [...read("src/components/help/FeatureGuide.jsx").matchAll(/^\s+id: "([^"]+)"/gm)].map((m) => m[1]);
  const files = walk(path.resolve(__dirname, "..", "src")).filter((f) => /\.(jsx?|ts)$/.test(f) && !f.includes("i18n-dict"));

  it("has the two accordions", () => {
    expect(ids).toContain("event-status");
    expect(ids).toContain("offline-mode");
  });

  it("every ?guide= link points at an accordion that exists", () => {
    for (const f of files) {
      for (const m of fs.readFileSync(f, "utf8").matchAll(/\/help\?guide=([a-z-]+)/g)) {
        expect(ids, `${f} links to unknown guide "${m[1]}"`).toContain(m[1]);
      }
    }
  });

  it("nothing links to the removed Preferences Guide group", () => {
    for (const f of files.filter((x) => !x.endsWith("Preferences.jsx"))) {
      expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/Preferences → Guide|group=guide/);
    }
  });
});

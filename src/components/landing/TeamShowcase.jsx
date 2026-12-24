import React, { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import TeamPreview from "@/components/landing/previews/TeamPreview";
import Reveal from "@/components/landing/Reveal";
import LandingSection, { SectionIntro, TONE } from "@/components/landing/LandingSection";
import { WeekPreview, POINTS as OTHERS_POINTS } from "@/components/landing/WorkFromOthersShowcase";

// Your team and Work from others used to be two sections; now one, with a tab for each.
const TEAM_POINTS = [
  "Team members and roles",
  "Bride side / Groom side",
  "Common assignments",
  "Per-day assignment dates",
  "Availability calendar",
  "Payment status tracking",
];

const STATUSES = [
  { label: "Available", color: "#3FC85E" },
  { label: "Upcoming", color: "#C8A95E" },
  { label: "In progress", color: "#E8A93F" },
  { label: "Completed", color: "#888" },
];

const BROWN_ON_DARK = "#C49A6C"; // the app's "from others" brown, lightened to read on the dark section

const TABS = [
  { id: "team", label: "Your team" },
  { id: "others", label: "Work from others" },
];

// Switching tabs: both panels sit in the same spot and cross-fade (the leaving one fades and blurs out as the new
// one fades in), so the page below never jumps. The gold pill slides to the chosen tab. Plain CSS, no extra
// library on the landing page; reduced motion makes it instant.
const PANEL_SHOWN = { opacity: 1, transform: "translateY(0)", filter: "blur(0)", visibility: "visible", transition: "opacity .35s ease, transform .35s ease, filter .35s ease, visibility 0s" };
const PANEL_HIDDEN = { opacity: 0, transform: "translateY(8px)", filter: "blur(3px)", visibility: "hidden", pointerEvents: "none", transition: "opacity .25s ease, transform .25s ease, filter .25s ease, visibility 0s linear .25s" };

function Panel({ others, t }) {
  return (
    <>
      <div className="order-1">
        <h3 className={`font-heading text-2xl sm:text-3xl font-semibold tracking-tight ${t.heading} mb-4 leading-tight`}>
          {others ? "Freelance for other studios? See those jobs in your own calendar" : "Know who's free, who's booked and what's happening next"}
        </h3>
        <p className={`${t.text} text-base leading-relaxed mb-6`}>
          {others
            ? "When a business books you on Kramasha, the job shows in your app: on your calendar, as your next jobs on your Events page, and with every payment and its receipt. No more double-booking yourself."
            : "A visual availability calendar shows every team member's schedule, so double-bookings are caught before they happen."}
        </p>
        <div className="grid sm:grid-cols-2 gap-3 mb-6">
          {(others ? OTHERS_POINTS : TEAM_POINTS).map((p) => (
            <div key={p} className={`flex items-center gap-2 text-sm ${t.strong}`}>
              <Check className="w-4 h-4 shrink-0" style={{ color: others ? BROWN_ON_DARK : "#C8A95E" }} strokeWidth={2.5} />
              {p}
            </div>
          ))}
        </div>
        {!others && (
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <span key={s.label} className={`inline-flex items-center gap-1.5 text-xs font-medium border rounded-full px-3 py-1.5 ${t.chip}`}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="order-2">
        <div className="relative">
          <div className="absolute -inset-4 rounded-3xl blur-3xl bg-[#C8A95E]/5" />
          <div className="relative">{others ? <WeekPreview /> : <TeamPreview />}</div>
        </div>
      </div>
    </>
  );
}

export default function TeamShowcase() {
  // Opened from a #work-from-others link: start on that tab (no slide on load).
  const [tab, setTab] = useState(() => (typeof window !== "undefined" && window.location.hash === "#work-from-others" ? "others" : "team"));
  const tabRefs = useRef({});
  const [pill, setPill] = useState(null);
  // A link to #work-from-others opens that tab.
  useEffect(() => {
    const fromHash = () => { if (window.location.hash === "#work-from-others") setTab("others"); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);
  // Where the gold pill sits: under the chosen tab (measured, so it fits any text size and screen width).
  useEffect(() => {
    const place = () => {
      const el = tabRefs.current[tab];
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
    };
    // The observer's first report measures it (after the browser's own layout, so no forced layout); without one, now.
    // Re-measure whenever the tab bar changes size (fonts swapping in, screen width, text size).
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    const bar = tabRefs.current[tab]?.parentElement;
    // (The observer also sees fonts swapping in and the screen resizing, as the tabs change size then.)
    if (ro && bar) {
      ro.observe(bar);
      Object.values(tabRefs.current).forEach((el) => el && ro.observe(el));
      return () => ro.disconnect();
    }
    place();
    window.addEventListener("resize", place);
    document.fonts?.ready?.then(place).catch(() => {});
    return () => { ro?.disconnect(); window.removeEventListener("resize", place); };
  }, [tab]);
  // Arrow keys move between the two tabs, as in any tab list.
  const onTabKey = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = TABS.findIndex((x) => x.id === tab);
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length].id;
    setTab(next);
    tabRefs.current[next]?.focus();
  };
  const t = TONE.dark;
  return (
    <LandingSection id="team" tone="dark">
      <span id="work-from-others" className="absolute -top-4" aria-hidden="true" />
      <SectionIntro
        tone="dark"
        label="Team"
        title="Your team, and the work others book you for"
        intro="See who's free and who's booked before you assign anyone. And if you freelance for other studios, their jobs show up in your own calendar."
        className="mb-8"
      />

      <div role="tablist" aria-label="Team" onKeyDown={onTabKey} className="relative inline-flex max-w-full rounded-full border border-[#2A2A2A] bg-[#141414] p-1 mb-10">
        {pill && (
          <span
            aria-hidden="true"
            className="absolute top-1 bottom-1 left-0 rounded-full bg-[#C8A95E] transition-[transform,width] duration-300 ease-out motion-reduce:transition-none"
            style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
          />
        )}
        {TABS.map((x) => (
          <button
            key={x.id}
            ref={(el) => { tabRefs.current[x.id] = el; }}
            id={`team-tab-${x.id}`}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            aria-controls={`team-panel-${x.id}`}
            tabIndex={tab === x.id ? 0 : -1}
            onClick={() => setTab(x.id)}
            className={`relative z-[1] px-3 min-[360px]:px-4 sm:px-5 h-9 rounded-full text-[13px] min-[360px]:text-sm font-semibold whitespace-nowrap transition-colors duration-300 ${
              tab === x.id ? `text-[#1A1A1A] ${pill ? "" : "bg-[#C8A95E]"}` : "text-[#888] hover:text-white"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      <Reveal>
        <div className="grid">
          {TABS.map((x) => {
            const shown = tab === x.id;
            return (
              <div
                key={x.id}
                id={`team-panel-${x.id}`}
                role="tabpanel"
                aria-labelledby={`team-tab-${x.id}`}
                aria-hidden={!shown}
                {...(shown ? {} : { inert: "" })}
                className="[grid-area:1/1] grid lg:grid-cols-2 gap-12 lg:gap-16 items-center motion-reduce:!transition-none"
                style={shown ? PANEL_SHOWN : PANEL_HIDDEN}
              >
                <Panel others={x.id === "others"} t={t} />
              </div>
            );
          })}
        </div>
      </Reveal>
    </LandingSection>
  );
}

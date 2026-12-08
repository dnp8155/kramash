import { useState, useMemo, useEffect, useRef, Fragment } from "react";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { parseISODate, toISODate, todayISO, workspaceNow } from "@/lib/dates";
import { splitAvailability } from "@/lib/teamService";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, MousePointerClick, Ban, CalendarDays, Crown, Unlock, PartyPopper, MapPin } from "lucide-react";
import CalendarEventDetailPanel from "@/components/team/CalendarEventDetailPanel";
import HolidayMenu from "@/components/team/HolidayMenu";
import { useHolidays } from "@/hooks/useHolidays";
import { cn } from "@/lib/utils";
import { useT } from "@/hooks/useT";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { useToday } from "@/hooks/useToday";
import { useOutsideWork, outsideCalendarItems, OUTSIDE_CHIP } from "@/lib/outsideWork";

// Holiday / festival label inside a month or week cell (phones get a dot instead — see the cells).
function HolidayChip({ hol }) {
  if (!hol?.length) return null;
  return (
    <span title={hol.map((h) => h.name).join(", ")} className="hidden sm:flex items-center gap-0.5 w-full text-[9px] font-medium px-1 py-0.5 rounded leading-tight bg-[#8e44ad]/15 text-[#8e44ad]">
      <PartyPopper className="w-2 h-2 shrink-0" />
      <span className="truncate">{hol[0].name}</span>
      {hol.length > 1 && <span className="shrink-0">+{hol.length - 1}</span>}
    </span>
  );
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// A small calendar glyph that shows today’s actual date number.
function TodayIcon({ className = "w-[22px] h-[22px]" }) {
  const day = workspaceNow().getDate();
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="3.5" width="19" height="18.5" rx="4" />
      <path d="M2.5 8.5h19M8 1.5v3.5M16 1.5v3.5" />
      <text x="12" y="19" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="currentColor" stroke="none" style={{ fontFamily: "inherit" }}>{day}</text>
    </svg>
  );
}

const CAL_STATE_KEY = "kramasha_avail_cal_state";

export default function AvailabilityCalendar({
  members = [], assignments = [], eventsById = {}, blockDates = [],
  serviceAssignments = [], dayAssignments = [], services = [],
  onEventClick, onBlockDate, onUnblockDate
}) {
  const dayKey = useToday(); // recalculates the lists below at the workspace's midnight
  const t = useT();
  // The business's own word for a job (Event / Project / Appointment…), so the calendar reads right for every business.
  const term = useBusinessTerminology();
  const workOne = term.workItemSingular || "Event";
  const workMany = term.workItemPlural || "Events";
  const countWork = (n) => `${n} ${(n === 1 ? workOne : workMany).toLowerCase()}`;
  const holidays = useHolidays();
  const holidaysByDate = holidays.byDate;
  const allEvents = useMemo(() => Object.values(eventsById || {}).filter((e) => e && e.status !== "cancelled"), [eventsById]);
  // Work from others: jobs other businesses booked YOU for. Drawn in cocoa brown (dots on phones, dashed chips on
  // larger screens) on top of the team's own availability, which they never change.
  const { data: outsideWork } = useOutsideWork();
  const outsideByDate = useMemo(() => {
    const map = {};
    for (const ev of outsideCalendarItems(outsideWork)) {
      for (const d of [...new Set((ev.event_dates || []).map((x) => String(x).slice(0, 10)))]) (map[d] ||= []).push(ev);
    }
    return map;
  }, [outsideWork]);
  const hasAnyOutside = Object.keys(outsideByDate).length > 0;

  // Where you were (month, view, picked day) is kept for this visit, so opening a booking from here and coming
  // back returns to the same spot instead of starting over.
  // Saved per workspace, so switching workspace doesn't carry another one's month and day across.
  const wsId = useWorkspace()?.workspace?.id || "";
  const saved = useMemo(() => { try { const s = JSON.parse(sessionStorage.getItem(CAL_STATE_KEY) || "null"); return s && s.ws === wsId ? s : null; } catch { return null; } }, [wsId]);
  const [view, setView] = useState(() => {
    if (saved?.view && Number.isInteger(saved.view.y) && Number.isInteger(saved.view.m)) return saved.view;
    const now = workspaceNow();
    let target = now;
    for (const ev of allEvents) {
      const dates = Array.isArray(ev.event_dates) && ev.event_dates.length > 0
        ? ev.event_dates
        : (ev.start_date ? [ev.start_date] : []);
      for (const d of dates) {
        const dt = parseISODate(d);
        if (dt && dt >= now && (target === now || dt < target)) target = dt;
      }
    }
    return { y: target.getFullYear(), m: target.getMonth() };
  });
  const [selected, setSelected] = useState(() => saved?.selected || null);
  const [viewMode, setViewMode] = useState(() => (["month", "week", "day", "year"].includes(saved?.viewMode) ? saved.viewMode : "month"));
  const [weekRef, setWeekRef] = useState(() => saved?.weekRef || todayISO());
  const [dayRef, setDayRef] = useState(() => saved?.dayRef || todayISO());
  useEffect(() => {
    try { sessionStorage.setItem(CAL_STATE_KEY, JSON.stringify({ ws: wsId, view, selected, viewMode, weekRef, dayRef })); } catch { /* storage off */ }
  }, [wsId, view, selected, viewMode, weekRef, dayRef]);

  useEffect(() => {
    if (viewMode === "day") setSelected(dayRef);
  }, [viewMode, dayRef]);

  const grid = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(view.y, view.m, d, 12);
      cells.push(toISODate(date));
    }
    return cells;
  }, [view]);

  const weekGrid = useMemo(() => {
    const ref = parseISODate(weekRef) || new Date();
    const start = new Date(ref);
    start.setDate(ref.getDate() - ref.getDay());
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cells.push(toISODate(d));
    }
    return cells;
  }, [weekRef]);

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of allEvents) {
      const dates = Array.isArray(ev.event_dates) && ev.event_dates.length > 0
        ? ev.event_dates
        : null;
      if (dates) {
        for (const d of [...new Set([...dates, ev.start_date].filter(Boolean).map((x) => String(x).slice(0, 10)))]) {
          if (!map[d]) map[d] = [];
          if (!map[d].some((e) => e.id === ev.id)) map[d].push(ev);
        }
      } else if (ev.start_date) {
        const start = ev.start_date;
        const end = ev.end_date || start;
        let cur = parseISODate(start);
        const endD = parseISODate(end);
        if (!cur || !endD) continue;
        while (cur <= endD) {
          const iso = toISODate(cur);
          if (!map[iso]) map[iso] = [];
          if (!map[iso].some((e) => e.id === ev.id)) map[iso].push(ev);
          cur.setDate(cur.getDate() + 1);
        }
      }
    }
    return map;
  }, [allEvents]);

  const blockedByDate = useMemo(() => {
    const map = {};
    for (const b of blockDates) {
      if (b.status === "cancelled") continue;
      const m = members.find((mm) => mm.id === b.team_member_id);
      if (!m || m.status === "inactive") continue;
      let cur = parseISODate(b.start_date);
      const endD = parseISODate(b.end_date || b.start_date);
      if (!cur || !endD) continue;
      while (cur <= endD) {
        const iso = toISODate(cur);
        if (!map[iso]) map[iso] = [];
        if (!map[iso].some((x) => x.member.id === m.id)) {
          map[iso].push({ member: m, block: b });
        }
        cur.setDate(cur.getDate() + 1);
      }
    }
    return map;
  }, [members, blockDates]);

  const selectedInfo = useMemo(() => {
    if (!selected) return { available: [], blocked: [] };
    return splitAvailability(members, selected, assignments, eventsById, blockDates);
  }, [members, selected, assignments, eventsById, blockDates]);

  const selectedEvents = selected ? [...(eventsByDate[selected] || []), ...(outsideByDate[selected] || [])] : [];
  const selectedBlocked = selected ? (blockedByDate[selected] || []) : [];

  const allActiveBlocks = useMemo(() => {
    return (blockDates || [])
      .filter((b) => b.status !== "cancelled")
      .map((b) => {
        const m = members.find((mm) => mm.id === b.team_member_id);
        return m && m.status !== "inactive" ? { member: m, block: b } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (a.block.start_date || "").localeCompare(b.block.start_date || ""));
  }, [blockDates, members]);

  const upcomingEvents = useMemo(() => {
    const today = todayISO();
    const rows = [];
    for (const ev of allEvents) {
      const dates = Array.isArray(ev.event_dates) && ev.event_dates.length > 0
        ? ev.event_dates
        : (ev.start_date ? [ev.start_date] : []);
      for (const d of dates) {
        if (d >= today) rows.push({ event: ev, date: d });
      }
    }
    rows.sort((a, b) => a.date.localeCompare(b.date) || (a.event.title || "").localeCompare(b.event.title || ""));
    return rows.slice(0, 8);
  }, [dayKey, allEvents]);

  const prevMonth = () => setView((v) => {
    const m = v.m - 1;
    return m < 0 ? { y: v.y - 1, m: 11 } : { y: v.y, m };
  });
  const nextMonth = () => setView((v) => {
    const m = v.m + 1;
    return m > 11 ? { y: v.y + 1, m: 0 } : { y: v.y, m };
  });
  // Jump to today: go to its month / week / day (from any month or year) and open its details.
  const detailsRef = useRef(null);
  const goToday = (e) => {
    const card = e?.currentTarget?.closest(".rounded-\\[15px\\]") || null;
    const now = workspaceNow();
    const iso = toISODate(now);
    setView({ y: now.getFullYear(), m: now.getMonth() });
    setWeekRef(iso);
    setDayRef(iso);
    setSelected(iso);
    // On a phone the details sit below the calendar: glide down just far enough that their heading and first lines
    // peek up from the bottom (above the bottom bar), keeping the calendar in view. scrollIntoView("nearest") put the
    // top of a long details list at the top of the screen, which pushed the whole calendar out of sight.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => {
        const details = detailsRef.current;
        const pane = details?.closest("main");
        if (!details || !pane) return;
        const paneTop = pane.getBoundingClientRect().top;
        const detailsTop = details.getBoundingClientRect().top - paneTop + pane.scrollTop;
        const PEEK = 230; // the details heading + a few rows, plus room for the floating bottom bar
        let target = detailsTop - pane.clientHeight + PEEK;
        // Never scroll past the top of the calendar card itself.
        if (card) target = Math.min(target, card.getBoundingClientRect().top - paneTop + pane.scrollTop - 8);
        if (target > pane.scrollTop + 4) pane.scrollTo({ top: target, behavior: "smooth" });
      });
    }
  };

  // Swipe sideways on the calendar to move on a phone: left = next, right = previous (month / year / week / day).
  const touchStart = useRef(null);
  // The year grid scrolls sideways on a phone; a swipe that starts inside it scrolls the grid and never changes the year.
  const yearScrollRef = useRef(null);
  const inSideScroller = (target) => {
    const el = yearScrollRef.current;
    return !!el && el.scrollWidth > el.clientWidth + 1 && el.contains(target);
  };
  const onTouchStart = (e) => {
    if (inSideScroller(e.target)) { touchStart.current = null; return; }
    const t0 = e.touches[0];
    touchStart.current = { x: t0.clientX, y: t0.clientY };
  };
  const onTouchEnd = (e) => {
    const st = touchStart.current;
    touchStart.current = null;
    if (!st) return;
    const t1 = e.changedTouches[0];
    const dx = t1.clientX - st.x;
    const dy = t1.clientY - st.y;
    // Only a clear sideways swipe counts, so scrolling the page up/down never changes the month.
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    stepBy(dx < 0);
  };
  const stepBy = (next) => {
    if (viewMode === "month") (next ? nextMonth : prevMonth)();
    else if (viewMode === "year") (next ? nextYear : prevYear)();
    else if (viewMode === "week") (next ? nextWeek : prevWeek)();
    else (next ? nextDay : prevDay)();
  };
  // Desktop: drag with the mouse, or swipe two fingers sideways on a trackpad.
  const mouseStart = useRef(null);
  const onMouseDown = (e) => {
    if (e.button !== 0 || inSideScroller(e.target)) return;
    mouseStart.current = { x: e.clientX, y: e.clientY };
  };
  const onMouseUp = (e) => {
    const st = mouseStart.current;
    mouseStart.current = null;
    if (!st) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    stepBy(dx < 0);
  };
  const wheelAcc = useRef({ x: 0, lock: 0 });
  const onWheel = (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scrolling is left alone
    if (inSideScroller(e.target)) return; // sideways scrolling of the year grid is left alone
    const w = wheelAcc.current;
    if (Date.now() < w.lock) return;
    w.x += e.deltaX;
    if (Math.abs(w.x) < 80) return;
    stepBy(w.x > 0);
    w.x = 0;
    w.lock = Date.now() + 450; // one step per swipe, not a burst
  };

  const prevYear = () => setView((v) => ({ y: v.y - 1, m: v.m }));
  const nextYear = () => setView((v) => ({ y: v.y + 1, m: v.m }));

  const prevWeek = () => {
    const d = parseISODate(weekRef) || new Date();
    d.setDate(d.getDate() - 7);
    setWeekRef(toISODate(d));
  };
  const nextWeek = () => {
    const d = parseISODate(weekRef) || new Date();
    d.setDate(d.getDate() + 7);
    setWeekRef(toISODate(d));
  };
  const prevDay = () => {
    const d = parseISODate(dayRef) || new Date();
    d.setDate(d.getDate() - 1);
    setDayRef(toISODate(d));
  };
  const nextDay = () => {
    const d = parseISODate(dayRef) || new Date();
    d.setDate(d.getDate() + 1);
    setDayRef(toISODate(d));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onMouseDown={onMouseDown} onMouseUp={onMouseUp} onMouseLeave={() => { mouseStart.current = null; }} onWheel={onWheel} className="select-none bg-card border border-border rounded-[15px] p-5 shadow-card">
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
            <SegmentedTabs items={["year", "month", "week", "day"].map((m) => ({ value: m, label: <span className="capitalize">{t(m.charAt(0).toUpperCase() + m.slice(1))}</span> }))} value={viewMode} onChange={setViewMode} layoutId="availability-view-indicator" size="sm" />
            <button onClick={goToday} aria-label={t("Today")} title={t("Today")} className="sm:hidden no-press w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-muted transition-colors"><TodayIcon /></button>
          </div>
          <div className="flex items-center gap-1 sm:gap-3 max-sm:w-full max-sm:justify-center">
            <button onClick={goToday} aria-label={t("Today")} className="max-sm:hidden no-press h-8 px-3 shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition-colors"><TodayIcon />{t("Today")}</button>
            {viewMode === "month" && (
              <>
                <button onClick={prevYear} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Previous year")}><ChevronsLeft className="w-4 h-4" /></button>
                <button onClick={prevMonth} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Previous month")}><ChevronLeft className="w-4 h-4" /></button>
                <h3 className="text-base font-bold text-foreground px-1 w-[140px] shrink-0 text-center whitespace-nowrap">{t(MONTHS[view.m])} {view.y}</h3>
                <button onClick={nextMonth} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Next month")}><ChevronRight className="w-4 h-4" /></button>
                <button onClick={nextYear} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Next year")}><ChevronsRight className="w-4 h-4" /></button>
              </>
            )}
            {viewMode === "year" && (
              <>
                <button onClick={prevYear} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Previous year")}><ChevronsLeft className="w-4 h-4" /></button>
                <h3 className="text-base font-bold text-foreground px-1 w-[80px] shrink-0 text-center whitespace-nowrap">{view.y}</h3>
                <button onClick={nextYear} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Next year")}><ChevronsRight className="w-4 h-4" /></button>
              </>
            )}
            {viewMode === "week" && (
              <>
                <button onClick={prevWeek} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Previous week")}><ChevronLeft className="w-4 h-4" /></button>
                <h3 className="text-base font-bold text-foreground px-1 w-[180px] shrink-0 text-center whitespace-nowrap">
                  {(() => {
                    const d0 = parseISODate(weekGrid[0]);
                    const d1 = parseISODate(weekGrid[6]);
                    return `${d0.getDate()} ${t(MONTHS[d0.getMonth()].slice(0, 3))} – ${d1.getDate()} ${t(MONTHS[d1.getMonth()].slice(0, 3))} ${d1.getFullYear()}`;
                  })()}
                </h3>
                <button onClick={nextWeek} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Next week")}><ChevronRight className="w-4 h-4" /></button>
              </>
            )}
            {viewMode === "day" && (
              <>
                <button onClick={prevDay} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Previous day")}><ChevronLeft className="w-4 h-4" /></button>
                <h3 className="text-base font-bold text-foreground px-1 w-[170px] shrink-0 text-center whitespace-nowrap">
                  {(() => {
                    const d = parseISODate(dayRef);
                    return `${t(WEEKDAYS_SHORT[d.getDay()])}, ${d.getDate()} ${t(MONTHS[d.getMonth()].slice(0, 3))} ${d.getFullYear()}`;
                  })()}
                </h3>
                <button onClick={nextDay} className="no-press w-8 h-8 inline-flex items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors" aria-label={t("Next day")}><ChevronRight className="w-4 h-4" /></button>
              </>
            )}
          </div>
        </div>

        {viewMode !== "day" && viewMode !== "year" && (
          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-muted-foreground uppercase mb-2">
            {WEEKDAYS.map((w, i) => <div key={w}>{t(WEEKDAYS_SHORT[i])}</div>)}
          </div>
        )}

        {viewMode === "month" && (
          <div key={`${view.y}-${view.m}`} className="grid grid-cols-7 gap-1.5 motion-safe:animate-fade-in">
            {grid.map((iso, i) => {
              if (!iso) return <div key={i} />;
              const day = Number(iso.slice(8));
              const isToday = iso === todayISO();
              const isSelected = iso === selected;
              const dayEvents = eventsByDate[iso] || [];
              const blocked = blockedByDate[iso] || [];
              const hasMultiple = dayEvents.length > 1;
              const hasBooked = dayEvents.length > 0;
              const hasBlocked = blocked.length > 0;
              const hol = holidaysByDate[iso];
              return (
                <button
                  key={i}
                  onClick={() => setSelected(iso)}
                  className={cn(
                    "relative h-14 sm:h-24 rounded-lg text-xs border-2 transition-all flex flex-col items-stretch justify-start gap-0.5 p-1 overflow-hidden",
                    isSelected ? "border-primary bg-primary/5 shadow-sm"
                      : hasMultiple ? "border-[#f39c12] bg-[#f39c12]/5 hover:border-[#f39c12]"
                      : hasBooked ? "border-[#e74c3c] bg-[#e74c3c]/5 hover:border-[#e74c3c]"
                      : hasBlocked ? "border-[#6b7280] bg-[#6b7280]/5 hover:border-[#6b7280]"
                      : "border-[#27ae60] bg-[#27ae60]/5 hover:border-[#27ae60]",
                    isToday && !isSelected && "ring-2 ring-primary/30"
                  )}
                >
                  <span className={cn(
                    "font-semibold text-sm sm:text-[11px] leading-none self-center",
                    hasMultiple ? "text-[#d97706]" : hasBooked ? "text-[#e74c3c]" : hasBlocked ? "text-[#6b7280]" : "text-[#27ae60]"
                  )}>{day}</span>
                  {hol && <span aria-hidden="true" className="sm:hidden absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#8e44ad]" />}
                  <HolidayChip hol={hol} />
                  {(hasBooked || hasBlocked || outsideByDate[iso]) && (
                    // Phones: the cell is too narrow for names, so show one dot per event (the names are in the details below once a day is tapped).
                    // Brown dots = Work from others (jobs other businesses booked you for).
                    <span className="sm:hidden flex items-center justify-center gap-0.5 mt-1" aria-hidden="true">
                      {dayEvents.slice(0, 3).map((ev) => <span key={ev.id} className={cn("status-dot w-1.5 h-1.5 rounded-full", hasMultiple ? "bg-[#d97706]" : "bg-[#e74c3c]")} />)}
                      {dayEvents.length > 3 && <span className="text-[9px] font-semibold leading-none text-[#d97706]">+{dayEvents.length - 3}</span>}
                      {(outsideByDate[iso] || []).slice(0, 2).map((ev) => <span key={ev.id} className="w-1.5 h-1.5 rounded-full bg-outside" />)}
                      {!hasBooked && hasBlocked && <Ban className="w-3 h-3 text-[#6b7280]" />}
                    </span>
                  )}
                  {hasBooked && (
                    <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden mt-0.5">
                      {dayEvents.slice(0, hol ? 1 : 2).map((ev) => (
                        <span key={ev.id} title={ev.title} className={cn(
                          "text-[9px] font-medium px-1 py-0.5 rounded leading-tight truncate",
                          hasMultiple ? "bg-[#f39c12]/15 text-[#d97706]" : "bg-[#e74c3c]/15 text-[#e74c3c]"
                        )}>{ev.title}</span>
                      ))}
                      {dayEvents.length > (hol ? 1 : 2) && <span className="text-[9px] font-semibold text-[#d97706] leading-tight px-1">+{dayEvents.length - (hol ? 1 : 2)} {t("more")}</span>}
                    </div>
                  )}
                  {!hasBooked && hasBlocked && (
                    <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden mt-0.5">
                      {blocked.slice(0, 1).map((b) => (
                        <span key={b.member.id} title={`${b.member.name} — ${t(b.block?.reason || "Blocked")}`} className="text-[9px] font-medium px-1 py-0.5 rounded leading-tight truncate bg-[#6b7280]/15 text-[#6b7280] flex items-center gap-0.5">
                          <Ban className="w-2 h-2 shrink-0" />{b.member.name.split(" ")[0]}
                        </span>
                      ))}
                      {blocked.length > 1 && <span className="text-[9px] font-semibold text-[#6b7280] leading-tight px-1">+{blocked.length - 1}</span>}
                    </div>
                  )}
                  {outsideByDate[iso] && (
                    <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden mt-0.5">
                      {outsideByDate[iso].slice(0, 1).map((ev) => (
                        <span key={ev.id} title={`${ev.title} · ${ev.__outside.business}`} className={cn("text-[9px] font-medium px-1 py-0.5 rounded leading-tight truncate border", OUTSIDE_CHIP)}>{ev.__outside.business || ev.title}</span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {viewMode === "year" && (
          <div ref={yearScrollRef} className="overflow-x-auto -mx-1 px-1">
            <div className="min-w-[640px]">
              <div className="grid gap-0.5" style={{ gridTemplateColumns: "44px repeat(31, minmax(0,1fr))" }}>
                <div />
                {Array.from({ length: 31 }, (_, i) => (
                  <div key={i} className="text-[8px] text-center text-muted-foreground font-semibold">{i + 1}</div>
                ))}
                {MONTHS.map((monthName, m) => {
                  const daysInMonth = new Date(view.y, m + 1, 0).getDate();
                  return (
                    <Fragment key={m}>
                      <div className="text-[10px] font-medium text-muted-foreground flex items-center pr-1 truncate">{t(monthName.slice(0, 3))}</div>
                      {Array.from({ length: 31 }, (_, d) => {
                        const day = d + 1;
                        if (day > daysInMonth) return <div key={d} />;
                        const iso = toISODate(new Date(view.y, m, day, 12));
                        const dayEvents = eventsByDate[iso] || [];
                        const blocked = blockedByDate[iso] || [];
                        const hasMultiple = dayEvents.length > 1;
                        const hasBooked = dayEvents.length > 0;
                        const hasBlocked = blocked.length > 0;
                        const isToday = iso === todayISO();
                        const isSelected = iso === selected;
                        const color = hasMultiple ? "#f39c12" : hasBooked ? "#e74c3c" : hasBlocked ? "#6b7280" : "#27ae60";
                        return (
                          <button
                            key={d}
                            onClick={() => setSelected(iso)}
                            className={cn(
                              "relative h-5 rounded-md flex items-center justify-center transition-all hover:bg-muted/60",
                              isSelected && "ring-1 ring-primary bg-primary/5",
                              isToday && !isSelected && "ring-1 ring-primary/40"
                            )}
                            title={`${iso} — ${countWork(dayEvents.length)}${outsideByDate[iso] ? ` · ${outsideByDate[iso].length} ${t("from others")}` : ""}${blocked.length ? ` · ${blocked.length} ${t("blocked")}` : ""}${holidaysByDate[iso] ? ` · ${holidaysByDate[iso].map((h) => h.name).join(", ")}` : ""}`}
                          >
                            {/* Only Work from others that day: a brown dot; with your own work too: a small brown dot in the corner. */}
                            {outsideByDate[iso] && !hasBooked && !hasBlocked
                              ? <span className="w-2 h-2 rounded-full bg-outside" />
                              : <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />}
                            {outsideByDate[iso] && (hasBooked || hasBlocked) && <span aria-hidden="true" className="absolute bottom-0 right-0.5 w-1 h-1 rounded-full bg-outside" />}
                            {holidaysByDate[iso] && <span aria-hidden="true" className="absolute top-0 right-0.5 w-1 h-1 rounded-full bg-[#8e44ad]" />}
                          </button>
                        );
                      })}
                    </Fragment>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {viewMode === "week" && (
          <div className="grid grid-cols-7 gap-1.5">
            {weekGrid.map((iso) => {
              const day = Number(iso.slice(8));
              const isToday = iso === todayISO();
              const isSelected = iso === selected;
              const dayEvents = eventsByDate[iso] || [];
              const blocked = blockedByDate[iso] || [];
              const hasMultiple = dayEvents.length > 1;
              const hasBooked = dayEvents.length > 0;
              const hasBlocked = blocked.length > 0;
              const hol = holidaysByDate[iso];
              return (
                <button
                  key={iso}
                  onClick={() => setSelected(iso)}
                  className={cn(
                    "relative h-20 sm:h-48 rounded-lg text-xs border-2 transition-all flex flex-col items-stretch justify-start gap-0.5 p-1.5 overflow-hidden",
                    isSelected ? "border-primary bg-primary/5 shadow-sm"
                      : hasMultiple ? "border-[#f39c12] bg-[#f39c12]/5 hover:border-[#f39c12]"
                      : hasBooked ? "border-[#e74c3c] bg-[#e74c3c]/5 hover:border-[#e74c3c]"
                      : hasBlocked ? "border-[#6b7280] bg-[#6b7280]/5 hover:border-[#6b7280]"
                      : "border-[#27ae60] bg-[#27ae60]/5 hover:border-[#27ae60]",
                    isToday && !isSelected && "ring-2 ring-primary/30"
                  )}
                >
                  <span className={cn(
                    "font-semibold text-sm sm:text-xs leading-none self-center",
                    hasMultiple ? "text-[#d97706]" : hasBooked ? "text-[#e74c3c]" : hasBlocked ? "text-[#6b7280]" : "text-[#27ae60]"
                  )}>{day}</span>
                  {hol && <span aria-hidden="true" className="sm:hidden absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#8e44ad]" />}
                  <HolidayChip hol={hol} />
                  {(hasBooked || hasBlocked || outsideByDate[iso]) && (
                    // Phones: the cell is too narrow for names, so show one dot per event (the names are in the details below once a day is tapped).
                    // Brown dots = Work from others (jobs other businesses booked you for).
                    <span className="sm:hidden flex items-center justify-center gap-0.5 mt-1" aria-hidden="true">
                      {dayEvents.slice(0, 3).map((ev) => <span key={ev.id} className={cn("status-dot w-1.5 h-1.5 rounded-full", hasMultiple ? "bg-[#d97706]" : "bg-[#e74c3c]")} />)}
                      {dayEvents.length > 3 && <span className="text-[9px] font-semibold leading-none text-[#d97706]">+{dayEvents.length - 3}</span>}
                      {(outsideByDate[iso] || []).slice(0, 2).map((ev) => <span key={ev.id} className="w-1.5 h-1.5 rounded-full bg-outside" />)}
                      {!hasBooked && hasBlocked && <Ban className="w-3 h-3 text-[#6b7280]" />}
                    </span>
                  )}
                  {hasBooked && (
                    <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden mt-1">
                      {dayEvents.slice(0, 4).map((ev) => (
                        <span key={ev.id} title={ev.title} className={cn(
                          "text-[9px] font-medium px-1 py-0.5 rounded leading-tight truncate",
                          hasMultiple ? "bg-[#f39c12]/15 text-[#d97706]" : "bg-[#e74c3c]/15 text-[#e74c3c]"
                        )}>{ev.title}</span>
                      ))}
                      {dayEvents.length > 4 && <span className="text-[9px] font-semibold text-[#d97706] leading-tight px-1">+{dayEvents.length - 4} {t("more")}</span>}
                    </div>
                  )}
                  {!hasBooked && hasBlocked && (
                    <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden mt-1">
                      {blocked.slice(0, 3).map((b) => (
                        <span key={b.member.id} title={`${b.member.name} — ${t(b.block?.reason || "Blocked")}`} className="text-[9px] font-medium px-1 py-0.5 rounded leading-tight truncate bg-[#6b7280]/15 text-[#6b7280] flex items-center gap-0.5">
                          <Ban className="w-2 h-2 shrink-0" />{b.member.name.split(" ")[0]}
                        </span>
                      ))}
                      {blocked.length > 3 && <span className="text-[9px] font-semibold text-[#6b7280] leading-tight px-1">+{blocked.length - 3}</span>}
                    </div>
                  )}
                  {outsideByDate[iso] && (
                    <div className="hidden sm:flex flex-col gap-0.5 w-full overflow-hidden mt-0.5">
                      {outsideByDate[iso].slice(0, 1).map((ev) => (
                        <span key={ev.id} title={`${ev.title} · ${ev.__outside.business}`} className={cn("text-[9px] font-medium px-1 py-0.5 rounded leading-tight truncate border", OUTSIDE_CHIP)}>{ev.__outside.business || ev.title}</span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {viewMode === "day" && (() => {
          const iso = dayRef;
          const isToday = iso === todayISO();
          const dayEvents = eventsByDate[iso] || [];
          const blocked = blockedByDate[iso] || [];
          const dayInfo = splitAvailability(members, iso, assignments, eventsById, blockDates);
          return (
            <div>
              <button
                onClick={() => setSelected(iso)}
                className={cn(
                  "w-full rounded-lg border-2 p-3 mb-3 text-left transition-all",
                  isToday ? "border-primary/40 bg-primary/5" : "border-border bg-muted/30 hover:bg-muted/50"
                )}
              >
                <div className="text-sm font-bold text-foreground">
                  {t(WEEKDAYS_SHORT[parseISODate(iso).getDay()])}, {parseISODate(iso).getDate()} {t(MONTHS[parseISODate(iso).getMonth()])}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {countWork(dayEvents.length)} · {blocked.length} {t("blocked")} · {dayInfo.available.length} {t("available")}
                </div>
                {holidaysByDate[iso] && (
                  <div className="text-xs font-medium text-[#8e44ad] mt-1 flex items-center gap-1">
                    <PartyPopper className="w-3 h-3 shrink-0" /> {holidaysByDate[iso].map((h) => h.name).join(" · ")}
                  </div>
                )}
              </button>
              <div className="space-y-3">
                {dayEvents.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                      <span className="status-dot w-2 h-2 rounded-full bg-[#e74c3c]" /> {workMany} ({dayEvents.length})
                    </div>
                    <div className="space-y-1.5">
                      {dayEvents.map((ev) => (
                        <button key={ev.id} onClick={() => onEventClick?.(ev)} className="w-full text-left text-sm px-3 py-2 rounded-lg border border-[#e74c3c]/20 bg-[#e74c3c]/5 hover:bg-[#e74c3c]/10 transition-colors truncate">
                          {ev.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {(outsideByDate[iso] || []).length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-outside" /> {t("Work from others")} ({outsideByDate[iso].length})
                    </div>
                    <div className="space-y-1.5">
                      {outsideByDate[iso].map((ev) => (
                        <button key={ev.id} onClick={() => onEventClick?.(ev)} className={cn("w-full text-left text-sm px-3 py-2 rounded-lg border truncate", OUTSIDE_CHIP)}>
                          {ev.title} · {ev.__outside.business}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {dayInfo.available.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                      <span className="status-dot w-2 h-2 rounded-full bg-[#27ae60]" /> {t("Available")} ({dayInfo.available.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {dayInfo.available.map((m) => (
                        <span key={m.id} className="text-xs px-2 py-1 rounded-full bg-[#27ae60]/10 text-[#27ae60] border border-[#27ae60]/20 inline-flex items-center gap-1">
                          {m.name}
                          {m.is_self && <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-primary text-primary-foreground"><Crown className="w-2 h-2" /> {t("Self")}</span>}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {dayInfo.blocked.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                      <span className="status-dot w-2 h-2 rounded-full bg-[#6b7280]" /> {t("Blocked")} ({dayInfo.blocked.length})
                    </div>
                    <div className="space-y-1.5">
                      {dayInfo.blocked.map(({ member, block }) => (
                        <div key={member.id} className="flex items-center justify-between gap-2 text-sm px-3 py-1.5 rounded-lg bg-[#6b7280]/5 border border-[#6b7280]/15">
                          <span className="min-w-0 flex items-center gap-1.5">
                            <span className="text-foreground font-medium">{member.name}</span>
                            {member.is_self && <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-primary text-primary-foreground shrink-0"><Crown className="w-2 h-2" /> {t("Self")}</span>}
                            {block?.reason ? <span className="text-muted-foreground"> — {t(block.reason)}</span> : null}
                          </span>
                          {onUnblockDate && block?.id && (
                            <button onClick={() => onUnblockDate(block.id)} className="text-xs font-medium text-success hover:underline shrink-0 flex items-center gap-0.5">
                              <Unlock className="w-3 h-3" /> {t("Unblock")}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {dayEvents.length === 0 && !outsideByDate[iso] && dayInfo.available.length === 0 && dayInfo.blocked.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">{t("Nothing scheduled.")}</p>
                )}
              </div>
            </div>
          );
        })()}

        <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1.5"><span className="status-dot w-2.5 h-2.5 rounded-full bg-[#27ae60]" /> {t("Available")}</span>
          <span className="flex items-center gap-1.5"><span className="status-dot w-2.5 h-2.5 rounded-full bg-[#e74c3c]" /> {t("Booked")}</span>
          <span className="flex items-center gap-1.5"><span className="status-dot w-2.5 h-2.5 rounded-full bg-[#f39c12]" /> {t("Multiple Bookings")}</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#6b7280]" /> {t("Blocked / Leave")}</span>
          {hasAnyOutside && <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-outside" /> {t("Work from others")}</span>}
          {holidays.on && <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#8e44ad]" /> {t("Holiday / festival")}</span>}
          <span className="ml-auto"><HolidayMenu holidays={holidays} /></span>
        </div>
      </div>

      <div ref={detailsRef} className="bg-card border border-border rounded-[15px] p-5 shadow-card">
        {selected && holidaysByDate[selected] && (
          <div className="mb-3 rounded-lg border border-[#8e44ad]/25 bg-[#8e44ad]/10 px-3 py-2 space-y-0.5">
            {holidaysByDate[selected].map((h) => (
              <div key={h.name} className="text-sm font-medium text-[#8e44ad] flex items-center gap-1.5">
                <PartyPopper className="w-3.5 h-3.5 shrink-0" />
                <span className="min-w-0">{h.name}</span>
                {!h.main && <MapPin className="w-3 h-3 opacity-70 shrink-0" aria-label={t("Regional")} title={t("Regional")} />}
              </div>
            ))}
          </div>
        )}
        {!selected ? (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <CalendarDays className="w-4 h-4 text-muted-foreground" />
              <h3 className="text-sm font-bold text-foreground">{t("Upcoming")} {workMany}</h3>
              {upcomingEvents.length > 0 && <span className="text-xs text-muted-foreground ml-auto">{upcomingEvents.length}</span>}
            </div>
            {upcomingEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-10">
                <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-3">
                  <MousePointerClick className="w-7 h-7 text-muted-foreground" />
                </div>
                <h3 className="text-sm font-bold text-foreground">{t("Tap a date")}</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">{t("No upcoming")} {workMany.toLowerCase()}. {t("Pick a day on the calendar to see details.")}</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[70vh] overflow-y-auto -mr-1 pr-1">
                {upcomingEvents.map(({ event: ev, date }) => (
                  <button key={`${ev.id}-${date}`} onClick={() => onEventClick?.(ev)} className="w-full flex items-center gap-3 p-2.5 rounded-lg border border-border hover:border-primary/30 hover:bg-muted/50 transition-colors text-left">
                    <div className="flex flex-col items-center justify-center w-11 h-11 rounded-lg bg-primary/10 text-primary shrink-0">
                      <span className="text-[10px] font-semibold uppercase leading-none">{new Date(date + "T12:00:00").toLocaleDateString("en-IN", { month: "short" })}</span>
                      <span className="text-lg font-bold leading-none mt-0.5">{Number(date.slice(8))}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-foreground truncate">{ev.title}</div>
                      <div className="text-xs text-muted-foreground truncate mt-0.5">{ev.event_type || workOne} {ev.venue ? `· ${ev.venue}` : ""}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : selectedEvents.length > 0 ? (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {parseISODate(selected) ? parseISODate(selected).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : selected}
              </div>
              {onBlockDate && (
                <button onClick={() => onBlockDate(selected)} className="text-xs font-medium text-warning hover:underline flex items-center gap-1">
                  <Ban className="w-3 h-3" /> {t("Block")}
                </button>
              )}
            </div>
            <CalendarEventDetailPanel
              date={selected}
              events={selectedEvents}
              members={members}
              assignments={assignments}
              serviceAssignments={serviceAssignments}
              dayAssignments={dayAssignments}
              services={services}
              onEventClick={onEventClick}
            />
            {selectedBlocked.length > 0 && (
              <div className="mt-3 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
                  <span className="status-dot w-2 h-2 rounded-full bg-[#6b7280]" /> {t("Blocked")} ({selectedBlocked.length})
                </div>
                <ul className="space-y-1.5">
                  {selectedBlocked.map(({ member, block }) => (
                    <li key={member.id} className="text-sm flex items-center justify-between gap-2">
                      <span className="min-w-0">
                        <span className="text-foreground font-medium">{member.name}</span>
                        {block?.reason ? <span className="text-muted-foreground"> — {t(block.reason)}</span> : null}
                      </span>
                      {onUnblockDate && block?.id && (
                        <button onClick={() => onUnblockDate(block.id)} className="text-xs font-medium text-success hover:underline shrink-0 flex items-center gap-0.5">
                          <Unlock className="w-3 h-3" /> {t("Unblock")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {parseISODate(selected) ? parseISODate(selected).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : selected}
              </div>
              {onBlockDate && (
                <button onClick={() => onBlockDate(selected)} className="text-xs font-medium text-warning hover:underline flex items-center gap-1">
                  <Ban className="w-3 h-3" /> {t("Block")}
                </button>
              )}
            </div>
            <div className="mt-3 space-y-3">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold mb-1.5">
                  <span className="status-dot w-2 h-2 rounded-full bg-[#27ae60]" /> {t("Available")} ({selectedInfo.available.length})
                </div>
                {selectedInfo.available.length === 0 ? (
                  <p className="text-xs text-muted-foreground pl-3.5">{t("No available team members.")}</p>
                ) : (
                  <ul className="space-y-1 pl-3.5">
                    {selectedInfo.available.map((m) => (
                      <li key={m.id} className="text-sm text-foreground flex items-center gap-1.5">
                        {m.name}{m.profession ? ` — ${m.profession}` : ""}
                        {m.is_self && <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-primary text-primary-foreground"><Crown className="w-2 h-2" /> {t("Self")}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {selectedInfo.blocked.length > 0 && (
                <div className="pt-3 border-t border-border">
                  <div className="flex items-center gap-1.5 text-sm font-semibold mb-1.5">
                    <span className="status-dot w-2 h-2 rounded-full bg-[#6b7280]" /> {t("Blocked")} ({selectedInfo.blocked.length})
                  </div>
                  <ul className="space-y-1.5 pl-3.5">
                    {selectedInfo.blocked.map(({ member, block }) => (
                      <li key={member.id} className="text-sm flex items-center justify-between gap-2">
                        <span className="min-w-0 flex items-center gap-1.5">
                          <span className="text-foreground font-medium">{member.name}</span>
                          {member.is_self && <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-primary text-primary-foreground shrink-0"><Crown className="w-2 h-2" /> {t("Self")}</span>}
                          {block?.reason ? <span className="text-muted-foreground"> — {t(block.reason)}</span> : null}
                        </span>
                        {onUnblockDate && block?.id && (
                          <button onClick={() => onUnblockDate(block.id)} className="text-xs font-medium text-success hover:underline shrink-0 flex items-center gap-0.5" title={t("Unblock this member")}>
                            <Unlock className="w-3 h-3" /> {t("Unblock")}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>
        )}

        {allActiveBlocks.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              <Ban className="w-3.5 h-3.5 text-[#6b7280]" />
              {t("All Blocked Dates")} ({allActiveBlocks.length})
            </div>
            <ul className="space-y-1.5 max-h-48 overflow-y-auto -mr-1 pr-1">
              {allActiveBlocks.map(({ member, block }) => {
                const start = block.start_date;
                const end = block.end_date || block.start_date;
                const label = start === end
                  ? new Date(start + "T12:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
                  : `${new Date(start + "T12:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} – ${new Date(end + "T12:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
                return (
                  <li key={block.id} className="text-sm flex items-center justify-between gap-2 p-1.5 rounded-md hover:bg-muted/50">
                    <div className="min-w-0">
                      <div className="text-foreground font-medium truncate flex items-center gap-1.5">
                        {member.name}
                        {member.is_self && <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-primary text-primary-foreground shrink-0"><Crown className="w-2 h-2" /> {t("Self")}</span>}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1">
                        <span>{label}</span>
                        {block.reason ? <span className="truncate">· {t(block.reason)}</span> : null}
                      </div>
                    </div>
                    {onUnblockDate && block.id && (
                      <button onClick={() => onUnblockDate(block.id)} className="text-xs font-medium text-success hover:underline shrink-0 flex items-center gap-0.5 px-2 py-1 rounded-md hover:bg-success/10">
                        <Unlock className="w-3 h-3" /> {t("Unblock")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
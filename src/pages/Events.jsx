import useSkeletonGate from "@/hooks/useSkeletonGate";
import OfflineNoData from "@/components/common/OfflineNoData";
import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useToast } from "@/components/ui/use-toast";
import ReminderBanner from "@/components/events/ReminderBanner";
import OutsideEventsSection from "@/components/outside/OutsideEventsSection";
import { useOutsideWork, outsideCalendarItems } from "@/lib/outsideWork";
import FYRolloverBanner from "@/components/financial/FYRolloverBanner";
import UpgradeBanner from "@/components/events/UpgradeBanner";
import SetupChecklistBanner from "@/components/events/SetupChecklistBanner";
import SetupWelcomeSheet from "@/components/events/SetupWelcomeSheet";
import EventsTable from "@/components/events/EventsTable";
import EventsRightPanel from "@/components/events/EventsRightPanel";
import EventForm from "@/components/events/EventForm";
import EventsPageSkeleton from "@/components/events/EventsPageSkeleton";
import SearchInput from "@/components/common/SearchInput";
import Select from "@/components/common/Select";
import Button from "@/components/common/Button";
import PageHeader from "@/components/common/PageHeader";
import { Plus, Download, Clock, Activity, CheckCircle2, CalendarDays, History, ChevronRight } from "lucide-react";
import StatCard from "@/components/common/StatCard";
import { StaggerList, StaggerItem } from "@/components/common/StaggerList";
import { todayISO, isToday, isThisWeek, isUpcomingDate, nextEventDate, isPastDate, isWithinFY, isEventFinished, fyForDate, formatDate } from "@/lib/dates";
import { parseMiscExpenses, miscExpensesTotal } from "@/components/events/EventMiscExpenseEditor";
import { exportBusinessWorkbookXlsx, fyRangeLabel } from "@/lib/exportUtils";
import { showExportToast } from "@/lib/exportToast";
import { useAuth } from "@/lib/AuthContext";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { usePlan } from "@/hooks/usePlan";
import PlanLimitDialog from "@/components/common/PlanLimitDialog";
import { useT } from "@/hooks/useT";
import { usePageTitle } from "@/hooks/usePageTitle";
import { invalidateEntities, patchCache } from "@/lib/queryInvalidation";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { getEffectiveEventStatus } from "@/constants/statusConfig";import { fyDisplayLabel, fyRecordValue } from "@/lib/financialYearService";
import { useFeatureGate } from "@/components/common/ProGate";
import { staggeredAllSettledKeepCache as staggeredAllSettled, isConnectionError } from "@/lib/staggeredLoader";
import RetryState from "@/components/common/RetryState";
import { askConfirm } from "@/lib/confirmDialog";
import { lockErrorMessage } from "@/lib/transactionLock";
import { useToday } from "@/hooks/useToday";

const SAVED_FILTERS = new Map();

export default function Events() {
  const dayKey = useToday(); // recalculates the lists below at the workspace's midnight
  const { workspaceId, workspace } = useWorkspace();
  const { user } = useAuth();
  const navigate = useNavigate();
  const term = useBusinessTerminology();
  const { plan, usage, canCreate } = usePlan();
  const [showPlanLimit, setShowPlanLimit] = useState(false);
  const t = useT();
  usePageTitle(term.workItemPlural);
  const { fiscalYears, activeFY } = useFinancialYear();
  const { checkFeature, FeatureGateDialog } = useFeatureGate();

  // Coming back from an event shows the list exactly as it was left (search, filter, year), so the page does not
  // re-filter after it appears and Back can land on the same scroll position. Kept in memory for this session only.
  const saved = SAVED_FILTERS.get(workspaceId) || null;
  const [query, setQuery] = useState(saved?.query ?? "");
  const [combinedFilter, setCombinedFilter] = useState(saved?.combinedFilter ?? "all");
  const [fyFilter, setFyFilter] = useState(saved?.fyFilter ?? "all");
  const [fyInitialized, setFyInitialized] = useState(saved?.fyInitialized ?? false);
  useEffect(() => {
    if (workspaceId) SAVED_FILTERS.set(workspaceId, { query, combinedFilter, fyFilter, fyInitialized });
  }, [workspaceId, query, combinedFilter, fyFilter, fyInitialized]);
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Default the FY dropdown to the workspace's active Financial Year once
  // the FY records are loaded. "All Years" stays available as a manual option.
  // "Current year" = the FY that contains today (falls back to the active one if none does).
  const currentFY = useMemo(() => {
    const today = todayISO();
    return fiscalYears.find((fy) => fy.start_date && fy.end_date && fy.start_date <= today && today <= fy.end_date) || activeFY || null;
  }, [dayKey, fiscalYears, activeFY]);

  useEffect(() => {
    if (fyInitialized || fyFilter !== "all") return;
    if (currentFY) {
      setFyFilter(fyRecordValue(currentFY));
      setFyInitialized(true);
    } else if (fiscalYears.length === 0) {
      // no FY records yet — keep waiting
    } else {
      // records loaded but none active — lock so we don't keep retrying
      setFyInitialized(true);
    }
  }, [currentFY, fiscalYears, fyFilter, fyInitialized]);

  // Workspace event types for the Type filter (parsed from JSON string).
  const eventTypeOptions = useMemo(() => {
    try {
      const arr = JSON.parse(workspace?.event_types || "[]");
      return Array.isArray(arr) ? arr.filter(Boolean) : [];
    } catch {
      return [];
    }
  }, [workspace?.event_types]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["events", workspaceId],
    queryFn: async () => {
      // Staggered (waveSize=2, 300ms delay) — spaces out calls to avoid 429.
      // loadPlanConfig is now sequential so mount burst is low.
      const results = await staggeredAllSettled(
        [
          () => base44.entities.Event.filter({ workspace_id: workspaceId }, "-start_date", 500),
          () => base44.entities.Client.filter({ workspace_id: workspaceId }, "name", 500),
          () => base44.entities.TeamMember.filter({ workspace_id: workspaceId }, "name", 500),
          () => base44.entities.Service.filter({ workspace_id: workspaceId }, "name", 500),
          () => base44.entities.EventTeamAssignment.filter({ workspace_id: workspaceId, assignment_status: "assigned" }, "-created_date", 1000),
          () => base44.entities.EventServiceAssignment.filter({ workspace_id: workspaceId, assignment_status: "assigned" }, "-created_date", 1000),
          // Only CLIENT_RECEIPT transactions are needed for the on-screen payment-remaining
          // display — the full transaction history (all types) is fetched on demand only
          // when the user exports to Excel, so it doesn't slow down every page load.
          () => base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, status: "ACTIVE", transaction_type: "CLIENT_RECEIPT" }, "-transaction_date", 1500)
        ],
        { waveSize: 3, waveDelay: 200 }
      );
      const [evR, clR, tmR, svR, asgR, svcAsgR, txR] = results;
      // The list itself didn't load (offline, weak signal): keep the saved list on screen, never an empty one.
      if (evR.status === "rejected") throw evR.reason;
      const evList = evR.status === "fulfilled" ? evR.value : [];
      const clList = clR.status === "fulfilled" ? clR.value : [];
      const tmList = tmR.status === "fulfilled" ? tmR.value : [];
      const svList = svR.status === "fulfilled" ? svR.value : [];
      const asgList = asgR.status === "fulfilled" ? asgR.value : [];
      const svcAsgList = svcAsgR.status === "fulfilled" ? svcAsgR.value : [];
      const txList = txR.status === "fulfilled" ? txR.value : [];
      const partialError = results.some((r) => r.status === "rejected");
      const map = {};
      (clList || []).forEach((c) => { map[c.id] = c; });
      const teamMap = {};
      (tmList || []).forEach((m) => { teamMap[m.id] = m; });
      const serviceMap = {};
      (svList || []).forEach((s) => { serviceMap[s.id] = s; });
      // Active team assignments grouped by event — powers date-wise booking
      // visibility in the expanded event list rows (PART 9).
      const assignmentsByEvent = {};
      (asgList || []).forEach((a) => {
        if (a.assignment_status === "removed") return;
        if (!assignmentsByEvent[a.event_id]) assignmentsByEvent[a.event_id] = [];
        assignmentsByEvent[a.event_id].push(a);
      });
      // Client receipts grouped by event — powers payment-remaining display.
      const receiptsByEvent = {};
      (txList || []).forEach((t) => {
        if (t.transaction_type !== "CLIENT_RECEIPT") return;
        if (!receiptsByEvent[t.event_id]) receiptsByEvent[t.event_id] = 0;
        receiptsByEvent[t.event_id] += Number(t.amount) || 0;
      });
      // Add-on service totals grouped by event — added to contract value display.
      const addonsByEvent = {};
      const serviceAssignmentsByEvent = {};
      (svcAsgList || []).forEach((a) => {
        if (a.assignment_status === "removed") return;
        if (a.is_addon) {
          if (!addonsByEvent[a.event_id]) addonsByEvent[a.event_id] = 0;
          addonsByEvent[a.event_id] += Number(a.agreed_rate) || 0;
        }
        if (!serviceAssignmentsByEvent[a.event_id]) serviceAssignmentsByEvent[a.event_id] = [];
        serviceAssignmentsByEvent[a.event_id].push(a);
      });
      // Agreed totals grouped by event — the "amount owed" half of team/service dues.
      const teamAgreedByEvent = {};
      Object.entries(assignmentsByEvent).forEach(([eventId, list]) => {
        teamAgreedByEvent[eventId] = list.reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0);
      });
      const serviceAgreedByEvent = {};
      Object.entries(serviceAssignmentsByEvent).forEach(([eventId, list]) => {
        serviceAgreedByEvent[eventId] = list.reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0);
      });
      // A list that failed (weak signal) keeps its saved copy, so rows don't lose client / team names or amounts.
      const prev = queryClient.getQueryData(["events", workspaceId]);
      const keep = (r, value, key) => (r.status === "fulfilled" || !prev?.[key] ? value : prev[key]);
      return {
        events: evList || [],
        clients: keep(clR, map, "clients"),
        teamMap: keep(tmR, teamMap, "teamMap"),
        serviceMap: keep(svR, serviceMap, "serviceMap"),
        assignmentsByEvent: keep(asgR, assignmentsByEvent, "assignmentsByEvent"),
        teamAgreedByEvent: keep(asgR, teamAgreedByEvent, "teamAgreedByEvent"),
        receiptsByEvent: keep(txR, receiptsByEvent, "receiptsByEvent"),
        addonsByEvent: keep(svcAsgR, addonsByEvent, "addonsByEvent"),
        serviceAssignmentsByEvent: keep(svcAsgR, serviceAssignmentsByEvent, "serviceAssignmentsByEvent"),
        serviceAgreedByEvent: keep(svcAsgR, serviceAgreedByEvent, "serviceAgreedByEvent"),
        // Payments didn't load and there's no saved copy: every past job would look unpaid, so Reminders waits.
        duesKnown: txR.status === "fulfilled" || (!!prev?.receiptsByEvent && prev.duesKnown !== false),
        partialError
      };
    },
    enabled: !!workspaceId,
    placeholderData: (prev) => prev
  });
  const clients = data?.clients || {};
  const teamMap = data?.teamMap || {};
  const serviceMap = data?.serviceMap || {};
  const assignmentsByEvent = data?.assignmentsByEvent || {};
  const receiptsByEvent = data?.receiptsByEvent || {};
  const addonsByEvent = data?.addonsByEvent || {};
  const serviceAssignmentsByEvent = data?.serviceAssignmentsByEvent || {};
  const teamAgreedByEvent = data?.teamAgreedByEvent || {};
  const serviceAgreedByEvent = data?.serviceAgreedByEvent || {};

  // Team / service payouts across all events — loaded after the list so it never
  // delays first paint. Powers the event-level "fully settled" status dot and
  // the automatic Completed status.
  const { data: payoutData } = useQuery({
    queryKey: ["events-payouts", workspaceId],
    queryFn: async () => {
      const [team, other] = await Promise.all([
        base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, status: "ACTIVE", transaction_type: "TEAM_PAYMENT" }, "-transaction_date", 1500),
        base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, status: "ACTIVE", transaction_type: "BUSINESS_EXPENSE" }, "-transaction_date", 1500)
      ]);
      const teamPaid = {};
      (team || []).forEach((t) => { if (t.team_assignment_id) teamPaid[t.team_assignment_id] = (teamPaid[t.team_assignment_id] || 0) + (Number(t.amount) || 0); });
      const servicePaid = {};
      (other || []).forEach((t) => { if (t.service_assignment_id) servicePaid[t.service_assignment_id] = (servicePaid[t.service_assignment_id] || 0) + (Number(t.amount) || 0); });
      return { teamPaid, servicePaid };
    },
    enabled: !!workspaceId && !isLoading,
    staleTime: 15 * 1000
  });

  // true when the client has paid in full and every external team member / service
  // provider is paid (owner share needs no payment). undefined while payouts load.
  const isSettled = (e) => {
    if (!payoutData) return undefined;
    const contract = (Number(e.contract_value) || 0) + miscExpensesTotal(parseMiscExpenses(e.misc_expenses_json)) + (addonsByEvent[e.id] || 0);
    if ((receiptsByEvent[e.id] || 0) < contract) return false;
    const teamOk = (assignmentsByEvent[e.id] || []).every((a) => teamMap[a.team_member_id]?.is_self || (payoutData.teamPaid[a.id] || 0) >= (Number(a.agreed_rate) || 0));
    const svcOk = (serviceAssignmentsByEvent[e.id] || []).every((a) => (a.provider_id && teamMap[a.provider_id]?.is_self) || (payoutData.servicePaid[a.id] || 0) >= (Number(a.agreed_rate) || 0));
    return teamOk && svcOk;
  };

  // Status tags follow the event automatically (upcoming → in progress → completed
  // once the dates have passed and all dues are cleared).
  const events = useMemo(
    () => (data?.events || []).map((e) => {
      const status = getEffectiveEventStatus(e, isSettled(e));
      return status === e.status ? e : { ...e, status };
    }),
    [data?.events, payoutData, receiptsByEvent, assignmentsByEvent, serviceAssignmentsByEvent, addonsByEvent, teamMap]
  );

  // Persist auto-advanced statuses so every other screen (calendar, client page,
  // reports) agrees with this one. Each event is attempted once per session.
  const syncedStatusRef = useRef(new Set());
  useEffect(() => {
    if (!payoutData) return;
    const stale = events.filter((e) => {
      const orig = (data?.events || []).find((x) => x.id === e.id);
      return orig && orig.status !== e.status && !syncedStatusRef.current.has(`${e.id}:${e.status}`);
    }).slice(0, 25);
    if (stale.length === 0) return;
    stale.forEach((e) => syncedStatusRef.current.add(`${e.id}:${e.status}`));
    // Each event is its own row; failures are left for the next session to retry.
    Promise.all(stale.map((e) => base44.entities.Event.update(e.id, { status: e.status }).catch(() => {})));
  }, [events, payoutData, data?.events]);

  const currency = workspace?.currency || "INR";
  const invalidate = () => {
    // Don't invalidate ["events"] here — the optimistic update in deleteEvent
    // already handles the list. A refetch could return stale data (server
    // write-commit delay) and re-add the deleted event. Realtime sync will
    // eventually refresh.
    invalidateEntities(queryClient, ["EventTeamAssignment"]);
  };

  const clientName = (id) => clients[id]?.name || "";

  // otherYearMatches: while searching inside one financial year, the matches from every other year (same filter),
  // shown under the list with their year so an older (or next year's) one is never "missing".
  const { filtered, otherYearMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const yearPicked = fyFilter && fyFilter !== "all";
    const elsewhere = [];
    const list = events.filter((e) => {
      const inYear = !yearPicked || isWithinFY(e.start_date, fyFilter);
      if (!inYear && !q) return false;
      if (combinedFilter.startsWith("sort:")) {
        // Sort options only reorder — they don't filter anything out.
      } else if (combinedFilter.startsWith("type:")) {
        const et = combinedFilter.slice(5);
        if (e.event_type?.toLowerCase() !== et.toLowerCase()) return false;
      } else {
        switch (combinedFilter) {
          case "today": if (!(e.status !== "completed" && e.status !== "cancelled" && isToday(nextEventDate(e)))) return false; break;
          case "week": if (!(e.status !== "completed" && e.status !== "cancelled" && isThisWeek(nextEventDate(e)))) return false; break;
          case "upcoming": if (!(isUpcomingDate(e.start_date) && e.status !== "completed" && e.status !== "cancelled")) return false; break;
          case "past": if (!(isPastDate(e.start_date) || e.status === "completed")) return false; break;
          case "completed": if (e.status !== "completed") return false; break;
          case "in-progress": if (e.status !== "in-progress") return false; break;
          case "cancelled": if (e.status !== "cancelled") return false; break;
          default: break;
        }
      }
      if (q) {
        const hay = `${e.title} ${e.event_type} ${e.venue || ""} ${clientName(e.client_id)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (!inYear) { elsewhere.push(e); return false; }
      return true;
    });
    // Other years: newest year first, then by date within the year.
    elsewhere.sort((a, b) => String(b.start_date || "").localeCompare(String(a.start_date || "")));
    if (!combinedFilter.startsWith("sort:")) return { filtered: list, otherYearMatches: elsewhere };
    const sortBy = combinedFilter.slice(5);
    const str = (v) => String(v || "");
    // display_id is "SEQ-YEAR" (e.g. "02-2026") — order by year, then sequence.
    const idKey = (e) => {
      const m = /^(\d+)-(\d+)/.exec(str(e.display_id));
      return m ? [Number(m[2]), Number(m[1])] : [Infinity, 0];
    };
    const byId = (a, b) => {
      const [ya, sa] = idKey(a), [yb, sb] = idKey(b);
      return ya === yb ? sa - sb : ya < yb ? -1 : 1;
    };
    const cmp = {
      "name-asc": (a, b) => str(a.title).localeCompare(str(b.title), undefined, { sensitivity: "base" }),
      "id-asc": byId,
    }[sortBy];
    return { filtered: cmp ? [...list].sort(cmp) : list, otherYearMatches: elsewhere };
  }, [dayKey, events, query, combinedFilter, fyFilter, clients]);

  // Per-event client due + team/service due — powers the overdue reminders
  // in ReminderBanner (finished events that still owe money). Team/service
  // dues are looked up separately (below) with a small targeted query, so
  // this doesn't need the full workspace transaction history.
  const eventDueInfo = useMemo(() => {
    const map = {};
    for (const e of events) {
      const totalReceived = receiptsByEvent[e.id] || 0;
      const addonTotal = addonsByEvent[e.id] || 0;
      const miscTotal = miscExpensesTotal(parseMiscExpenses(e.misc_expenses_json));
      const contractValue = (Number(e.contract_value) || 0) + addonTotal + miscTotal;
      map[e.id] = { clientDue: Math.max(0, contractValue - totalReceived) };
    }
    return map;
  }, [events, receiptsByEvent, addonsByEvent]);

  // Financial-year record labels (e.g. "April 2025 - March 2026") keyed by
  // the short "2026-27" value, for the cross-year reminder summary.
  const fyLabelByValue = useMemo(() => {
    const map = {};
    fiscalYears.forEach((fy) => { map[fyRecordValue(fy)] = fy.label || fyDisplayLabel(fy); });
    return map;
  }, [fiscalYears]);

  // Overdue client-due reminders — finished events still owing money.
  // Split into "in the currently selected FY" (shown as individual reminders)
  // vs "in other financial years" (rolled into one switch-FY prompt).
  const duesKnown = data?.duesKnown !== false;
  const dueReminders = useMemo(() => {
    if (!duesKnown) return { items: [], outside: [] };
    const finished = events.filter((e) =>
      !e.settled &&
      e.status !== "cancelled" &&
      (isEventFinished(e) || isPastDate(e.start_date)) &&
      (eventDueInfo[e.id]?.clientDue || 0) > 0
    );
    const inView = [];
    const outside = [];
    for (const e of finished) {
      const fyVal = fyForDate(e.start_date);
      if (fyFilter === "all" || fyVal === fyFilter) inView.push(e);
      else outside.push(e);
    }
    inView.sort((a, b) => (a.start_date > b.start_date ? 1 : -1));
    // Every finished event that still owes money is listed in red. (It used to be only the 5 oldest, so once 5 older
    // ones were overdue, an event that ended yesterday stayed in the plain "pending" list with its date — 2026-11-25.)
    const items = inView.map((e) => ({
      id: e.id,
      event: e,
      name: clientName(e.client_id) || e.title,
      clientDue: eventDueInfo[e.id].clientDue,
    }));
    return { items, outside };
  }, [dayKey, events, eventDueInfo, fyFilter, clients, duesKnown]);

  // Every event/project stays in Reminders from the moment it's added until the
  // client is paid in full and all team / service dues are cleared.
  const pendingEvents = useMemo(() => {
    if (!payoutData || !duesKnown) return [];
    return events
      .filter((e) => !e.settled && e.status !== "cancelled" && e.status !== "completed")
      .map((e) => {
        const clientDue = eventDueInfo[e.id]?.clientDue || 0;
        const teamDue = (assignmentsByEvent[e.id] || [])
          .filter((a) => !teamMap[a.team_member_id]?.is_self)
          .reduce((s, a) => s + Math.max(0, (Number(a.agreed_rate) || 0) - (payoutData.teamPaid[a.id] || 0)), 0);
        const svcDue = (serviceAssignmentsByEvent[e.id] || [])
          .filter((a) => !(a.provider_id && teamMap[a.provider_id]?.is_self))
          .reduce((s, a) => s + Math.max(0, (Number(a.agreed_rate) || 0) - (payoutData.servicePaid[a.id] || 0)), 0);
        return { id: e.id, event: e, clientDue, teamServiceDue: teamDue + svcDue };
      })
      .filter((p) => p.clientDue > 0 || p.teamServiceDue > 0)
      .sort((a, b) => ((a.event.start_date || "") > (b.event.start_date || "") ? 1 : -1));
  }, [events, eventDueInfo, payoutData, assignmentsByEvent, serviceAssignmentsByEvent, teamMap, duesKnown]);

  // Reminders follow the selected financial year, so a year's list only holds that year's events.
  // Whatever is still pending in other years is rolled up per year, each with its own switch.
  const inSelectedFY = (e) => !fyFilter || fyFilter === "all" || isWithinFY(e.start_date, fyFilter);
  const reminderEvents = useMemo(() => events.filter(inSelectedFY), [events, fyFilter]);
  // Bookings other businesses made for this person (Work from others), shown in Reminders the same way.
  const { data: outsideWork } = useOutsideWork(!!workspaceId);
  const outsideReminders = useMemo(() => outsideCalendarItems(outsideWork).filter((e) => e.status !== "completed"), [outsideWork]);
  const pendingInFY = useMemo(() => pendingEvents.filter((p) => inSelectedFY(p.event)), [pendingEvents, fyFilter]);
  const crossFYList = useMemo(() => {
    if (!fyFilter || fyFilter === "all") return [];
    const byEvent = new Map();
    for (const e of dueReminders.outside) byEvent.set(e.id, { event: e, due: eventDueInfo[e.id]?.clientDue || 0 });
    for (const p of pendingEvents) {
      if (inSelectedFY(p.event)) continue;
      byEvent.set(p.id, { event: p.event, due: p.clientDue + p.teamServiceDue });
    }
    const byFY = {};
    for (const { event: e, due } of byEvent.values()) {
      const v = fyForDate(e.start_date);
      if (!byFY[v]) byFY[v] = { value: v, label: fyLabelByValue[v] || `FY ${v}`, count: 0, total: 0 };
      byFY[v].count += 1;
      byFY[v].total += due;
    }
    return Object.values(byFY).sort((x, y) => (x.value < y.value ? 1 : -1));
  }, [dueReminders.outside, pendingEvents, fyFilter, fyLabelByValue, eventDueInfo]);

  // Team/service dues for the handful of events shown in the reminders list —
  // fetched narrowly (one small per-event query, like the row-expand fetch in
  // EventsTable) instead of pulling the full workspace transaction history,
  // so the main Events page load stays fast.
  // Only a fallback now (the full payout data below covers every event once it loads), so it stays small: 5 events.
  const dueReminderEventIds = useMemo(
    () => dueReminders.items.slice(0, 5).map((d) => d.id),
    [dueReminders.items]
  );

  const { data: reminderPayoutTx } = useQuery({
    queryKey: ["events-reminder-payouts", workspaceId, dueReminderEventIds.join(",")],
    queryFn: async () => {
      const lists = await Promise.all(
        dueReminderEventIds.map((id) =>
          base44.entities.FinancialTransaction
            .filter({ workspace_id: workspaceId, event_id: id, status: "ACTIVE" }, "-transaction_date", 200)
        )
      );
      return lists.flat();
    },
    enabled: !!workspaceId && dueReminderEventIds.length > 0,
    staleTime: 15 * 1000,
  });

  const teamServiceDueByEvent = useMemo(() => {
    if (!reminderPayoutTx) return {}; // not loaded (or failed): show no team dues rather than everything as unpaid
    const teamPaid = {};
    const servicePaid = {};
    (reminderPayoutTx || []).forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.transaction_type === "TEAM_PAYMENT") {
        teamPaid[t.event_id] = (teamPaid[t.event_id] || 0) + amt;
      } else if (t.transaction_type === "BUSINESS_EXPENSE" && t.service_assignment_id) {
        servicePaid[t.event_id] = (servicePaid[t.event_id] || 0) + amt;
      }
    });
    const map = {};
    dueReminderEventIds.forEach((id) => {
      const teamDue = Math.max(0, (teamAgreedByEvent[id] || 0) - (teamPaid[id] || 0));
      const serviceDue = Math.max(0, (serviceAgreedByEvent[id] || 0) - (servicePaid[id] || 0));
      map[id] = teamDue + serviceDue;
    });
    return map;
  }, [reminderPayoutTx, dueReminderEventIds, teamAgreedByEvent, serviceAgreedByEvent]);

  // Team / service dues for every red reminder, from the payout data already loaded for the whole workspace (owner's own
  // share excluded) — same sums as "pending", but for every status, so an event marked Completed still shows its team
  // dues. Until that data loads, the small per-event lookup above (first 5) fills in.
  const pendingTeamDue = useMemo(() => {
    const map = new Map();
    if (!payoutData) return map;
    for (const d of dueReminders.items) {
      const teamDue = (assignmentsByEvent[d.id] || [])
        .filter((a) => !teamMap[a.team_member_id]?.is_self)
        .reduce((sum, a) => sum + Math.max(0, (Number(a.agreed_rate) || 0) - (payoutData.teamPaid[a.id] || 0)), 0);
      const svcDue = (serviceAssignmentsByEvent[d.id] || [])
        .filter((a) => !(a.provider_id && teamMap[a.provider_id]?.is_self))
        .reduce((sum, a) => sum + Math.max(0, (Number(a.agreed_rate) || 0) - (payoutData.servicePaid[a.id] || 0)), 0);
      map.set(d.id, teamDue + svcDue);
    }
    return map;
  }, [dueReminders.items, payoutData, assignmentsByEvent, serviceAssignmentsByEvent, teamMap]);

  const openEvent = (e) => navigate(`/events/${e.id}`);
  const openNew = () => {
    if (!canCreate("max_events").allowed) { setShowPlanLimit(true); return; }
    navigate("/events/new");
  };
  const openEdit = (e) => { setEditingEvent(e); setShowForm(true); };

  const deleteEvent = async (e) => {
    if (!await askConfirm(`${t("Delete")} "${e.title}"? ${t("This cannot be undone.")}`)) return;
    // Optimistic update: remove from cache immediately so the list reacts at once.
    const undo = patchCache(queryClient, ["events", workspaceId], (d) => ({ ...d, events: (d.events || []).filter((x) => x.id !== e.id) }));
    toast({ title: `${term.workItemSingular} ${t("deleted")}` });
    try {
      await base44.entities.Event.delete(e.id);
      invalidate();
    } catch (err) {
      undo();
      invalidate();
      toast({ title: t("Failed to delete"), description: lockErrorMessage(err), variant: "destructive" });
    }
  };

  // The stat cards and the counts in the dropdown follow the Year picker: one year, or every year with "All Years".
  const yearEvents = useMemo(
    () => (fyFilter && fyFilter !== "all" ? events.filter((e) => isWithinFY(e.start_date, fyFilter)) : events),
    [events, fyFilter]
  );
  const handleExport = async () => {
    if (!checkFeature("excel_csv_export_enabled", "Excel Export")) return;
    setExporting(true);
    try {
      // Full transaction history (all types) is only needed for this export,
      // so it's fetched on demand instead of on every page load.
      const allTx = await base44.entities.FinancialTransaction.filter(
        { workspace_id: workspaceId, status: "ACTIVE" }, "-transaction_date", 5000
      );
      // Same workbook as Preferences → Import & Export, limited to the events shown here.
      const fyRecord = fyFilter !== "all" ? fiscalYears.find((fy) => fyRecordValue(fy) === fyFilter) : null;
      const res = await exportBusinessWorkbookXlsx(filtered, {
        ownerName: user?.full_name || "",
        businessName: workspace?.name || "",
        fyLabel: fyRecord ? fyRangeLabel(fyRecord) : "All Time",
        clientsMap: clients,
        teamMap,
        serviceMap,
        assignmentsByEvent,
        serviceAssignmentsByEvent,
        transactions: allTx || [],
        workPlural: term.workItemPlural,
        currency: workspace?.currency || "INR"
      });
      showExportToast(toast, res, `${res.count} ${term.workItemPlural.toLowerCase()}`);
    } catch (e) {
      toast({ title: t("Export failed"), description: e?.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const upcomingCount = yearEvents.filter((e) => isUpcomingDate(e.start_date) && e.status !== "completed" && e.status !== "cancelled").length;
  const completedCount = yearEvents.filter((e) => e.status === "completed").length;
  const inProgressCount = yearEvents.filter((e) => e.status === "in-progress").length;
  const todayCount = yearEvents.filter((e) => e.status !== "completed" && e.status !== "cancelled" && isToday(nextEventDate(e))).length;
  const weekCount = yearEvents.filter((e) => e.status !== "completed" && e.status !== "cancelled" && isThisWeek(nextEventDate(e))).length;
  const pastCount = yearEvents.filter((e) => isPastDate(e.start_date) || e.status === "completed").length;
  const cancelledCount = yearEvents.filter((e) => e.status === "cancelled").length;
  const typeCounts = useMemo(() => {
    const counts = {};
    for (const e of yearEvents) {
      if (!e.event_type) continue;
      const key = e.event_type.toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [dayKey, yearEvents]);

  const gate = useSkeletonGate(isLoading, !!data);
  if (gate.skeleton) return <EventsPageSkeleton />;
  if (gate.noData && !error) return <OfflineNoData online={gate.online} />;

  if (error && !data) {
    return (
      <div className="p-4 sm:p-6 space-y-4">
        <PageHeader eyebrow={t("Schedule")} title={term.workItemPlural} subtitle={t("Manage your bookings and schedule.")} />
        <RetryState onRetry={() => queryClient.invalidateQueries({ queryKey: ["events", workspaceId] })} />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageHeader eyebrow={t("Schedule")} title={term.workItemPlural} subtitle={t("Manage your bookings and schedule.")}>
        <Button variant="outline" size="sm" aria-label={t("Export")} onClick={handleExport} disabled={filtered.length === 0 || exporting}>
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t("Export")}</span>
        </Button>
        <Button onClick={openNew} className="max-lg:hidden" data-tour="page-add">
          <Plus className="w-4 h-4" />
          <span>{term.addWorkItemLabel}</span>
        </Button>
      </PageHeader>

      {/* Stats: short labels, the page title already says what they count (and long ones were cut off on small phones). */}
      <StaggerList id="events-stats" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* All four cards follow the Year picker (one financial year, or every year with "All Years"). */}
        <StaggerItem><StatCard label={t("Total")} value={yearEvents.length} icon={CalendarDays} tone="primary" /></StaggerItem>
        <StaggerItem><StatCard label={t("Active")} value={upcomingCount} icon={Clock} tone="info" /></StaggerItem>
        <StaggerItem><StatCard label={t("In Progress")} value={inProgressCount} icon={Activity} tone="warning" /></StaggerItem>
        <StaggerItem><StatCard label={t("Completed")} value={completedCount} icon={CheckCircle2} tone="success" /></StaggerItem>
      </StaggerList>

      <FYRolloverBanner />
      <ReminderBanner
        events={reminderEvents}
        outsideItems={outsideReminders}
        onOutsideClick={() => navigate("/outside-work")}
        onEventClick={openEvent}
        eventDueInfo={eventDueInfo}
        dueReminders={dueReminders.items.map((d) => ({ ...d, teamServiceDue: pendingTeamDue.has(d.id) ? pendingTeamDue.get(d.id) : (teamServiceDueByEvent[d.id] || 0) }))}
        crossFYList={crossFYList}
        pendingEvents={pendingInFY}
        currency={currency}
        onSwitchToFY={(v) => setFyFilter(v)}
        onSwitchToAllYears={() => setFyFilter("all")}
        workspaceId={workspaceId}
        ready={!!payoutData && duesKnown}
        clientNameOf={clientName}
      />
      {/* Work from others: the next jobs other businesses booked you for (off: switch on the Work from others page). */}
      <OutsideEventsSection />
      {!error && (
        <SetupChecklistBanner />
      )}
      <SetupWelcomeSheet />
      <UpgradeBanner used={events.length} />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex items-center gap-2 sm:contents">
          <SearchInput
            data-tour="page-search"
            placeholder={term.searchPlaceholder}
            className="flex-1 min-w-0 sm:flex-none sm:w-80 sm:shrink-0"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 sm:ml-auto flex-wrap">
          <Select value={combinedFilter} onChange={(e) => setCombinedFilter(e.target.value)} onClear={combinedFilter !== "all" ? () => setCombinedFilter("all") : undefined} clearLabel={t("Clear")} className="flex-1 min-w-[160px] sm:flex-none">
            {/* Just "All (n)": short for every kind of business, so the count always shows. */}
            <option value="all">{t("All")} ({yearEvents.length})</option>
            <optgroup label={t("Sort")}>
              <option value="today">{t("Today")} ({todayCount})</option>
              <option value="week">{t("This Week")} ({weekCount})</option>
              <option value="upcoming">{t("Upcoming")} ({upcomingCount})</option>
              <option value="past">{t("Past")} ({pastCount})</option>
              <option value="completed">{t("Completed")} ({completedCount})</option>
              <option value="in-progress">{t("In Progress")} ({inProgressCount})</option>
              <option value="cancelled">{t("Cancelled")} ({cancelledCount})</option>
              <option value="sort:name-asc">{t("Name A–Z")}</option>
              <option value="sort:id-asc">{t("By ID")}</option>
            </optgroup>
            {eventTypeOptions.length > 0 && (
              <optgroup label={t("Filter")}>
                {eventTypeOptions.map((et) => (
                  <option key={et} value={`type:${et}`}>{et} ({typeCounts[et.toLowerCase()] || 0})</option>
                ))}
              </optgroup>
            )}
          </Select>
          <Select value={fyFilter} onChange={(e) => setFyFilter(e.target.value)} onClear={fyFilter !== (currentFY ? fyRecordValue(currentFY) : "all") ? () => setFyFilter(currentFY ? fyRecordValue(currentFY) : "all") : undefined} clearLabel={t("Clear")} className="flex-1 min-w-[110px] sm:flex-none">
            <option value="all">{t("All Years")}</option>
            {fiscalYears.map((fy) => (
              <option key={fy.id} value={fyRecordValue(fy)}>
                {fyDisplayLabel(fy)}{currentFY && fy.id === currentFY.id ? " *" : ""}
              </option>
            ))}
            {/* A year picked from "Also found in other years" (or a reminder) that has no FY record yet. */}
            {fyFilter !== "all" && !fiscalYears.some((fy) => fyRecordValue(fy) === fyFilter) && (
              <option value={fyFilter}>FY {fyFilter}</option>
            )}
          </Select>
        </div>
      </div>

      {error && !(data && isConnectionError(error)) && (
        <div className="text-sm text-destructive bg-destructive/5 border border-destructive/20 rounded-md px-3 py-2">
          {error?.message || `${t("Failed to load")} ${term.workItemPlural.toLowerCase()}.`}
        </div>
      )}

      {/* Content */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-4">
        <div className="min-w-0 space-y-4">
        <EventsTable
          flat={combinedFilter.startsWith("sort:")}
          workspaceId={workspaceId}
          events={filtered}
          clients={clients}
          teamMap={teamMap}
          serviceMap={serviceMap}
          assignmentsByEvent={assignmentsByEvent}
          receiptsByEvent={receiptsByEvent}
          addonsByEvent={addonsByEvent}
          serviceAssignmentsByEvent={serviceAssignmentsByEvent}
          payoutPaid={payoutData}
          currency={currency}
          loading={isLoading}
          onEventClick={openEvent}
          onEditEvent={openEdit}
          onDeleteEvent={deleteEvent}
          onAdd={openNew}
          canAdd
          term={term}
          emptySearch={query.trim() ? {
            title: t("No matches in this year"),
            description: otherYearMatches.length > 0 ? t("See the matches from other years below.") : t("Try another word, or pick All Years."),
          } : null}
        />
        {otherYearMatches.length > 0 && !isLoading && (
          <OtherYearMatches
            items={otherYearMatches}
            yearLabel={(v) => `FY ${v}`}
            clientName={clientName}
            onOpen={openEvent}
            onShowYear={(v) => setFyFilter(v)}
            title={t("Also found in other years")}
            showLabel={t("Show this year")}
          />
        )}
        </div>
        <EventsRightPanel events={events} onEventClick={openEvent} term={term} />
      </div>

      <EventForm
        open={showForm}
        onClose={() => { setShowForm(false); setEditingEvent(null); }}
        onSaved={() => { setShowForm(false); setEditingEvent(null); queryClient.invalidateQueries({ queryKey: ["events", workspaceId] }); }}
        event={editingEvent}
        workspaceId={workspaceId}
        workspace={workspace}
        term={term}
        currency={currency}
      />

      <PlanLimitDialog
        open={showPlanLimit}
        onClose={() => setShowPlanLimit(false)}
        resource={(term.workItemPlural || "events").toLowerCase()}
        currentUsage={usage?.events || 0}
        limit={plan?.limits?.max_events || 0}
      />

      {FeatureGateDialog}
    </div>
  );
}
// "Also found in other years": search matches outside the selected financial year, grouped by year, each with a
// button to switch the list to that year.
function OtherYearMatches({ items, yearLabel, clientName, onOpen, onShowYear, title, showLabel }) {
  const groups = [];
  const byYear = new Map();
  for (const e of items) {
    const v = fyForDate(e.start_date) || "";
    if (!byYear.has(v)) { const g = { value: v, events: [] }; byYear.set(v, g); groups.push(g); }
    byYear.get(v).events.push(e);
  }
  return (
    <div className="bg-card border border-border rounded-[15px] p-4">
      <div className="flex items-center gap-2 mb-3">
        <History className="w-4 h-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="text-xs text-muted-foreground">({items.length})</span>
      </div>
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.value || "none"}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded bg-primary/10 text-primary">{g.value ? yearLabel(g.value) : "—"}</span>
              {g.value && (
                <button type="button" onClick={() => onShowYear(g.value)} className="text-xs font-medium text-primary hover:underline">
                  {showLabel}
                </button>
              )}
            </div>
            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {g.events.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => onOpen(e)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/40 transition-colors focus:outline-none focus-visible:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-foreground truncate">{e.title}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {[e.start_date ? formatDate(e.start_date) : "", clientName(e.client_id), e.venue].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

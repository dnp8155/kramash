import { useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useAuth } from "@/lib/AuthContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { useT } from "@/hooks/useT";
import { getAppLanguage, DATE_LOCALES } from "@/lib/i18n";
import { base44 } from "@/api/base44Client";
import { loadTransactions, activeTransactions, memberPaidTotal } from "@/lib/financeService";
import { loadTeamMembers, loadAssignments, loadBlockDates, splitAvailability, isSelfMember } from "@/lib/teamService";
import { todayISO, nextEventDate, formatDate, workspaceNow } from "@/lib/dates";
import { formatMoney } from "@/utils/format";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { txInRange, eventInRange } from "@/lib/financialYearService";
import PageHeader from "@/components/common/PageHeader";
import StatCard from "@/components/common/StatCard";
import DashboardStatsSkeleton from "@/components/dashboard/DashboardStatsSkeleton";
import UpcomingEventsWidget from "@/components/dashboard/UpcomingEventsWidget";
import OutstandingDuesWidget from "@/components/dashboard/OutstandingDuesWidget";
import TeamAvailabilityWidget from "@/components/dashboard/TeamAvailabilityWidget";
import FiscalYearSelector from "@/components/dashboard/FiscalYearSelector";
import RevenueTrendChart from "@/components/dashboard/RevenueTrendChart";
import TeamWagesDueWidget from "@/components/dashboard/TeamWagesDueWidget";
import { staggeredAllSettledKeepCache as staggeredAllSettled, isConnectionError } from "@/lib/staggeredLoader";
import { usePartialErrorToast } from "@/hooks/usePartialErrorToast";
import RetryState from "@/components/common/RetryState";
import { CalendarDays, AlertCircle, UserCheck, TrendingUp } from "lucide-react";
import { useToday } from "@/hooks/useToday";

const CLOCK_24H_KEY = "dashboard_clock_24h";

export default function Dashboard() {
  const dayKey = useToday(); // recalculates the lists below at the workspace's midnight
  const { workspaceId, workspace } = useWorkspace();
  const { user } = useAuth();
  const term = useBusinessTerminology();
  const t = useT();
  usePageTitle("Dashboard");
  const lang = getAppLanguage(user);
  const navigate = useNavigate();
  const currency = workspace?.currency || "INR";
  const { dateRange } = useFinancialYear();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", workspaceId],
    queryFn: async () => {
      const results = await staggeredAllSettled(
        [
          () => base44.entities.Event.filter({ workspace_id: workspaceId }, "start_date", 500),
          () => loadTransactions(workspaceId),
          () => loadTeamMembers(workspaceId),
          () => loadAssignments(workspaceId),
          () => base44.entities.Client.filter({ workspace_id: workspaceId }, "name", 500),
          () => loadBlockDates(workspaceId)
        ],
        { waveSize: 3, waveDelay: 200 }
      );
      const [evR, txR, memR, asgR, clR, bdR] = results;
      // Events failed (weak signal): keep the saved dashboard rather than an empty one. Any other list that
      // failed keeps its saved copy too, so nothing blanks out.
      if (evR.status === "rejected") throw evR.reason;
      const prev = queryClient.getQueryData(["dashboard", workspaceId]);
      // No connection and nothing saved: dues would all look unpaid, so keep waiting instead. (Any other failure, like a
      // rate limit, still shows the dashboard with the "some data didn't load" notice, as before.)
      if (txR.status === "rejected" && !prev?.transactions && isConnectionError(txR.reason)) throw txR.reason;
      const pick = (r, key) => (r.status === "fulfilled" ? r.value : (prev?.[key] || []));
      return {
        events: evR.value || [],
        transactions: pick(txR, "transactions"),
        members: pick(memR, "members"),
        assignments: pick(asgR, "assignments"),
        clients: pick(clR, "clients"),
        blockDates: pick(bdR, "blockDates"),
        partialError: results.some((r) => r.status === "rejected")
      };
    },
    enabled: !!workspaceId,
    staleTime: 15 * 1000,
    placeholderData: (prev) => prev
  });

  const events = data?.events || [];
  const transactions = data?.transactions || [];
  const members = data?.members || [];
  const assignments = data?.assignments || [];
  const clients = data?.clients || [];
  const blockDates = data?.blockDates || [];
  const partialError = data?.partialError;

  const eventsById = useMemo(() => Object.fromEntries(events.map((e) => [e.id, e])), [events]);
  const clientsById = useMemo(() => Object.fromEntries(clients.map((c) => [c.id, c])), [clients]);

  // FY-scoped events — only events in the selected financial year
  const fyEvents = useMemo(() => events.filter((e) => eventInRange(e, dateRange)), [events, dateRange]);

  const stats = useMemo(() => {
    const upcoming = fyEvents
      .filter((e) => e.status !== "cancelled" && e.status !== "completed" && nextEventDate(e))
      // Soonest first by each event's next day still to come, so a multi-day one whose first day has passed is not dropped.
      .sort((a, b) => nextEventDate(a).localeCompare(nextEventDate(b)));

    const fyActiveTx = activeTransactions(transactions).filter((t) => txInRange(t, dateRange));
    // FY-scoped revenue (selected financial year)
    const fyRevenue = fyActiveTx
      .filter((t) => t.transaction_type === "CLIENT_RECEIPT")
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);

    // Outstanding: sum over non-cancelled FY events of max(0, contract_value - received)
    const receivedByEvent = {};
    for (const t of fyActiveTx) {
      if (t.transaction_type !== "CLIENT_RECEIPT") continue;
      receivedByEvent[t.event_id] = (receivedByEvent[t.event_id] || 0) + (Number(t.amount) || 0);
    }
    let outstanding = 0;
    const duesByClient = {};
    for (const e of fyEvents) {
      if (e.status === "cancelled" || e.settled) continue; // settled = owner closed its dues
      const received = receivedByEvent[e.id] || 0;
      const due = Math.max(0, (Number(e.contract_value) || 0) - received);
      if (due > 0) {
        outstanding += due;
        if (e.client_id) duesByClient[e.client_id] = (duesByClient[e.client_id] || 0) + due;
      }
    }
    const topDues = Object.entries(duesByClient)
      .map(([cid, due]) => ({ client: clientsById[cid], due }))
      .filter((d) => d.client)
      .sort((a, b) => b.due - a.due)
      .slice(0, 5);

    const activeMembers = members.filter((m) => m.status === "active").length;

    return { upcoming, fyRevenue, outstanding, topDues, activeMembers };
  }, [dayKey, fyEvents, transactions, members, clientsById, dateRange]);

  // 6-month revenue trend ending at min(today, FY end)
  const trendData = useMemo(() => {
    const activeTx = activeTransactions(transactions);
    const fyEnd = dateRange?.endDate;
    const todayStr = todayISO();
    const endRef = fyEnd && fyEnd < todayStr ? fyEnd : todayStr;
    const end = new Date(endRef + "T00:00:00");
    const buckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      buckets.push({ key, month: label, received: 0, paid: 0 });
    }
    const byKey = Object.fromEntries(buckets.map((b) => [b.key, b]));
    for (const t of activeTx) {
      const k = (t.transaction_date || "").slice(0, 7);
      if (!byKey[k]) continue;
      const amount = Number(t.amount) || 0;
      if (t.transaction_type === "CLIENT_RECEIPT") byKey[k].received += amount;
      // Paid = team payments + business expenses (same definition as Financials).
      else if (t.transaction_type === "TEAM_PAYMENT" || t.transaction_type === "BUSINESS_EXPENSE") byKey[k].paid += amount;
    }
    return buckets;
  }, [dayKey, transactions, dateRange]);

  // Team wages due: agreed (assignments) minus paid (TEAM_PAYMENT) per member — FY-scoped
  const wagesDue = useMemo(() => {
    // Settled events are left out of both sides (agreed and paid) so the remaining figures still add up.
    const settledEventIds = new Set(fyEvents.filter((e) => e.settled).map((e) => e.id));
    const fyActiveTx = activeTransactions(transactions).filter((t) => txInRange(t, dateRange) && !settledEventIds.has(t.event_id));
    const fyEventIds = new Set(fyEvents.filter((e) => !e.settled).map((e) => e.id));
    const activeAssignments = (assignments || []).filter(
      (a) => a.assignment_status !== "removed" && fyEventIds.has(a.event_id)
    );
    const agreedByMember = {};
    for (const a of activeAssignments) {
      agreedByMember[a.team_member_id] = (agreedByMember[a.team_member_id] || 0) + (Number(a.agreed_rate) || 0);
    }
    const dues = [];
    let totalDue = 0;
    for (const m of members) {
      if (m.status === "inactive") continue;
      // SELF (workspace owner) is not an external payable liability — exclude from wages due.
      if (isSelfMember(m)) continue;
      const agreed = agreedByMember[m.id] || 0;
      if (agreed <= 0) continue;
      const paid = memberPaidTotal(fyActiveTx, m.id);
      const due = Math.max(0, agreed - paid);
      if (due > 0) {
        dues.push({ member: m, due });
        totalDue += due;
      }
    }
    dues.sort((a, b) => b.due - a.due);
    return { dues, totalDue };
  }, [assignments, members, fyEvents, transactions, dateRange]);

  const todayAvail = useMemo(() => {
    const today = todayISO();
    return splitAvailability(members, today, assignments, eventsById, blockDates);
  }, [dayKey, members, assignments, eventsById, blockDates]);

  const greeting = t((() => {
    const h = workspaceNow().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })());
  // The date and time live in their own small component, so only that text redraws when the minute changes
  // (it used to re-render the whole dashboard every second).
  const clockSubtitle = <DashboardClock lang={lang} tz={workspace?.timezone || "Asia/Kolkata"} />;

  usePartialErrorToast(partialError, error, !!data, () => queryClient.invalidateQueries({ queryKey: ["dashboard", workspaceId] }));

  if (error && !data) {
    return (
      <div className="p-4 sm:p-6 space-y-6">
        <PageHeader
          eyebrow={t("Overview")}
          title={`${greeting}, ${user?.full_name?.split(" ")[0] || t("there")}`}
          subtitle={clockSubtitle}
        />
        <RetryState onRetry={() => queryClient.invalidateQueries({ queryKey: ["dashboard", workspaceId] })} />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <PageHeader
        eyebrow={t("Overview")}
        title={`${greeting}, ${user?.full_name?.split(" ")[0] || t("there")}`}
        subtitle={clockSubtitle}
      >
        <FiscalYearSelector />
      </PageHeader>

      {/* Stat cards */}
      {isLoading ? (
        <DashboardStatsSkeleton />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4" data-tour="dash-stats">
          <StatCard
            label={t(`Upcoming ${term.workItemPlural}`)}
            value={stats.upcoming.length}
            icon={CalendarDays}
            tone="primary"
            sub={stats.upcoming[0] ? `${t("Next:")} ${formatDate(nextEventDate(stats.upcoming[0]))}` : t("Nothing scheduled")}
          />
          <StatCard
            label={t("Revenue")}
            value={stats.fyRevenue}
            format={(v) => formatMoney(v, currency)}
            icon={TrendingUp}
            tone="success"
            sub={t(dateRange?.label)}
          />
          <StatCard
            label={t("Outstanding dues")}
            value={stats.outstanding}
            format={(v) => formatMoney(v, currency)}
            icon={AlertCircle}
            tone="warning"
            sub={stats.topDues.length > 0 ? `${stats.topDues.length} ${t("clients with dues")}` : t("All settled")}
          />
          <StatCard
            label={t("Active team")}
            value={stats.activeMembers}
            icon={UserCheck}
            tone="info"
            sub={`${todayAvail.available.length} ${t("free today")}`}
          />
        </div>
      )}

      {/* Revenue trend + Team wages due */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <RevenueTrendChart
            data={trendData}
            currency={currency}
            isLoading={isLoading}
          />
        </div>
        <div>
          <TeamWagesDueWidget
            dues={wagesDue.dues}
            totalDue={wagesDue.totalDue}
            currency={currency}
            isLoading={isLoading}
            onSeeAll={() => navigate("/team")}
          />
        </div>
      </div>

      {/* Upcoming events + Team availability */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2" data-tour="dash-upcoming">
          <UpcomingEventsWidget
            events={stats.upcoming}
            clientsById={clientsById}
            currency={currency}
            isLoading={isLoading}
            onEventClick={(e) => navigate(`/events/${e.id}`)}
            onSeeAll={() => navigate("/events")}
            workItemLabel={term.workItemPlural}
          />
        </div>
        <div>
          <TeamAvailabilityWidget
            avail={todayAvail}
            isLoading={isLoading}
            onSeeAll={() => navigate("/team")}
          />
        </div>
      </div>

      {/* Outstanding dues */}
      <OutstandingDuesWidget
        dues={stats.topDues}
        currency={currency}
        isLoading={isLoading}
        onClientClick={(c) => navigate(`/clients/${c.id}`)}
        onSeeAll={() => navigate("/financial")}
      />
    </div>
  );
}
// "Friday, 13 Nov 2026 · 10:42 AM" under the greeting. Ticks once a minute, on the minute. Tap the time to flip between
// 12-hour and 24-hour; the choice is remembered on this device.
function DashboardClock({ lang, tz }) {
  const t = useT();
  const [clock24, setClock24] = useState(() => {
    try { return localStorage.getItem(CLOCK_24H_KEY) === "1"; } catch { return false; }
  });
  const toggleClock = () => {
    setClock24((v) => {
      const next = !v;
      try { localStorage.setItem(CLOCK_24H_KEY, next ? "1" : "0"); } catch { /* noop */ }
      return next;
    });
  };
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer;
    const tick = () => {
      setNow(new Date());
      timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    };
    timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    // Coming back to the app after a while: show the right time straight away.
    const onVisible = () => { if (document.visibilityState === "visible") setNow(new Date()); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  const dateLocale = DATE_LOCALES[lang] || DATE_LOCALES.en;
  const weekdayStr = new Intl.DateTimeFormat(dateLocale, { weekday: "long", timeZone: tz }).format(now);
  const dateStr = `${weekdayStr}, ${formatDate(new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(now))}`;
  const timeStr = new Intl.DateTimeFormat(dateLocale, {
    hour: "2-digit", minute: "2-digit", hourCycle: clock24 ? "h23" : "h12", timeZone: tz
  }).format(now);
  return (
    <>
      {dateStr} ·{" "}
      <button
        type="button"
        onClick={toggleClock}
        className="cursor-default tabular-nums"
        aria-label={clock24 ? t("Switch to 12-hour time") : t("Switch to 24-hour time")}
      >
        {timeStr}
      </button>
    </>
  );
}

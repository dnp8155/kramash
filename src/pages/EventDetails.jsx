import { useState, useEffect, useMemo, useRef } from "react";
import { isArchivedClient } from "@/lib/personHistory";
import ArchivedTag from "@/components/common/ArchivedTag";
import LimitNotice, { hitLimit } from "@/components/common/LimitNotice";
import AnimatedHeight from "@/components/common/AnimatedHeight";
import DateChip from "@/components/common/DateChip";
import { useStayAtTopOnLoad } from "@/hooks/useStayAtTopOnLoad";
import SendMessageDialog from "@/components/messaging/SendMessageDialog";
import { buildValues } from "@/lib/messageTemplates";
import { invoiceBalance } from "@/lib/invoiceService";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listEventMessages } from "@/lib/messageLogService";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import Card from "@/components/common/Card";
import Button from "@/components/common/Button";
import EventDetailsSkeleton from "@/components/events/EventDetailsSkeleton";
import EmptyState from "@/components/common/EmptyState";
import DetailErrorState from "@/components/common/DetailErrorState";
import EventForm from "@/components/events/EventForm";
import EventAssignmentCard from "@/components/events/EventAssignmentCard";
import EventServicesTab from "@/components/events/EventServicesTab";
import EventDateView, { EventViewToggle, useEventViewMode } from "@/components/events/EventDateView";
import { quotationDayTitles, effectiveDayTitle, effectiveDayTime, formatTimeRange } from "@/lib/daySchedule";
import { resolvePlaces, placeOn } from "@/lib/eventPlace";
import EventActivityTab from "@/components/events/EventActivityTab";
import EventFinancialsTab from "@/components/events/EventFinancialsTab";
import EventPaymentsTab from "@/components/events/EventPaymentsTab";
import AnimatedMoney from "@/components/common/AnimatedMoney";
import FinancialSummaryCards from "@/components/events/FinancialSummaryCards";
import TeamBookingBySide from "@/components/events/TeamBookingBySide";
import AssignTeamDialog from "@/components/team/AssignTeamDialog";
import EditTeamAssignmentDialog from "@/components/team/EditTeamAssignmentDialog";
import AssignServiceDialog from "@/components/events/AssignServiceDialog";
import { useQuickAdd } from "@/components/common/QuickAdd";
import EventStorageTab from "@/components/events/EventStorageTab";
import { lockErrorMessage } from "@/lib/transactionLock";
import EditServiceAssignmentDialog from "@/components/events/EditServiceAssignmentDialog";
import RecordServicePaymentDialog from "@/components/events/RecordServicePaymentDialog";
import RecordPaymentDialog from "@/components/financial/RecordPaymentDialog";
import RecordExpenseDialog from "@/components/financial/RecordExpenseDialog";
import EventShareDialog from "@/components/events/EventShareDialog";
import ShareAssignmentTextDialog from "@/components/events/ShareAssignmentTextDialog";
import EventMilestonesTab from "@/components/events/EventMilestonesTab";
import EventNotesTab from "@/components/events/EventNotesTab";
import EventTrackTab, { deliverablesQuery } from "@/components/events/EventTrackTab";
import { loadServiceProviders } from "@/lib/serviceProviderService";
import { openRoleSlots } from "@/lib/openRoleSlots";
import { quotationSyncGaps, applyReplacementToQuotation, filledRoleSuggestions, applyFilledRoleToQuotation } from "@/lib/quotationSyncGaps";
import { latestRevisionsOnly } from "@/lib/eventQuotations";
import QuotationSyncGapsCard from "@/components/events/QuotationSyncGapsCard";
import { syncNotifications } from "@/lib/notificationService";
import SettledBadge from "@/components/common/SettledBadge";
import { useToast } from "@/components/ui/use-toast";
import { usePageTitle } from "@/hooks/usePageTitle";
import { currentFY, fyRange, fyForDate, formatEventDate, formatEventDates, formatAssignmentDates, formatDatesList, isEventFinished, eventDayList, isAssignedToDate } from "@/lib/dates";
import { formatMoney } from "@/utils/format";
import { eventFinancialSummary, loadExpenseCategories, assignmentPaid, serviceAssignmentPaid, eventPayoutsPending } from "@/lib/financeService";
import {
  ArrowLeft, Pencil, FileText, MapPin, Phone, Plus, Users,
  CalendarPlus, Share2, Trash2, ClipboardList, AlertTriangle, CheckCheck, RotateCcw, Mail, MessageCircle, Copy
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { useDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { invalidateEntities, upsertOptimistic, upsertSortedByName } from "@/lib/queryInvalidation";
import { fetchEventPage, fetchEventContext } from "@/lib/oneCall";
import EventTypeBadge from "@/components/common/EventTypeBadge";
import PaymentDot from "@/components/common/PaymentDot";
import TabTransition from "@/components/common/TabTransition";
import { useT } from "@/hooks/useT";
import { askConfirm } from "@/lib/confirmDialog";

export default function EventDetails() {
  const { id } = useParams();
  const { workspaceId, workspace } = useWorkspace();
  const navigate = useNavigate();
  const { toast } = useToast();
  const term = useBusinessTerminology();
  const prefs = useDisplayPreferences();
  const t = useT();

  const [showForm, setShowForm] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  // Opened from a "No member selected" card: the dialog starts with that role and its open dates picked.
  const [assignPreset, setAssignPreset] = useState(null);
  const [showClientPayment, setShowClientPayment] = useState(false);
  const [showExpense, setShowExpense] = useState(false);
  const [teamPayAssignment, setTeamPayAssignment] = useState(null);
  const [showServiceAssign, setShowServiceAssign] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [editingServiceAssignment, setEditingServiceAssignment] = useState(null);
  const [servicePayAssignment, setServicePayAssignment] = useState(null);
  const [showShare, setShowShare] = useState(false);
  const [shareText, setShareText] = useState(null);
  const [tab, setTab] = useState("Team");
  // Switching tabs must not make the page jump: keep the old tab's height until the new one has loaded, and
  // if the person was scrolled far down, bring the tab bar back into view instead of leaving them mid-air.
  const tabBarRef = useRef(null);
  const tabContentRef = useRef(null);
  const holdTimer = useRef(null);
  const [holdHeight, setHoldHeight] = useState(0);
  const changeTab = (next) => {
    if (next === tab) return;
    // Measure the tab itself, not the wrapper: the wrapper still carries the last hold, so quick taps ratcheted it up.
    const panel = tabContentRef.current?.firstElementChild;
    if (panel) setHoldHeight(panel.offsetHeight);
    clearTimeout(holdTimer.current);
    // After the new tab settles, shrink the hold only to what's needed to fill the screen below the tab bar, never to 0:
    // a short tab (or one still loading) would otherwise clamp the scroll and drop the page almost a second after the tap.
    holdTimer.current = setTimeout(() => {
      const main = document.querySelector("main");
      const box = tabContentRef.current;
      if (!main || !box) { setHoldHeight(0); return; }
      const fill = Math.ceil(main.getBoundingClientRect().bottom - box.getBoundingClientRect().top);
      setHoldHeight(fill > 0 ? fill : 0);
    }, 900);
    setTab(next);
    requestAnimationFrame(() => {
      const main = document.querySelector("main");
      const bar = tabBarRef.current;
      if (!main || !bar) return;
      const top = bar.getBoundingClientRect().top;
      if (top < 72) main.scrollBy({ top: top - 72, behavior: "instant" });
    });
  };
  useEffect(() => () => clearTimeout(holdTimer.current), []);
  // A WhatsApp message that came due: the notification opens the event with ?tab=Activity, and a banner shows on every tab.
  const readyMessages = useQuery({
    queryKey: ["message_log", workspaceId, id],
    queryFn: () => listEventMessages(workspaceId, id),
    enabled: !!workspaceId && !!id,
  }).data?.filter((m) => m.status === "ready") || [];
  const wantedTab = new URLSearchParams(window.location.search).get("tab");
  const queryClient = useQueryClient();

  useEffect(() => {
    const validTabs = [
      ...(prefs.showTeam ? ["Team"] : []),
      "Financials",
      ...(prefs.showServices ? ["Services"] : []),
      "Payments", "Milestones", ...(prefs.showTrackTab ? ["Track"] : []), "Notes", ...(prefs.showStorageTab ? ["Storage"] : []), "Activity",
    ];
    if (!validTabs.includes(tab)) { setTab("Financials"); }
  }, [prefs.showTeam, prefs.showServices, prefs.showStorageTab, prefs.showTrackTab]);

  // Opened with ?tab=…: from a notification (Activity holds the WhatsApp message, Milestones a payment due) or the Track button on the events list.
  useEffect(() => {
    if (wantedTab === "Activity") setTab("Activity");
    else if (wantedTab === "Milestones") setTab("Milestones"); // a "Payment due" notification
    else if (wantedTab === "Track" && prefs.showTrackTab) setTab("Track");
  }, [wantedTab, id, prefs.showTrackTab]);

  // The page opens as soon as THIS event's own data is in. Workspace-wide data (everyone's bookings, other
  // events, blocked dates) is only needed for clash warnings, so it loads right after, in a second query.
  const { data, isLoading, error } = useQuery({
    queryKey: ["event", id, workspaceId],
    queryFn: async () => {
      // One call for the whole page (0083_one_call_reads.sql); the separate requests below are the fallback.
      const one = await fetchEventPage(workspaceId, id);
      if (one) {
        if (!one.event) return { notFound: true };
        return {
          notFound: false, event: one.event, client: one.client,
          assignments: one.assignments, serviceAssignments: one.service_assignments, transactions: one.transactions,
          members: one.members, roles: one.roles, services: one.services, serviceProviders: one.service_providers,
          categories: one.categories, quotations: one.quotations, invoices: one.invoices, jobSheet: one.job_sheet
        };
      }
      const evPromise = base44.entities.Event.get(id);
      const [evRes, ...results] = await Promise.allSettled([
        evPromise,
        evPromise.then((ev) => ev?.client_id ? base44.entities.Client.get(ev.client_id).catch(() => null) : null),
        base44.entities.EventTeamAssignment.filter({ workspace_id: workspaceId, event_id: id }, "-created_date", 500),
        base44.entities.EventServiceAssignment.filter({ workspace_id: workspaceId, event_id: id }, "-created_date", 500),
        base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, event_id: id }, "-transaction_date", 500),
        base44.entities.TeamMember.filter({ workspace_id: workspaceId }, "name", 500),
        base44.entities.TeamRole.filter({ workspace_id: workspaceId }, "name", 200),
        base44.entities.Service.filter({ workspace_id: workspaceId }, "name", 500),
        loadServiceProviders(workspaceId),
        loadExpenseCategories(workspaceId),
        base44.entities.Quotation.filter({ workspace_id: workspaceId, event_id: id }, "-quotation_date", 200),
        base44.entities.Invoice.filter({ workspace_id: workspaceId, event_id: id }, "-invoice_date", 200),
        base44.entities.JobSheet.filter({ workspace_id: workspaceId, event_id: id }, "-created_date", 1)
      ]);
      if (evRes.status === "rejected") throw evRes.reason;
      const ev = evRes.value;
      if (!ev || ev.workspace_id !== workspaceId) return { notFound: true };
      const val = (i, fallback) => results[i].status === "fulfilled" ? results[i].value : fallback;
      return {
        notFound: false, event: ev,
        client: val(0, null) && val(0, null).workspace_id === workspaceId ? val(0, null) : null,
        assignments: val(1, []) || [],
        serviceAssignments: val(2, []) || [],
        transactions: val(3, []) || [],
        members: val(4, []) || [], roles: val(5, []) || [],
        services: val(6, []) || [], serviceProviders: val(7, []) || [],
        categories: val(8, []) || [],
        quotations: val(9, []) || [], invoices: val(10, []) || [],
        jobSheet: (val(11, []) || [])[0] || null
      };
    },
    enabled: !!id && !!workspaceId
  });

  // Second stage: the rest of the workspace, for "also booked elsewhere" checks and the By date view.
  // Its key starts with the event's key, so every refresh of the event refreshes this too.
  const { data: ctx, isLoading: ctxLoading } = useQuery({
    queryKey: ["event", id, workspaceId, "context"],
    queryFn: async () => {
      // One call, which also fetches only the other events these bookings are on (not every event).
      const one = await fetchEventContext(workspaceId, id);
      if (one) {
        const evMap = {};
        one.other_events.forEach((e) => { evMap[e.id] = e; });
        return {
          assignments: one.assignments,
          dayAssignments: one.day_assignments,
          blockDates: one.block_dates,
          eventsById: evMap,
          truncated: hitLimit(one.assignments, one.day_assignments)
        };
      }
      const [asgR, dayR, blockR] = await Promise.allSettled([
        base44.entities.EventTeamAssignment.filter({ workspace_id: workspaceId }, "-created_date", 1000),
        base44.entities.EventDayAssignment.filter({ workspace_id: workspaceId }, "date", 1000),
        base44.entities.TeamBlockDate.filter({ workspace_id: workspaceId }, "-start_date", 500)
      ]);
      const asgns = asgR.status === "fulfilled" ? (asgR.value || []) : [];
      const otherEvIds = [...new Set(asgns.map((a) => a.event_id))].filter((eid) => eid !== id);
      const evMap = {};
      if (otherEvIds.length > 0) {
        try {
          const allEvents = await base44.entities.Event.filter({ workspace_id: workspaceId }, "-created_date", 1000);
          (allEvents || []).forEach((e) => { if (otherEvIds.includes(e.id)) evMap[e.id] = e; });
        } catch { /* clash details just stay blank */ }
      }
      return {
        assignments: asgns,
        dayAssignments: dayR.status === "fulfilled" ? (dayR.value || []) : [],
        blockDates: blockR.status === "fulfilled" ? (blockR.value || []) : [],
        eventsById: evMap,
        truncated: hitLimit(asgns, dayR.status === "fulfilled" ? dayR.value : [])
      };
    },
    enabled: !!data && !data.notFound
  });

  const event = data?.event || null;
  usePageTitle(event?.title || term.workItemSingular);
  const client = data?.client || null;
  // Load the Track items in the background, so the Track tab opens complete instead of growing after a moment.
  const trackOn = prefs.showTrackTab !== false;
  useEffect(() => {
    if (trackOn && event?.id && workspaceId) queryClient.prefetchQuery(deliverablesQuery(workspaceId, event.id));
  }, [trackOn, event?.id, workspaceId, queryClient]);
  const members = data?.members || [];
  const roles = data?.roles || [];
  // This event's own assignments come first (they carry instant updates); the rest fill in clash checks.
  const assignments = useMemo(() => {
    const own = data?.assignments || [];
    const seen = new Set(own.map((a) => a.id));
    return [...own, ...(ctx?.assignments || []).filter((a) => !seen.has(a.id))];
  }, [data?.assignments, ctx?.assignments]);
  const transactions = data?.transactions || [];
  // Expense names used before on this event, offered again when adding an expense.
  const expenseNameSuggestions = useMemo(
    () => [...new Set(transactions.filter((t) => t.transaction_type === "BUSINESS_EXPENSE" && t.expense_category_name_snapshot).map((t) => t.expense_category_name_snapshot))],
    [transactions]
  );
  const categories = data?.categories || [];
  const blockDates = ctx?.blockDates || [];
  const services = data?.services || [];
  const dayAssignments = ctx?.dayAssignments || [];
  const serviceAssignments = data?.serviceAssignments || [];
  const serviceProviders = data?.serviceProviders || [];
  const eventsById = useMemo(() => ({ ...(ctx?.eventsById || {}), ...(data?.event ? { [data.event.id]: data.event } : {}) }), [ctx?.eventsById, data?.event]);
  const quotations = data?.quotations || [];
  const invoices = data?.invoices || [];
  // Roles quoted without a person: shown on the Team tab as "no member selected" cards.

  // Every accepted quotation of this event (e.g. the main one plus a later add-on quotation). Open roles count
  // the lines of all of them; everything else (day titles, sync check, Track) keeps using the first one.
  // Newest revision of each quotation only (an older revision that wasn't cancelled must not count twice).
  const acceptedQuotations = useMemo(() => latestRevisionsOnly(quotations.filter((q) => q.status === "accepted")), [quotations]);
  // The main accepted quotation: the first one (in the usual order) that still counts, never a replaced revision.
  const acceptedQuotation = useMemo(
    () => quotations.find((q) => acceptedQuotations.some((a) => a.id === q.id)) || null,
    [quotations, acceptedQuotations]
  );
  const acceptedIds = acceptedQuotations.map((q) => q.id).sort().join(",");
  const { data: allAcceptedItems } = useQuery({
    queryKey: ["event-quotation-items", acceptedIds, workspaceId],
    queryFn: async () => {
      const lists = await Promise.all(acceptedQuotations.map((q) =>
        base44.entities.QuotationItem.filter({ workspace_id: workspaceId, quotation_id: q.id }, "sort_order", 500)
          .then((rows) => (rows || []).map((it) => ({ ...it, _quoteNumber: acceptedQuotations.length > 1 ? q.quotation_number || "" : "" })))
      ));
      return lists.flat();
    },
    enabled: acceptedQuotations.length > 0 && !!workspaceId
  });
  const quotationItems = useMemo(
    () => (allAcceptedItems && acceptedQuotation ? allAcceptedItems.filter((it) => it.quotation_id === acceptedQuotation.id) : undefined),
    [allAcceptedItems, acceptedQuotation]
  );
  const notFound = !!data?.notFound;
  const hasError = !!error && !data;

  // Several saves in quick succession share ONE refetch instead of firing one each.
  const loadTimer = useRef(null);
  const load = () => {
    clearTimeout(loadTimer.current);
    loadTimer.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["event", id, workspaceId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-events"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["financial"] });
      invalidateEntities(queryClient, ["EventTeamAssignment", "EventServiceAssignment", "EventDayAssignment", "FinancialTransaction"]);
    }, 300);
  };
  // Change the cached event data instantly; returns the old data so a failed save can put it back.
  const patchEventCache = (fn) => {
    const key = ["event", id, workspaceId];
    const prev = queryClient.getQueryData(key);
    if (prev) queryClient.setQueryData(key, fn(prev));
    return () => {
      if (prev) queryClient.setQueryData(key, prev);
      queryClient.invalidateQueries({ queryKey: key });
    };
  };

  // Add a missing team member / service from inside the assign dialogs; load() refreshes their lists.
  // A member, role or service added from this page shows in its dropdown at once (no wait for the
  // full event reload), and a new member is picked in the Assign dialog straight away.
  const [justAddedMemberId, setJustAddedMemberId] = useState("");
  const [justAddedServiceId, setJustAddedServiceId] = useState("");
  const quickAdd = useQuickAdd({
    // opts.optimistic: a service shown before the server confirms it (its id is fixed up front).
    onChanged: (kind, saved, opts) => {
      const field = { team: "members", role: "roles", service: "services" }[kind];
      if (field && saved?.id) {
        queryClient.setQueryData(["event", id, workspaceId], (old) => {
          if (!old || !Array.isArray(old[field])) return old;
          return { ...old, [field]: upsertSortedByName(old[field], saved) };
        });
        if (kind === "team") setJustAddedMemberId(saved.id);
        if (kind === "service" && !opts?.optimistic) setJustAddedServiceId(saved.id); // pick once it really exists
      }
      if (!opts?.optimistic) load();
    }
  });

  // Show a just-saved assignment immediately; the background refetch in load()
  // then replaces it with the authoritative rows.
  const showSavedInCache = (field, saved, opts) => {
    if (saved?.id) {
      upsertOptimistic(queryClient, ["event", id, workspaceId], saved,
        (d) => d?.[field], (d, list) => ({ ...d, [field]: list }));
    }
    if (!opts?.silent) load();
  };
  const onTeamAssigned = (saved, opts) => showSavedInCache("assignments", saved, opts);
  const onServiceAssigned = (saved, opts) => showSavedInCache("serviceAssignments", saved, opts);
  const onServiceEdited = (saved, opts) => showSavedInCache("serviceAssignments", saved, opts);
  const onPaymentSaved = (saved) => showSavedInCache("transactions", saved);
  const onEventSaved = (saved) => {
    if (saved?.id) patchEventCache((d) => ({ ...d, event: { ...d.event, ...saved } }));
    load();
  };

  const eventAssignments = useMemo(
    () => assignments.filter((a) => a.event_id === id && a.assignment_status !== "removed"),
    [assignments, id]
  );

  // By member (cards) or By date, one at a time. The switch is always there, even for a single-day event.
  const [viewMode, setViewMode] = useEventViewMode();
  const eventDays = eventDayList(event);
  const dateMode = viewMode === "date" && eventDays.length > 0;
  // The title given to each date in the accepted quotation; shown on the day plan until a title is typed there.
  const quoteTitles = useMemo(() => quotationDayTitles(quotationItems || []), [quotationItems]);
  const dateView = (kind, extra) => (
    <EventDateView
      kind={kind}
      event={event}
      dates={eventDays}
      workspaceId={workspaceId}
      eventAssignments={eventAssignments}
      allAssignments={assignments}
      eventsById={eventsById}
      membersById={membersById}
      serviceAssignments={serviceAssignments}
      services={services}
      dayAssignments={dayAssignments}
      quoteTitles={quoteTitles}
      jobSheet={data?.jobSheet || null}
      transactions={transactions}
      contractValue={fin.contractValue}
      onChanged={load}
      onEditMember={(a) => setEditingAssignment(a)}
      onEditService={(a) => setEditingServiceAssignment(a)}
      {...extra}
    />
  );
  const topOfTab = () => (eventDays.length > 0 ? <EventViewToggle value={viewMode} onChange={setViewMode} /> : null);

  const emptyRoleSlots = useMemo(
    () => openRoleSlots(allAcceptedItems, eventAssignments, event),
    [allAcceptedItems, eventAssignments, event]
  );

  // Roles quoted without a person that someone added on this event now fills (all accepted quotations).
  const filledRoles = useMemo(
    () => (allAcceptedItems ? filledRoleSuggestions(allAcceptedItems, eventAssignments, { event, memberName: (mid) => members.find((x) => x.id === mid)?.name || "" }) : []),
    [allAcceptedItems, eventAssignments, event, members]
  );
  // Only meaningful once the accepted quotation's lines have loaded.
  const syncGapsBase = useMemo(
    () => (acceptedQuotation && quotationItems ? quotationSyncGaps(quotationItems, eventAssignments, serviceAssignments.filter((a) => a.event_id === id), { memberName: (mid) => members.find((x) => x.id === mid)?.name || "", eventDates: event?.event_dates?.length ? event.event_dates : [event?.start_date].filter(Boolean) }) : null),
    [acceptedQuotation, quotationItems, eventAssignments, serviceAssignments, id, members, event]
  );
  const syncGaps = useMemo(() => {
    if (!syncGapsBase) return null;
    const replacing = new Set((syncGapsBase.replacements || []).map((r) => r.toId));
    const filled = filledRoles.filter((x) => !replacing.has(x.memberId));
    return { ...syncGapsBase, filled, total: syncGapsBase.total + filled.length };
  }, [syncGapsBase, filledRoles]);

  const membersById = useMemo(() => {
    const m = {}; members.forEach((x) => { m[x.id] = x; }); return m;
  }, [members]);

  const fin = useMemo(
    () => eventFinancialSummary(event, transactions, eventAssignments, serviceAssignments),
    [event, transactions, eventAssignments, serviceAssignments]
  );
  const currency = workspace?.currency || "INR";

  const teamTotalRate = fin.teamAgreed;
  // The owner's own share counts as paid once the client has paid in full (it is never paid out separately).
  const ownerShareCleared = fin.contractValue > 0 && fin.pending <= 0;
  const selfTeamRate = ownerShareCleared
    ? eventAssignments.filter((a) => a.assignment_status !== "removed" && membersById[a.team_member_id]?.is_self).reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0)
    : 0;
  const teamTotalPaid = fin.teamPaid + selfTeamRate;
  const teamTotalRemaining = Math.max(0, fin.teamAgreed - teamTotalPaid);

  const costOverrun = useMemo(() => {
    const contractValue = Number(event?.contract_value) || 0;
    if (contractValue <= 0) return null;
    const teamCost = eventAssignments.reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0);
    const serviceCost = serviceAssignments.filter((a) => a.assignment_status !== "removed" && !a.is_addon).reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0);
    const combined = teamCost + serviceCost;
    if (combined <= contractValue) return null;
    return { combined, contractValue, overrun: combined - contractValue };
  }, [event, eventAssignments, serviceAssignments]);

  const hasDateMismatch = useMemo(() => {
    if (!eventAssignments || eventAssignments.length === 0) return false;
    const allDates = (event?.event_dates?.length ? event.event_dates : [event?.start_date]).filter(Boolean);
    if (allDates.length === 0) return false;
    return eventAssignments.some((a) => {
      const wd = Array.isArray(a.working_dates) ? a.working_dates : [];
      return wd.length > 0 && wd.some((d) => !allDates.includes(d));
    });
  }, [eventAssignments, event]);

  const removeAssignment = async (a) => {
    const hasPayments = transactions.some((t) => t.team_assignment_id === a.id && t.status === "ACTIVE");
    const msg = hasPayments
      ? t("This team member has payment records. Removing the assignment will NOT delete the payment history. Continue?")
      : `${t("Remove")} ${membersById[a.team_member_id]?.name || t("this member")}?`;
    if (!await askConfirm(msg)) return;
    const currentIds = Array.isArray(event?.team_member_ids) ? event.team_member_ids : [];
    const nextIds = currentIds.filter((x) => x !== a.team_member_id);
    // Gone from the screen at once; put back only if the save fails.
    const undo = patchEventCache((d) => ({
      ...d,
      assignments: (d.assignments || []).map((x) => (x.id === a.id ? { ...x, assignment_status: "removed" } : x)),
      event: d.event ? { ...d.event, team_member_ids: nextIds } : d.event,
    }));
    toast({ title: t("Team member removed") });
    try {
      await base44.entities.EventTeamAssignment.update(a.id, { assignment_status: "removed" });
      if (currentIds.includes(a.team_member_id)) {
        await base44.entities.Event.update(event.id, { team_member_ids: nextIds });
      }
      load();
    } catch (e) { undo(); toast({ title: t("Failed to remove assignment"), description: e?.message, variant: "destructive" }); }
  };

  const shareAssignment = (a) => {
    const m = membersById[a.team_member_id];
    setShareText({ kind: "team", name: m?.name || "Team member", rate: a.agreed_rate, datesLabel: formatAssignmentDates(a, event), dates: (event?.event_dates?.length ? event.event_dates : [event?.start_date]).filter((d) => d && isAssignedToDate(a, d, event)), memberType: a.member_type_id || "", memberTypeLabel: a.member_type_snapshot || "" });
  };

  const fmtDateShort = (d) => { const dt = new Date(d + "T00:00:00"); return `${dt.getDate()} ${dt.toLocaleString("en-IN", { month: "short" })}`; };

  const fmtDateRange = (dates) => {
    if (!dates || dates.length === 0) return "";
    const sorted = [...dates].sort();
    if (sorted.length === 1) return fmtDateShort(sorted[0]);
    let consecutive = true;
    for (let i = 1; i < sorted.length; i++) {
      const diff = (new Date(sorted[i] + "T00:00:00") - new Date(sorted[i - 1] + "T00:00:00")) / 86400000;
      if (diff !== 1) { consecutive = false; break; }
    }
    if (consecutive) {
      const first = new Date(sorted[0] + "T00:00:00");
      const last = new Date(sorted[sorted.length - 1] + "T00:00:00");
      if (first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear()) {
        return `${first.getDate()}–${last.getDate()} ${first.toLocaleString("en-IN", { month: "short" })}`;
      }
      return `${fmtDateShort(sorted[0])} – ${fmtDateShort(sorted[sorted.length - 1])}`;
    }
    return sorted.map(fmtDateShort).join(", ");
  };

  const addToCalendar = async () => {
    if (!event) return;
    const allDates = (event.event_dates?.length ? event.event_dates : [event.start_date]).filter(Boolean);
    if (allDates.length === 0) return;
    const sorted = [...allDates].sort();
    let consecutive = sorted.length <= 1;
    if (sorted.length > 1) {
      consecutive = true;
      for (let i = 1; i < sorted.length; i++) {
        const diff = (new Date(sorted[i] + "T00:00:00") - new Date(sorted[i - 1] + "T00:00:00")) / 86400000;
        if (diff !== 1) { consecutive = false; break; }
      }
    }
    const descLines = [];
    if (client?.name) {
      descLines.push("CLIENT");
      descLines.push([client.name, client.phone, client.email].filter(Boolean).join(" · "));
      descLines.push("");
    }
    const dayRowsByDate = {};
    dayAssignments.filter((x) => x.event_id === event.id).forEach((x) => { dayRowsByDate[x.date] = x; });
    const placeInfo = resolvePlaces({ event, dayAssignments: Object.values(dayRowsByDate), jobSheet: data?.jobSheet, quotations });
    const quoteTitles = quotationDayTitles(quotationItems || []);
    // Day by day: "Day 1 (12 Dec) – Haldi", its time, where it is, and who works that day.
    const dayBlocks = sorted.map((d, i) => {
      const title = effectiveDayTitle(dayRowsByDate[d], quoteTitles, d);
      const time = effectiveDayTime(dayRowsByDate[d], event);
      const place = placeOn(placeInfo, d);
      const crew = eventAssignments.filter((a) => (a.working_dates?.length ? a.working_dates : allDates).includes(d)).map((a) => {
        const m = membersById[a.team_member_id];
        const role = a.role_name_snapshot || m?.profession || "";
        return `${m?.name || "Team Member"}${role ? ` [${role}]` : ""}`;
      });
      const lines = [`${sorted.length > 1 ? `DAY ${i + 1} (${fmtDateShort(d)})` : "DAY"}${title ? ` – ${title}` : ""}`];
      if (formatTimeRange(time.start, time.end)) lines.push(`Time: ${formatTimeRange(time.start, time.end)}`);
      if (place) lines.push(`Venue: ${place}`);
      if (crew.length) lines.push(`Team: ${crew.join(", ")}`);
      return lines.join("\n");
    });
    descLines.push(dayBlocks.join("\n\n"));
    const svcLines = serviceAssignments.filter((a) => a.assignment_status !== "removed" && !a.is_addon).map((a) => {
      const name = a.service_name_snapshot || "Service";
      const provider = a.provider_name_snapshot || "";
      return `${name}${provider ? ` [${provider}]` : ""} [${fmtDateRange(allDates)}]`;
    });
    if (svcLines.length) { descLines.push(""); descLines.push("SERVICES"); descLines.push(svcLines.join("\n")); }
    const addonLines = serviceAssignments.filter((a) => a.assignment_status !== "removed" && a.is_addon).map((a) => {
      const name = a.service_name_snapshot || "Add-on";
      const provider = a.provider_name_snapshot || "";
      return `${name}${provider ? ` [${provider}]` : ""}`;
    });
    if (addonLines.length) { descLines.push(""); descLines.push("ADD-ON"); descLines.push(addonLines.join("\n")); }
    const notes = event.description || event.notes || "";
    if (notes) { descLines.push(""); descLines.push("NOTES/DESCRIPTION"); descLines.push(notes); }
    const esc = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
    const description = esc(descLines.join("\n"));
    const dtStamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const vevents = [];
    const buildVevent = (uid, dtStart, dtEndDate, location) => {
      const next = new Date(dtEndDate + "T00:00:00");
      next.setDate(next.getDate() + 1);
      const dtEnd = next.toISOString().slice(0, 10).replace(/-/g, "");
      return [
        "BEGIN:VEVENT", `UID:${uid}`,
        `DTSTART;VALUE=DATE:${dtStart.replace(/-/g, "")}`,
        `DTEND;VALUE=DATE:${dtEnd}`,
        `DTSTAMP:${dtStamp}`,
        `SUMMARY:${esc(event.title || "")}`, `DESCRIPTION:${description}`,
        location ? `LOCATION:${esc(location)}` : "",
        "END:VEVENT"
      ].filter(Boolean).join("\r\n");
    };
    // One entry for the whole run of days only when every day is in the same place; otherwise each day is its own entry with its own location.
    const samePlace = new Set(sorted.map((d) => placeOn(placeInfo, d))).size <= 1;
    if (consecutive && samePlace) { vevents.push(buildVevent(`${event.id}@kramas`, sorted[0], sorted[sorted.length - 1], placeOn(placeInfo, sorted[0]))); }
    else { sorted.forEach((d, i) => vevents.push(buildVevent(`${event.id}-${i}@kramas`, d, d, placeOn(placeInfo, d)))); }
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "CALSCALE:GREGORIAN", "PRODID:-//Kramasha//WorkItem//EN", ...vevents, "END:VCALENDAR"].join("\r\n");
    const filename = `${event.title || term.workItemSingular.toLowerCase()}.ics`;

    const blob = new Blob([ics], { type: "text/calendar" });

    // iOS: navigate to the blob (no download attribute). Safari then opens its native
    // "Add to Calendar" sheet in place. `download` would send the file to Files instead,
    // and share/data: URLs are what caused the flicker.
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isIOS) {
      const iosUrl = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = iosUrl;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(iosUrl), 60000);
      return;
    }

    // Android/other: browsers/WebViews (including installed PWAs) frequently fail to hand a
    // downloaded .ics file off to a calendar app. The share sheet lets the user pick
    // Google Calendar / any calendar app directly, so prefer it when available.
    try {
      const file = new File([blob], filename, { type: "text/calendar" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: event.title });
        return;
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // The title dot: exactly what the Events list shows for this event (paid / partial / pending, and orange while an
  // external team member or service provider is still unpaid), so the list and this page always agree.
  const payoutsPending = useMemo(
    () => eventPayoutsPending({
      teamAssignments: eventAssignments,
      serviceAssignments: serviceAssignments.filter((a) => a.event_id === id),
      isSelf: (mid) => !!membersById[mid]?.is_self,
      teamPaidOf: (a) => assignmentPaid(transactions, a.id),
      servicePaidOf: (a) => serviceAssignmentPaid(transactions, a.id),
    }),
    [eventAssignments, serviceAssignments, membersById, transactions, id]
  );

  // Anything still owed on this event: the client's balance, or an external team member / service provider
  // who isn't fully paid (the owner's own share needs no payment). "Mark as settled" is only offered then.
  const hasDues = useMemo(() => {
    if (fin.pending > 0) return true;
    const teamDue = eventAssignments.some((a) =>
      !membersById[a.team_member_id]?.is_self &&
      (Number(a.agreed_rate) || 0) > assignmentPaid(transactions, a.id)
    );
    if (teamDue) return true;
    return serviceAssignments.some((a) =>
      a.assignment_status !== "removed" &&
      !(a.provider_id && membersById[a.provider_id]?.is_self) &&
      (Number(a.agreed_rate) || 0) > serviceAssignmentPaid(transactions, a.id)
    );
  }, [fin, eventAssignments, serviceAssignments, membersById, transactions]);

  // Settled: the owner closes the dues (e.g. a small leftover balance) so no more reminders or notifications
  // come for it. Only a flag — payments, balances and reports are untouched. Reopen turns it back off.
  const toggleSettled = async () => {
    const settling = !event.settled;
    if (settling) {
      const due = [];
      if (fin.pending > 0) due.push(`${formatMoney(fin.pending, currency)} ${t("from the client")}`);
      const msg = due.length
        ? `${due.join(", ")} ${t("is still unpaid.")} ${t("Mark as settled anyway? You won't get reminders or notifications for it.")}`
        : t("Mark as settled? You won't get reminders or notifications for it.");
      if (!await askConfirm(msg)) return;
    }
    try {
      await base44.entities.Event.update(event.id, { settled: settling, settled_at: settling ? new Date().toISOString() : null });
      toast({ title: settling ? t("Marked as settled") : t("Reopened") });
      load();
      syncNotifications(workspaceId, { force: true });
    } catch (e) {
      toast({ title: t("Failed to update"), description: e?.message, variant: "destructive" });
    }
  };

  const [showSendMessage, setShowSendMessage] = useState(false);
  // A quotation or invoice being shared from the Financials tab: { kind: "quotation" | "invoice", doc }.
  const [shareDoc, setShareDoc] = useState(null);
  const messageValues = useMemo(() => buildValues({
    client, event, workspace, term,
    amount: formatMoney(Math.max(0, fin.pending), currency),
    total: formatMoney(fin.contractValue || 0, currency),
    paid: formatMoney(Math.max(0, (fin.contractValue || 0) - fin.pending), currency),
    dateLabel: event ? formatEventDates(event) : "",
    // Whole years since it took place, for the anniversary template; empty (so it is flagged) before the first one.
    years: (() => { const y = Math.floor((Date.now() - new Date(event?.start_date).getTime()) / (365.25 * 86400000)); return y >= 1 ? y : null; })(),
  }), [client, event, workspace, term, fin, currency]);

  // The same sheet, filled for one quotation or invoice: its number and total, the balance due for an invoice, and its
  // public link when the link is switched on.
  const sendValues = useMemo(() => {
    if (!shareDoc) return messageValues;
    const { kind, doc } = shareDoc;
    const link = doc.public_link_enabled && doc.public_token ? `${window.location.origin}/${kind === "invoice" ? "invoice" : "q"}/${doc.public_token}` : "";
    return {
      ...messageValues,
      doc: (kind === "invoice" ? doc.invoice_number : doc.quotation_number) || "",
      total: formatMoney(Number(doc.grand_total) || 0, currency),
      amount: formatMoney(kind === "invoice" ? Math.max(0, invoiceBalance(doc)) : Math.max(0, fin.pending), currency),
      link_line: link ? `\n\nView it here: ${link}` : "",
    };
  }, [shareDoc, messageValues, currency, fin]);



  // The skeleton is swapped for the real page — make sure the page starts at the top instead of
  // keeping whatever offset the layout shift left behind (re-checked a moment later, and never
  // once the person has started scrolling). A different event (`id`) counts as a fresh load.
  useStayAtTopOnLoad(!isLoading, id);

  if (isLoading) return <EventDetailsSkeleton />;
  if (hasError) {
    return (
      <DetailErrorState
        title={t("Failed to load")}
        description={error?.message || t("Something went wrong. Please try again.")}
        onBack={() => navigate("/events")}
        onRetry={load}
        backLabel={`${t("Back to")} ${term.workItemPlural}`}
      />
    );
  }
  if (notFound || !event) {
    return (
      <DetailErrorState
        title={`${term.workItemSingular} ${t("not found")}`}
        description={t("This entry may not exist or you don't have access to it.")}
        onBack={() => navigate("/events")}
        backLabel={`${t("Back to")} ${term.workItemPlural}`}
      />
    );
  }

  const tabs = ["Team", "Services", "Payments", "Financials", "Milestones", ...(prefs.showTrackTab ? ["Track"] : []), "Notes", ...(prefs.showStorageTab ? ["Storage"] : []), "Activity"];

  const removeServiceAssignment = async (a) => {
    const assignmentPayments = transactions.filter((t) => t.status === "ACTIVE" && t.service_assignment_id === a.id);
    const msg = assignmentPayments.length > 0
      ? t("This service has payment records. Removing it will NOT delete the payment history. Continue?")
      : `${t("Remove")} ${a.service_name_snapshot || t("this service")}?`;
    if (!await askConfirm(msg)) return;
    const undo = patchEventCache((d) => ({
      ...d,
      serviceAssignments: (d.serviceAssignments || []).map((x) => (x.id === a.id ? { ...x, assignment_status: "removed" } : x)),
    }));
    toast({ title: t("Service removed") });
    try {
      await base44.entities.EventServiceAssignment.update(a.id, { assignment_status: "removed" });
      load();
    } catch (e) { undo(); toast({ title: t("Failed to remove service"), description: e?.message, variant: "destructive" }); }
  };

  const shareServiceAssignment = (a) => {
    const memberStart = a.booking_start_date || event?.start_date;
    const memberEnd = a.booking_end_date || event?.end_date || memberStart;
    // A service has no type of its own; use its provider's type when they are also on this event's team.
    const providerOnTeam = a.provider_id ? eventAssignments.find((x) => x.team_member_id === a.provider_id && x.assignment_status !== "removed") : null;
    setShareText({ kind: "service", name: a.provider_name_snapshot || membersById[a.provider_id]?.name || "", serviceName: a.service_name_snapshot || "Service", rate: a.agreed_rate, dates: (event?.event_dates?.length ? event.event_dates : [event?.start_date]).filter((d) => d && isAssignedToDate(a, d, event)), datesLabel: memberStart ? formatEventDate(memberStart, memberEnd) : "—", memberType: providerOnTeam?.member_type_id || "", memberTypeLabel: providerOnTeam?.member_type_snapshot || "" });
  };

  const fyLabel = (() => {
    const fy = event?.financial_year || fyForDate(event?.start_date) || currentFY();
    const r = fyRange(fy);
    if (!r) return "—";
    const s = r.start.split("-"), e = r.end.split("-");
    const m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    return `${m[Number(s[1])-1]} ${s[0]} – ${m[Number(e[1])-1]} ${e[0]}`;
  })();

  const allDates = (event.event_dates?.length ? event.event_dates : [event.start_date]).filter(Boolean);
  const datesLabel = formatEventDates(event);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Edit sits on the title's first line only, so the type · dates line below gets the full width. */}
      <div className="min-w-0">
          <div className="flex items-start gap-2.5 mb-1">
            <button onClick={() => navigate("/events")} className="hidden lg:flex w-8 h-8 rounded-full border border-border bg-card items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="h-8 flex items-center shrink-0"><PaymentDot paid={fin.received} agreed={fin.contractValue} blocked={payoutsPending} size="lg" /></span>
            <h1 className="flex-1 text-2xl font-bold text-foreground tracking-tight min-w-0 break-words line-clamp-2">{event.title}</h1>
            <span className="h-8 flex items-center shrink-0">
              <Button variant="outline" size="sm" onClick={() => setShowForm(true)}><Pencil className="w-3.5 h-3.5" /> {t("Edit")}</Button>
            </span>
          </div>
          <p className="text-sm text-muted-foreground ml-6 flex items-center gap-1.5 flex-wrap">
            <SettledBadge event={event} />
            {event.event_type && <EventTypeBadge eventType={event.event_type} />}
            {datesLabel && datesLabel !== "—" && <span>{event.event_type ? "· " : ""}{datesLabel}</span>}
          </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide">{t("Entry Details")}</h2>
            <div className="flex items-center gap-2 shrink-0">
            {/* Duplicate: opens a new entry with only the main details filled in (title, client, type, venue, timings,
                notes). Dates, team, services and contract value are left for you to add. */}
            <button
              onClick={async () => {
                const ok = await askConfirm(
                  // Words follow the business type: "project" / "shoot"…, and the place is Venue / Site / Salon….
                  `${t("A new")} ${term.workItemSingular.toLowerCase()} ${t("opens with the same title, client, type, notes and timings, and the same")} ${(term.locationLabel || "Venue").toLowerCase()}. ${t("You pick the dates, then add team, services and contract value.")}`,
                  { title: `${t("Duplicate")} "${event.title}"?`, confirmLabel: t("Duplicate") }
                );
                if (!ok) return;
                navigate("/events/new", { state: { duplicateFrom: {
                id: event.id, title: event.title, client_id: event.client_id, event_type: event.event_type,
                venue: event.venue, venue_address: event.venue_address, start_time: event.start_time, end_time: event.end_time,
                description: event.description, notes: event.notes,
              } } });
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center bg-card border border-border text-muted-foreground hover:text-primary hover:bg-muted transition-colors shrink-0"
              aria-label={t("Duplicate")}
              title={t("Duplicate")}
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              onClick={async () => {
                if (!await askConfirm(t("Delete this entry? This cannot be undone."))) return;
                try { await base44.entities.Event.delete(event.id); toast({ title: `${term.workItemSingular} ${t("deleted")}` }); navigate("/events"); }
                catch (e) { toast({ title: t("Failed to delete"), description: lockErrorMessage(e), variant: "destructive" }); }
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center bg-card border border-border text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors shrink-0"
              aria-label={t("Delete")}
              title={t("Delete")}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
            <DetailField label={t("Client")} value={client?.name || "—"} suffix={isArchivedClient(client) ? <ArchivedTag /> : null} />
            <DetailField label={term.workItemTypeLabel} value={event.event_type || "—"} />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">{t("Contract Value")}</div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-foreground flex-wrap">
                <span><AnimatedMoney countUpOnMount={false} value={fin.contractValue || 0} currency={currency} /></span>
                {fin.addonTotal + fin.miscTotal > 0 && (
                  <span className="text-[11px] text-muted-foreground font-normal">
                    ({formatMoney(fin.baseContractValue, currency)} + {formatMoney(fin.addonTotal + fin.miscTotal, currency)} {t("add-ons")})
                  </span>
                )}
              </div>
            </div>
            <DetailField label={t("Financial Year")} value={fyLabel} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 mt-4">
            <DetailField label={t("Start Date")} value={event.start_date ? formatEventDate(event.start_date) : "—"} />
            <DetailField label={t("End Date")} value={event.end_date ? formatEventDate(event.end_date) : "—"} />
            {event.start_time && (
              <DetailField label={t("Timing")} value={`${String(event.start_time).slice(0, 5)}${event.end_time ? ` – ${String(event.end_time).slice(0, 5)}` : ""}`} />
            )}
            {allDates.length > 0 && (
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">{term.workItemSingular} {t("Date(s)")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {allDates.map((d) => <DateChip key={d} date={d} />)}
                </div>
              </div>
            )}
          </div>

          <div className="my-5 border-t border-border/60" />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            <DetailField label={t("Contact")} value={client?.phone || "—"} icon={Phone} />
            <DetailField label={term.locationLabel} value={event.venue || "—"} icon={MapPin} />
          </div>
          <div className="mt-4">
            <DetailField label={term.locationAddressLabel} value={event.venue_address?.trim() || [client?.address, client?.city].filter(Boolean).join(", ") || "—"} wrap />
          </div>
        </Card>

        <div className="space-y-3">
          <FinancialMiniCard label={fin.overpaid > 0 ? t("Received (Overpaid)") : t("Received")} value={fin.received} currency={currency} tone={fin.overpaid > 0 ? "info" : "success"} />
          <FinancialMiniCard label={t("Paid")} value={fin.teamPaid + fin.expenses} currency={currency} tone="warning" />
          <FinancialMiniCard label={t("Left Balance")} value={Math.max(0, fin.pending)} currency={currency} tone="accent" />
          <FinancialMiniCard label={t("Profit")} value={fin.profit} currency={currency} tone="success" />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
        {/* Once every date has passed there is nothing left to add to a calendar, so this slot becomes "Mark as settled" (Reopen once settled). */}
        {(event.settled || ((isEventFinished(event) || event.status === "completed") && hasDues)) ? (
          <Button size="sm" variant="primary" onClick={toggleSettled} className="justify-center sm:justify-start">
            {event.settled ? <><RotateCcw className="w-3.5 h-3.5" /> {t("Reopen")}</> : <><CheckCheck className="w-3.5 h-3.5" /> {t("Mark as settled")}</>}
          </Button>
        ) : (
          <Button size="sm" variant="primary" onClick={addToCalendar} disabled={event.status === "completed" || isEventFinished(event)} title={event.status === "completed" || isEventFinished(event) ? t("This event is over") : undefined} className="justify-center sm:justify-start"><CalendarPlus className="w-3.5 h-3.5" /> {t("Add to Calendar")}</Button>
        )}
        <Button size="sm" variant="primary" onClick={() => setShowShare(true)} className="justify-center sm:justify-start"><Share2 className="w-3.5 h-3.5" /> {t("Share Link")}</Button>
        {client && (
          <Button size="sm" variant="primary" onClick={() => setShowSendMessage(true)} className="justify-center sm:justify-start"><Mail className="w-3.5 h-3.5" /> {t("Send message")}</Button>
        )}
        <Button size="sm" variant="primary" onClick={() => navigate(`/events/${event.id}/job-sheet`)} className="justify-center sm:justify-start"><ClipboardList className="w-3.5 h-3.5" /> {t("Job Sheet")}</Button>
        <Button size="sm" variant="primary" onClick={() => navigate(`/quotation/new?event_id=${event.id}`)} className={cn("justify-center sm:justify-start", fin.pending > 0 && "col-span-2 sm:col-span-1")}><FileText className="w-3.5 h-3.5" /> {t("Create Quotation")}</Button>
      </div>

      {readyMessages.length > 0 && tab !== "Activity" && (
        <button type="button" onClick={() => changeTab("Activity")} className="w-full flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 text-left text-sm text-foreground">
          <MessageCircle className="w-4 h-4 text-primary shrink-0" />
          <span className="min-w-0 flex-1">{readyMessages.length === 1 ? t("1 WhatsApp message is ready to send") : `${readyMessages.length} ${t("WhatsApp messages are ready to send")}`}</span>
          <span className="text-primary font-medium shrink-0">{t("View")}</span>
        </button>
      )}

      {syncGaps && syncGaps.total > 0 && (
        <QuotationSyncGapsCard
          eventId={id}
          quotationId={acceptedQuotation.id}
          quotationNumber={acceptedQuotation.quotation_number}
          gaps={syncGaps}
          onOpenTab={changeTab}
          onUpdateQuotation={async (rep) => {
            const newMember = members.find((x) => x.id === rep.toId);
            if (!newMember) return;
            await applyReplacementToQuotation(base44, quotationItems, rep, newMember);
            queryClient.invalidateQueries({ queryKey: ["event-quotation-items"] });
            toast({ title: t("Quotation updated quietly") });
          }}
          onAddToQuotation={async (sug) => {
            const member = members.find((x) => x.id === sug.memberId);
            if (!member) return;
            await applyFilledRoleToQuotation(base44, sug, member);
            queryClient.invalidateQueries({ queryKey: ["event-quotation-items"] });
            invalidateEntities(queryClient, ["QuotationItem", "Quotation"]);
            toast({ title: t("Added to the quotation"), description: `${member.name} · ${sug.role}` });
          }}
        />
      )}

      <div ref={tabBarRef}>
        <SegmentedTabs items={tabs.map((x) => ({ value: x, label: t(x) }))} value={tab} onChange={changeTab} layoutId="event-tab-indicator" scroll />
      </div>

      <div ref={tabContentRef} style={holdHeight ? { minHeight: holdHeight } : undefined}>
      <TabTransition tabKey={tab}>
      {tab === "Financials" && (
        <EventFinancialsTab
          event={event}
          quotations={quotations}
          invoices={invoices}
          transactions={transactions}
          assignments={eventAssignments}
          serviceAssignments={serviceAssignments}
          currency={currency}
          workspace={workspace}
          onRefresh={load}
          onShareDoc={client ? (kind, doc) => setShareDoc({ kind, doc }) : undefined}
        />
      )}

      {tab === "Services" && (
        <div className="space-y-4">
          {hasDateMismatch && (
            <div className="flex items-start gap-2 bg-warning/5 border border-warning/30 rounded-lg p-3 text-sm text-warning">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{term.workItemSingular} {t("dates changed. Please review service assignments and confirm with providers if needed.")}</span>
            </div>
          )}
          <EventServicesTab
            event={event}
            services={services}
            serviceAssignments={serviceAssignments}
            currency={currency}
            contractValue={fin.contractValue}
            transactions={transactions}
            membersById={membersById}
            costOverrun={costOverrun}
            onAddService={() => setShowServiceAssign(true)}
            onRemoveService={(a) => removeServiceAssignment(a)}
            onEditService={(a) => setEditingServiceAssignment(a)}
            onAddPayment={(a) => setServicePayAssignment(a)}
            onShareService={(a) => shareServiceAssignment(a)}
            onRefresh={load}
            viewToggle={topOfTab()}
            dateView={dateMode ? dateView("services") : null}
          />
        </div>
      )}

      {tab === "Activity" && (
        <EventActivityTab
          event={event}
          workspaceId={workspaceId}
          dayAssignments={dayAssignments}
          onChanged={load}
          fin={fin}
          currency={currency}
          hasDues={hasDues}
          onToggleSettled={toggleSettled}
          onOpenStorage={prefs.showStorageTab ? () => changeTab("Storage") : undefined}
        />
      )}

      {tab === "Storage" && prefs.showStorageTab && (
        <EventStorageTab event={event} workspaceId={workspaceId} term={term} />
      )}

      {tab === "Team" && (
        <div className="space-y-4">
          {hasDateMismatch && (
            <div className="flex items-start gap-2 bg-warning/5 border border-warning/30 rounded-lg p-3 text-sm text-warning">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t("Team working dates don't match the current dates. Please update each member's working dates or edit to shift them automatically.")}</span>
            </div>
          )}
          {ctx?.truncated && <LimitNotice />}
          {costOverrun && (
            <div className="flex items-start gap-2 bg-destructive/5 border border-destructive/30 rounded-lg p-3 text-sm text-destructive">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t("Team + Service cost")} ({formatMoney(costOverrun.combined, currency)}) {t("exceeds contract value")} ({formatMoney(costOverrun.contractValue, currency)}) {t("by")} {formatMoney(costOverrun.overrun, currency)}</span>
            </div>
          )}
          <FinancialSummaryCards totalRate={teamTotalRate} totalPayments={teamTotalPaid} totalRemaining={teamTotalRemaining} currency={currency} />
          <TeamBookingBySide assignments={eventAssignments} membersById={membersById} event={event} />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-semibold text-foreground">{t("Team")}</span>
              <span className="text-xs text-muted-foreground">({eventAssignments.length})</span>
            </div>
            <Button size="sm" onClick={() => { setAssignPreset(null); setShowAssign(true); }} disabled={ctxLoading} title={ctxLoading ? t("Loading bookings…") : undefined}><Plus className="w-3.5 h-3.5" /> {t("Add Team Member")}</Button>
          </div>
          {topOfTab()}
          {emptyRoleSlots.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {emptyRoleSlots.map((s) => (
                <div key={s.id} className="bg-card border border-destructive/40 rounded-[15px] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> {t("No member selected")}
                  </div>
                  <div className="text-sm font-medium text-foreground">{s.role}{s.quotes?.length > 0 && <span className="ml-1.5 text-xs font-normal text-muted-foreground">· {s.quotes.join(", ")}</span>}</div>
                  {s.dates.length > 0 && (
                    <div className="text-xs text-muted-foreground">{formatDatesList(s.dates)}</div>
                  )}
                  <p className="text-xs text-muted-foreground">{t("This role was quoted without a person. Add a team member for it.")}</p>
                  <Button size="sm" variant="outline" onClick={() => { setAssignPreset({ roleName: s.role, dates: s.dates }); setShowAssign(true); }} disabled={ctxLoading}><Plus className="w-3.5 h-3.5" /> {t("Add Team Member")}</Button>
                </div>
              ))}
            </div>
          )}
          {/* The height eases and the content fades when switching By member / By date, so the page does not jump. */}
          <AnimatedHeight>
          <div key={dateMode ? "date" : "member"} className="motion-safe:animate-fade-in">
          {eventAssignments.length === 0 && emptyRoleSlots.length === 0 ? (
            <Card className="p-6">
              <EmptyState title={t("No team assigned")} description={t("Add team members to track their payments.")} />
            </Card>
          ) : dateMode ? (
            dateView("team")
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {eventAssignments.map((a) => (
                <EventAssignmentCard
                  key={a.id}
                  assignment={a}
                  member={membersById[a.team_member_id]}
                  event={event}
                  currency={currency}
                  contractValue={fin.contractValue}
                  transactions={transactions}
                  isSelf={!!membersById[a.team_member_id]?.is_self}
                  onAddPayment={(asg) => setTeamPayAssignment(asg)}
                  onRemove={removeAssignment}
                  onShare={shareAssignment}
                  onRefresh={load}
                  onEdit={(asg) => setEditingAssignment(asg)}
                />
              ))}
            </div>
          )}
          </div>
          </AnimatedHeight>
        </div>
      )}

      {tab === "Payments" && (
        <EventPaymentsTab
          event={event}
          transactions={transactions}
          membersById={membersById}
          client={client}
          assignments={eventAssignments}
          currency={currency}
          onAddClientPayment={() => setShowClientPayment(true)}
          onAddExpense={() => setShowExpense(true)}
          onRefresh={load}
        />
      )}

      {tab === "Milestones" && (
        <EventMilestonesTab
          event={event}
          workspaceId={workspaceId}
          currency={currency}
          transactions={transactions}
          serviceAssignments={serviceAssignments}
          onRefresh={load}
        />
      )}

      {tab === "Track" && prefs.showTrackTab && (
        <EventTrackTab event={event} workspaceId={workspaceId} client={client} quotation={acceptedQuotation} quotationItems={quotationItems} />
      )}

      {tab === "Notes" && (
        <EventNotesTab event={event} term={term} />
      )}
      </TabTransition>
      </div>

      <EventForm open={showForm} onClose={() => setShowForm(false)} onSaved={onEventSaved} onBackgroundDone={load} event={event} workspaceId={workspaceId} workspace={workspace} term={term} currency={currency} />

      <AssignTeamDialog
        open={showAssign}
        onClose={() => setShowAssign(false)}
        preset={assignPreset}
        onSaved={onTeamAssigned}
        onFlush={() => load()}
        event={event}
        workspaceId={workspaceId}
        workspace={workspace}
        members={members.filter((m) => m.status === "active")}
        roles={roles.filter((r) => r.status === "active")}
        assignments={assignments}
        eventsById={eventsById}
        blockDates={blockDates}
        onAddMember={() => quickAdd.open("team")}
        selectMemberId={justAddedMemberId}
      />

      <AssignServiceDialog
        open={showServiceAssign}
        onClose={() => setShowServiceAssign(false)}
        onSaved={onServiceAssigned}
        onFlush={() => load()}
        event={event}
        workspaceId={workspaceId}
        currency={currency}
        services={services}
        members={members.filter((m) => m.status === "active")}
        providers={serviceProviders}
        existingAssignments={serviceAssignments}
        onAddService={() => quickAdd.open("service")}
        selectServiceId={justAddedServiceId}
      />

      {quickAdd.dialogs}

      <EditServiceAssignmentDialog
        open={!!editingServiceAssignment}
        onClose={() => setEditingServiceAssignment(null)}
        onSaved={onServiceEdited}
        assignment={editingServiceAssignment}
        event={event}
        workspaceId={workspaceId}
        currency={currency}
        services={services}
        members={members}
        providers={serviceProviders}
      />

      <RecordServicePaymentDialog
        open={!!servicePayAssignment}
        onClose={() => setServicePayAssignment(null)}
        onSaved={onPaymentSaved}
        assignment={servicePayAssignment}
        event={event}
        workspaceId={workspaceId}
        currency={currency}
        transactions={transactions}
        membersById={membersById}
      />

      <EditTeamAssignmentDialog
        open={!!editingAssignment}
        onClose={() => setEditingAssignment(null)}
        onSaved={onTeamAssigned}
        assignment={editingAssignment}
        event={event}
        workspace={workspace}
        workspaceId={workspaceId}
        member={editingAssignment ? membersById[editingAssignment.team_member_id] : null}
        roles={roles.filter((r) => r.status === "active")}
        members={members}
        assignments={assignments}
        transactions={transactions}
      />

      <RecordPaymentDialog
        open={showClientPayment}
        onClose={() => setShowClientPayment(false)}
        onSaved={onPaymentSaved}
        mode="client"
        workspaceId={workspaceId}
        currency={currency}
        events={[event]}
        clientsById={client ? { [client.id]: client } : {}}
        preselectedEventId={event.id}
        preselectedClientId={client?.id || ""}
      />

      <RecordPaymentDialog
        open={!!teamPayAssignment}
        onClose={() => setTeamPayAssignment(null)}
        onSaved={onPaymentSaved}
        mode="team"
        workspaceId={workspaceId}
        currency={currency}
        events={[event]}
        assignments={eventAssignments}
        membersById={membersById}
        transactions={transactions}
        preselectedEventId={event.id}
        preselectedAssignmentId={teamPayAssignment?.id || ""}
      />

      <RecordExpenseDialog
        open={showExpense}
        onClose={() => setShowExpense(false)}
        onSaved={onPaymentSaved}
        workspaceId={workspaceId}
        currency={currency}
        events={[event]}
        categories={categories}
        preselectedEventId={event.id}
        miscCategorySuggestions={expenseNameSuggestions}
      />

      <ShareAssignmentTextDialog open={!!shareText} onClose={() => setShareText(null)} target={shareText} event={event} term={term} currency={currency} dayAssignments={dayAssignments.filter((x) => x.event_id === event.id)} />

      <SendMessageDialog
        open={showSendMessage || !!shareDoc}
        onClose={() => { setShowSendMessage(false); setShareDoc(null); }}
        client={client}
        values={sendValues}
        eventId={event?.id}
        docKind={shareDoc?.kind}
        defaultTemplateId={shareDoc ? (shareDoc.kind === "invoice" ? "invoice_share" : "quotation_share") : undefined}
      />

      <EventShareDialog
        open={showShare}
        onClose={() => setShowShare(false)}
        event={event}
        client={client}
        assignments={assignments}
        membersById={membersById}
        workspaceId={workspaceId}
      />
    </div>
  );
}

function DetailField({ label, value, icon: Icon, wrap = false, suffix = null }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">{label}</div>
      <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {Icon && <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
        <span className={wrap ? "min-w-0 break-words whitespace-pre-line" : "truncate"}>{value || "—"}</span>
        {suffix}
      </div>
    </div>
  );
}

function FinancialMiniCard({ label, value, currency, tone = "default" }) {
  const toneClasses = { success: "text-success", warning: "text-warning", info: "text-[#2563eb]", accent: "text-foreground", default: "text-foreground" };
  return (
    <div className="bg-card border border-border rounded-xl px-4 py-3.5">
      <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">{label}</div>
      <div className={cn("text-xl font-bold tabular-nums mt-1", toneClasses[tone])}><AnimatedMoney countUpOnMount={false} value={value} currency={currency} /></div>
    </div>
  );
}

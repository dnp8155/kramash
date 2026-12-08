import { useState, useMemo, useRef, useEffect } from "react";
import PlanUsageBanner from "@/components/common/PlanUsageBanner";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useAuth } from "@/lib/AuthContext";
import TeamMemberCard from "@/components/team/TeamMemberCard";
import TeamMemberForm from "@/components/team/TeamMemberForm";
import AvailabilityCalendar from "@/components/team/AvailabilityCalendar";
import UpcomingBookingsList from "@/components/team/UpcomingBookingsList";
import SearchInput from "@/components/common/SearchInput";
import Select from "@/components/common/Select";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import TeamPageSkeleton from "@/components/team/TeamPageSkeleton";
import Card from "@/components/common/Card";
import { AppDialog, AppDialogContent, AppDialogBody, AppDialogFooter } from "@/components/ui/AppDialog";
import { Crown, Plus, AlertTriangle, Download, Users, UserCheck, Ban, Unlock, KeyRound, Handshake } from "lucide-react";
import { loadTeamMembers, loadRoles, loadAssignments, loadBlockDates, ensureDefaultRoles } from "@/lib/teamService";
import BlockDateDialog from "@/components/team/BlockDateDialog";
import UnblockDatesDialog from "@/components/team/UnblockDatesDialog";
import { useToast } from "@/components/ui/use-toast";
import { exportTeamXlsx } from "@/lib/exportUtils";
import { useFeatureGate } from "@/components/common/ProGate";
import { useDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { usePageTitle } from "@/hooks/usePageTitle";
import { usePageCreateAction } from "@/lib/pageCreateAction";
import StatCard from "@/components/common/StatCard";
import PageHeader from "@/components/common/PageHeader";
import { usePlan } from "@/hooks/usePlan";
import { invalidateEntities, patchCache } from "@/lib/queryInvalidation";
import { loadServiceProviders } from "@/lib/serviceProviderService";
import PlanLimitDialog from "@/components/common/PlanLimitDialog";
import PortalAccessDialog from "@/components/clients/PortalAccessDialog";
import MemberAppDialog from "@/components/team/MemberAppDialog";
import { useT } from "@/hooks/useT";
import { usePartialErrorToast } from "@/hooks/usePartialErrorToast";
import LimitNotice, { hitLimit } from "@/components/common/LimitNotice";
import { AnimatedList, AnimatedListItem } from "@/components/common/AnimatedList";

export default function Team() {
  const t = useT();
  const { workspaceId, workspace } = useWorkspace();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { plan, usage, loading: planLoading, canCreate } = usePlan();
  const currency = workspace?.currency || "INR";
  const { checkFeature, FeatureGateDialog } = useFeatureGate();
  usePageTitle("Team");

  // /team?tab=calendar (also where /calendar now goes) opens the Availability Calendar.
  const location = useLocation();
  const wantsCalendar = /^(calendar|availability)$/i.test(new URLSearchParams(location.search).get("tab") || "");
  const [tab, setTab] = useState(() => (wantsCalendar ? "Availability Calendar" : "Roster"));
  // The address decides the tab (e.g. tapping Team in the menu while on the calendar goes back to the roster).
  useEffect(() => { setTab(wantsCalendar ? "Availability Calendar" : "Roster"); }, [wantsCalendar, location.key]);
  // The open tab is kept in the address (?tab=availability), so going back from a booking opened from the calendar
  // returns to the calendar, not the roster.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const want = tab === "Availability Calendar" ? "availability" : null;
    if ((params.get("tab") || null) === want || (want && wantsCalendar)) return;
    if (want) params.set("tab", want); else params.delete("tab");
    const qs = params.toString();
    navigate({ pathname: location.pathname, search: qs ? `?${qs}` : "" }, { replace: true });
  }, [tab]);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [showPortal, setShowPortal] = useState(false);
  const [showMemberApp, setShowMemberApp] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  // Keep the member's details on screen while the confirm sheet animates closed.
  const lastDelete = useRef(null);
  if (confirmDelete) lastDelete.current = confirmDelete;
  const shownDelete = confirmDelete || lastDelete.current;
  const [showBlock, setShowBlock] = useState(false);
  const [showUnblock, setShowUnblock] = useState(false);
  const [blockPreselect, setBlockPreselect] = useState({ memberId: null, date: null });
  const [showPlanLimit, setShowPlanLimit] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["team", workspaceId],
    queryFn: async () => {
      // The team list and roles must load. Everything else is extra detail: if one of those requests fails the
      // members are still shown (with a notice) instead of the whole page claiming there are no members.
      let partial = false;
      const soft = (promise, fallback = []) => promise.catch(() => { partial = true; return fallback; });
      await soft(ensureDefaultRoles(workspaceId), 0);
      const [membs, rles, asgns, txns, blocks, svcAsgns, svcProviders, expenseTxns, dayAsgns, svcs] = await Promise.all([
        loadTeamMembers(workspaceId),
        loadRoles(workspaceId),
        soft(loadAssignments(workspaceId)),
        soft(base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, transaction_type: "TEAM_PAYMENT", status: "ACTIVE" }, "-transaction_date", 1000)),
        soft(loadBlockDates(workspaceId)),
        soft(base44.entities.EventServiceAssignment.filter({ workspace_id: workspaceId }, "-created_date", 1000)),
        soft(loadServiceProviders(workspaceId)),
        soft(base44.entities.FinancialTransaction.filter({ workspace_id: workspaceId, transaction_type: "BUSINESS_EXPENSE", status: "ACTIVE" }, "-transaction_date", 1000)),
        soft(base44.entities.EventDayAssignment.filter({ workspace_id: workspaceId }, "date", 1000)),
        soft(base44.entities.Service.filter({ workspace_id: workspaceId }, "name", 500))
      ]);
      // Single bulk fetch instead of N+1 individual Event.get() calls.
      const evIds = [...new Set([
        ...((asgns || []).map((a) => a.event_id)),
        ...((svcAsgns || []).map((a) => a.event_id))
      ])];
      const evMap = {};
      // The availability calendar shows every event, even one with no team or service yet.
      const calendarEvMap = {};
      const allEvents = await soft(base44.entities.Event.filter({ workspace_id: workspaceId }, "-created_date", 1000));
      (allEvents || []).forEach((ev) => {
        calendarEvMap[ev.id] = ev;
        if (evIds.includes(ev.id)) evMap[ev.id] = ev;
      });
      return {
        partial,
        members: membs || [],
        roles: rles || [],
        assignments: asgns || [],
        transactions: txns || [],
        blockDates: blocks || [],
        eventsById: evMap,
        calendarEventsById: calendarEvMap,
        truncated: hitLimit(asgns, svcAsgns, dayAsgns, allEvents),
        serviceAssignments: svcAsgns || [],
        serviceProviders: svcProviders || [],
        expenseTransactions: expenseTxns || [],
        dayAssignments: dayAsgns || [],
        services: svcs || []
      };
    },
    enabled: !!workspaceId
  });
  usePartialErrorToast(!!data?.partial, error, !!data, refetch);
  const members = data?.members || [];
  const roles = data?.roles || [];
  const assignments = data?.assignments || [];
  const transactions = data?.transactions || [];
  const blockDates = data?.blockDates || [];
  const eventsById = data?.eventsById || {};
  const calendarEventsById = data?.calendarEventsById || eventsById;
  const serviceAssignments = data?.serviceAssignments || [];
  const expenseTransactions = data?.expenseTransactions || [];
  const dayAssignments = data?.dayAssignments || [];
  const services = data?.services || [];
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["team", workspaceId] });
    invalidateEntities(queryClient, ["TeamMember", "TeamBlockDate", "EventTeamAssignment", "EventServiceAssignment", "FinancialTransaction"]);
  };

  const rolesById = useMemo(() => {
    const m = {}; roles.forEach((r) => { m[r.id] = r; }); return m;
  }, [roles]);

  const { selfOnTop } = useDisplayPreferences();
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Self first (preference), then A–Z by name.
    return [...members].sort((a, b) => (selfOnTop ? (b.is_self === true) - (a.is_self === true) : 0) || (a.name || "").localeCompare(b.name || "")).filter((m) => {
      if (roleFilter !== "all") {
        if (roleFilter === "none") {
          if (m.role_id) return false;
        } else if (m.role_id !== roleFilter) return false;
      }
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (q) {
        const hay = `${m.name} ${m.phone || ""} ${m.profession || ""} ${m.email || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [members, query, roleFilter, statusFilter, selfOnTop]);

  const unblockDate = async (blockId) => {
    const undo = patchCache(queryClient, ["team", workspaceId], (d) => ({ ...d, blockDates: (d.blockDates || []).map((b) => (b.id === blockId ? { ...b, status: "cancelled" } : b)) }));
    toast({ title: t("Dates unblocked"), description: t("Team member is available again.") });
    try {
      await base44.entities.TeamBlockDate.update(blockId, { status: "cancelled" });
      invalidate();
    } catch (e) {
      undo();
      toast({ title: t("Failed to unblock"), description: e?.message, variant: "destructive" });
    }
  };

  const openNew = () => {
    const check = canCreate("max_team_members");
    if (!check.allowed) {
      setShowPlanLimit(true);
      return;
    }
    setEditing(null);
    setShowForm(true);
  };
  usePageCreateAction(openNew);
  const openEdit = (m) => { setEditing(m); setShowForm(true); };
  const openMember = (m) => navigate(`/team/${m.id}`);

  const toggleArchive = async (m) => {
    const next = m.status === "active" ? "inactive" : "active";
    const undo = patchCache(queryClient, ["team", workspaceId], (d) => ({ ...d, members: (d.members || []).map((x) => (x.id === m.id ? { ...x, status: next } : x)) }));
    toast({ title: next === "inactive" ? t("Member set inactive") : t("Member reactivated") });
    try {
      await base44.entities.TeamMember.update(m.id, { status: next });
      invalidate();
    } catch (e) {
      undo();
      toast({ title: t("Failed to update member"), description: e?.message, variant: "destructive" });
    }
  };

  const doDelete = async (m) => {
    let undo = () => {};
    try {
      const count = assignments.filter(
        (a) => a.team_member_id === m.id && a.assignment_status !== "removed"
      ).length;
      if (count > 0) {
        // Soft-archive instead of hard delete to preserve history.
        undo = patchCache(queryClient, ["team", workspaceId], (d) => ({ ...d, members: (d.members || []).map((x) => (x.id === m.id ? { ...x, status: "inactive" } : x)) }));
        setConfirmDelete(null);
        await base44.entities.TeamMember.update(m.id, { status: "inactive" });
        toast({ title: t("Member archived"), description: t("Has existing assignments — set inactive to preserve history.") });
      } else {
        undo = patchCache(queryClient, ["team", workspaceId], (d) => ({ ...d, members: (d.members || []).filter((x) => x.id !== m.id) }));
        setConfirmDelete(null);
        await base44.entities.TeamMember.delete(m.id);
        toast({ title: t("Member deleted") });
      }
      invalidate();
    } catch (e) {
      undo();
      toast({ title: t("Failed to delete member"), description: e?.message, variant: "destructive" });
    }
  };

  const activeCount = members.filter((m) => m.status === "active").length;
  const activeBlockCount = blockDates.filter((b) => b.status !== "cancelled").length;

  // The whole page is the skeleton while loading (it has its own header/stats/filters), so nothing is shown twice.
  if (isLoading) return <TeamPageSkeleton />;

  // The team list itself could not be loaded: say so, instead of showing "No team members yet".
  if (error && !data) {
    return (
      <div className="p-4 sm:p-6">
        <PageHeader eyebrow={t("People")} title={t("Team")} subtitle={t("Manage your roster, roles, and availability.")} />
        <Card className="mt-5 p-8 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto text-destructive mb-3" />
          <p className="font-semibold text-foreground">{t("Couldn't load your team")}</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">{String(error?.message || "").slice(0, 160) || t("Please check your connection and try again.")}</p>
          <Button className="mt-4" onClick={() => refetch()}>{t("Try again")}</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <PageHeader eyebrow={t("People")} title={t("Team")} subtitle={t("Manage your roster, roles, and availability.")}>
        <Button variant="outline" size="sm" onClick={() => setShowPortal(true)}>
          <KeyRound className="w-3.5 h-3.5" />
          <span>{t("Portal access")}</span>
        </Button>
        {/* Their Kramasha app: show your bookings inside team members' own Kramasha apps (Work from others). */}
        <Button variant="outline" size="sm" onClick={() => setShowMemberApp(true)} data-tour="team-their-app">
          <Handshake className="w-3.5 h-3.5" />
          <span>{t("Their app")}</span>
        </Button>
        <Button variant="outline" size="sm" onClick={() => { if (!checkFeature("excel_csv_export_enabled", "Excel Export")) return; exportTeamXlsx(filtered, rolesById); }} disabled={filtered.length === 0}>
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t("Export")}</span>
        </Button>
        <Button onClick={openNew} className="max-lg:hidden" data-tour="page-add">
          <Plus className="w-4 h-4" /> {t("Add Team Member")}
        </Button>
      </PageHeader>

      {data?.truncated && <LimitNotice />}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatCard label={t("Total Members")} value={members.length} icon={Users} tone="primary" />
        <StatCard label={t("Active")} value={activeCount} icon={UserCheck} tone="success" />
        <StatCard label={t("Roles")} value={roles.filter((r) => r.status === "active").length} icon={Crown} tone="info" />
      </div>

      <SegmentedTabs items={[{ value: "Roster", label: t("Roster") }, { value: "Availability Calendar", label: t("Availability Calendar") }]} value={tab} onChange={setTab} layoutId="team-tab-indicator" stretch dataTour="team-tabs" />

      {tab === "Roster" ? (
        <>
          {/* Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <SearchInput
              placeholder={t("Search name, phone, role")}
              className="sm:w-80 sm:shrink-0"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="flex items-center gap-2 sm:ml-auto">
              <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="flex-1 min-w-[110px] sm:flex-none">
                <option value="all">{t("All Roles")}</option>
                <option value="none">{t("No Role")}</option>
                {roles.filter((r) => r.status === "active").map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </Select>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="flex-1 min-w-[110px] sm:flex-none">
                <option value="all">{t("All Status")}</option>
                <option value="active">{t("Active")}</option>
                <option value="inactive">{t("Inactive")}</option>
              </Select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-0">
              <EmptyState
                title={members.length === 0 ? "No team members yet" : "No members match your filters"}
                description={members.length === 0 ? "Add your first team member to begin scheduling." : "Try adjusting your search or filters."}
                action={members.length === 0 ? <Button onClick={openNew}><Plus className="w-4 h-4" /> {t("Add Team Member")}</Button> : null}
              />
            </Card>
          ) : (
            <AnimatedList count={filtered.length} className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((m) => (
                <AnimatedListItem key={m.id} className="space-y-2">
                  <TeamMemberCard
                    member={m}
                    assignments={assignments}
                    transactions={transactions}
                    serviceAssignments={serviceAssignments}
                    expenseTransactions={expenseTransactions}
                    eventsById={eventsById}
                    currentUser={user}
                    currency={currency}
                    onEdit={openEdit}
                    onArchive={toggleArchive}
                    onDelete={(mem) => setConfirmDelete(mem)}
                    onOpen={openMember}
                  />
                </AnimatedListItem>
              ))}
            </AnimatedList>
          )}

          {(() => {
            const limit = plan?.limits?.max_team_members;
            const hasLimit = limit != null && limit < 999999;
            // Never show to Pro (any billing cycle) or while the plan is still resolving.
            if (planLoading || !plan || !hasLimit || plan.planCode === "PRO") return null;
            return (
              <PlanUsageBanner title={`${t("Free plan:")} ${activeCount} / ${limit} ${t("active team members")}`} used={activeCount} limit={limit} />
            );
          })()}

        </>
      ) : (
          <div className="space-y-4">
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => { setBlockPreselect({ memberId: null, date: null }); setShowBlock(true); }}>
                <Ban className="w-3.5 h-3.5" /> {t("Block Dates")}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowUnblock(true)}>
                <Unlock className="w-3.5 h-3.5" /> {t("Unblock")}{activeBlockCount > 0 ? ` (${activeBlockCount})` : ""}
              </Button>
            </div>
            <AvailabilityCalendar
              members={members}
              assignments={assignments}
              eventsById={calendarEventsById}
              blockDates={blockDates}
              serviceAssignments={serviceAssignments}
              dayAssignments={dayAssignments}
              services={services}
              currency={currency}
              onEventClick={(ev) => navigate(ev.__outside ? "/outside-work" : `/events/${ev.id}`)}
              onBlockDate={(date) => { setBlockPreselect({ memberId: null, date }); setShowBlock(true); }}
              onUnblockDate={unblockDate}
            />
            <UpcomingBookingsList
              members={members}
              assignments={assignments}
              eventsById={eventsById}
              serviceAssignments={serviceAssignments}
              dayAssignments={dayAssignments}
              services={services}
              onEventClick={(ev) => navigate(ev.__outside ? "/outside-work" : `/events/${ev.id}`)}
            />
          </div>
      )}

      <TeamMemberForm
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => {}}
        member={editing}
        workspaceId={workspaceId}
      />

      <BlockDateDialog
        open={showBlock}
        onClose={() => setShowBlock(false)}
        onSaved={invalidate}
        workspaceId={workspaceId}
        members={members}
        blockDates={blockDates}
        preselectedMemberId={blockPreselect.memberId}
        preselectedDate={blockPreselect.date}
      />

      <UnblockDatesDialog
        open={showUnblock}
        onClose={() => setShowUnblock(false)}
        blockDates={blockDates}
        members={members}
        onUnblock={unblockDate}
      />

      <PlanLimitDialog
        open={showPlanLimit}
        onClose={() => setShowPlanLimit(false)}
        resource="team members"
        currentUsage={usage?.team_members || 0}
        limit={plan?.limits?.max_team_members || 0}
      />

      {/* Delete confirmation */}
      <AppDialog open={!!confirmDelete} onOpenChange={(o) => { if (!o) setConfirmDelete(null); }}>
        <AppDialogContent maxWidth="sm:max-w-sm" hideClose>
          {shownDelete && (
            <>
              <AppDialogBody>
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold">{t("Delete")} {shownDelete.name}?</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      {assignments.filter((a) => a.team_member_id === shownDelete.id && a.assignment_status !== "removed").length > 0
                        ? t("This member has existing work assignments and will be set to Inactive to preserve history.")
                        : t("This will permanently remove the team member. This cannot be undone.")}
                    </p>
                  </div>
                </div>
              </AppDialogBody>
              <AppDialogFooter>
                <Button variant="outline" size="sm" onClick={() => setConfirmDelete(null)}>{t("Cancel")}</Button>
                <Button variant="destructive" size="sm" onClick={() => doDelete(shownDelete)}>{t("Confirm")}</Button>
              </AppDialogFooter>
            </>
          )}
        </AppDialogContent>
      </AppDialog>
      <MemberAppDialog open={showMemberApp} onOpenChange={setShowMemberApp} members={members.filter((m) => !m.is_self)} onChanged={invalidate} />
      <PortalAccessDialog open={showPortal} onOpenChange={setShowPortal} kind="team" clients={members.filter((m) => !m.is_self)} workspaceId={workspaceId} onChanged={invalidate} />
      {FeatureGateDialog}
    </div>
  );
}
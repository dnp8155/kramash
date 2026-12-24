import useSkeletonGate from "@/hooks/useSkeletonGate";
import OfflineNoData from "@/components/common/OfflineNoData";
import { cn } from "@/lib/utils";
import { leadQuotationState } from "@/lib/leadQuotation";
import { formatMoney } from "@/utils/format";
import { useState, useMemo, useEffect } from "react";
import { useT } from "@/hooks/useT";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { getBusinessTerminology } from "@/lib/businessTerminology";
import SearchInput from "@/components/common/SearchInput";
import Button from "@/components/common/Button";
import Select from "@/components/common/Select";
import EmptyState from "@/components/common/EmptyState";
import LeadsPageSkeleton from "@/components/leads/LeadsPageSkeleton";
import StatCard from "@/components/common/StatCard";
import PageHeader from "@/components/common/PageHeader";
import RoundIconButton from "@/components/common/RoundIconButton";
import { usePageTitle } from "@/hooks/usePageTitle";
import { usePageCreateAction } from "@/lib/pageCreateAction";
import LeadForm from "@/components/leads/LeadForm";
import ConvertLeadDialog from "@/components/leads/ConvertLeadDialog";
import { useToast } from "@/components/ui/use-toast";
import { invalidateEntities, patchCache } from "@/lib/queryInvalidation";
import RetryState from "@/components/common/RetryState";
import { usePartialErrorToast } from "@/hooks/usePartialErrorToast";
import { formatEventDate, formatDatesList, formatDate, isPastDate, todayISO, formatRelativeTime } from "@/lib/dates";
import { Plus, Pencil, Trash2, Phone, Mail, Calendar, CalendarClock, TrendingUp, Flame, Users, Target, CalendarPlus, ArrowRight, CheckCircle2, FileSpreadsheet, MessageCircle, History, FileText, ShieldAlert, ShieldCheck } from "lucide-react";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import LeadFollowUpStrip from "@/components/leads/LeadFollowUpStrip";
import LeadsBoard from "@/components/leads/LeadsBoard";
import LeadsInsights from "@/components/leads/LeadsInsights";
import LeadDetailsDialog from "@/components/leads/LeadDetailsDialog";
import LeadMessageDialog from "@/components/leads/LeadMessageDialog";
import LostReasonDialog from "@/components/leads/LostReasonDialog";
import LostReasonInline from "@/components/leads/LostReasonInline";
import TagMenu from "@/components/leads/TagMenu";
import { AnimatePresence, motion } from "framer-motion";
import { EASE, useReducedMotion } from "@/lib/motionVariants";
import { STATUS_STYLES, PRIORITY_STYLES, SOURCE_STYLES, LOST_REASONS } from "@/constants/leadConfig";
import { classifyFollowUps } from "@/lib/leadManager";
import { changeLeadStatus, markLeadContacted } from "@/lib/leadService";
import { exportLeadsXlsx } from "@/lib/exportUtils";
import { useFeatureGate } from "@/components/common/ProGate";
import { usePlan } from "@/hooks/usePlan";
import PlanLimitDialog from "@/components/common/PlanLimitDialog";
import PlanLimitBanner from "@/components/common/PlanLimitBanner";
import { askConfirm } from "@/lib/confirmDialog";
import { isQueuedId, discardOfflineItem } from "@/lib/offlineQueue";
import { useToday } from "@/hooks/useToday";
import { AnimatedList, AnimatedListItem } from "@/components/common/AnimatedList";

const VIEW_KEY = "kramasha:leadsView";
const readView = () => { try { const v = localStorage.getItem(VIEW_KEY); return v === "board" || v === "insights" ? v : "list"; } catch { return "list"; } };

// The pipeline board needs room for six columns, so it is offered from the lg breakpoint up.
function useIsDesktop() {
  const q = "(min-width: 1024px)";
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const h = () => setOn(m.matches);
    m.addEventListener("change", h);
    return () => m.removeEventListener("change", h);
  }, []);
  return on;
}

// The tags on a lead's card are menus too (status, priority, source), each option in its own tag colours.
const PRIORITY_OPTIONS = Object.entries(PRIORITY_STYLES).map(([value, v]) => ({ value, label: v.label, bg: v.bg, text: v.color, icon: v.icon }));
const SOURCE_OPTIONS = Object.entries(SOURCE_STYLES).map(([value, v]) => ({ value, label: v.label, bg: v.bg, text: v.color, icon: v.icon }));

export default function Leads() {
  const dayKey = useToday(); // follow-ups re-sort at the workspace midnight
  const { workspaceId, workspace } = useWorkspace();
  const term = getBusinessTerminology(workspace);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { checkFeature, FeatureGateDialog } = useFeatureGate();
  const t = useT();
  usePageTitle("Leads");

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const { plan, usage, canCreate } = usePlan();
  const [showPlanLimit, setShowPlanLimit] = useState(false);
  const [convertLead, setConvertLead] = useState(null);
  const [view, setViewState] = useState(readView);
  const [detailsId, setDetailsId] = useState(null);
  // /leads?lead=<id> (from the search bar) opens that lead's details, then the link is tidied away.
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedLeadId = searchParams.get("lead");
  useEffect(() => {
    if (!linkedLeadId) return;
    setDetailsId(linkedLeadId);
    setSearchParams((p) => { const n = new URLSearchParams(p); n.delete("lead"); return n; }, { replace: true });
  }, [linkedLeadId, setSearchParams]);
  const [messageLead, setMessageLead] = useState(null);
  const [lostLead, setLostLead] = useState(null);
  const isDesktop = useIsDesktop();
  const setView = (v) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* not remembered */ } };
  // "board" is desktop-only; on a small screen it quietly falls back to the list.
  const activeView = view === "board" && !isDesktop ? "list" : view;

  const { data, isLoading, error } = useQuery({
    queryKey: ["leads", workspaceId],
    queryFn: async () => {
      return await base44.entities.Lead.filter({ workspace_id: workspaceId }, "-created_date", 500);
    },
    enabled: !!workspaceId,
    staleTime: 15 * 1000,
    placeholderData: (prev) => prev
  });

  // Spam leads are kept out of everything (list, board, stats, follow-ups, insights); the "Spam" filter shows them.
  const allLeads = data || [];
  const leads = useMemo(() => allLeads.filter((l) => !l.is_spam), [allLeads]);
  const spamLeads = useMemo(() => allLeads.filter((l) => l.is_spam), [allLeads]);
  usePartialErrorToast(false, error, !!data);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["leads", workspaceId] });
    invalidateEntities(queryClient, ["Lead"]);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (statusFilter === "spam" ? spamLeads : leads).filter((l) => {
      if (statusFilter !== "all" && statusFilter !== "spam" && l.status !== statusFilter) return false;
      if (priorityFilter !== "all" && l.priority !== priorityFilter) return false;
      if (q && !`${l.name} ${l.phone || ""} ${l.email || ""} ${l.event_type || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [leads, spamLeads, query, statusFilter, priorityFilter]);

  const followUps = useMemo(() => classifyFollowUps(leads, todayISO()), [leads, dayKey]);
  const detailsLead = detailsId ? allLeads.find((l) => l.id === detailsId) || null : null;

  // Flag (or un-flag) a lead as spam: it leaves the list at once; undone with a message if the save fails.
  const notSentYet = (lead) => {
    if (!isQueuedId(lead.id)) return false;
    toast({ title: t("This lead hasn't been sent yet"), description: t("Try again once it's sent.") });
    return true;
  };

  const handleSpam = async (lead, on) => {
    if (notSentYet(lead)) return;
    const undo = patchCache(queryClient, ["leads", workspaceId], (d) => (Array.isArray(d) ? d.map((x) => (x.id === lead.id ? { ...x, is_spam: on } : x)) : d));
    toast({ title: on ? t("Marked as spam") : t("Moved back to leads") });
    try {
      await base44.entities.Lead.update(lead.id, { is_spam: on });
      invalidate();
    } catch {
      undo();
      toast({ title: t("Couldn't update the lead"), description: t("Please try again."), variant: "destructive" });
    }
  };

  const stats = useMemo(() => ({
    total: leads.length,
    won: leads.filter((l) => l.status === "won").length,
    hot: leads.filter((l) => l.priority === "hot").length,
    active: leads.filter((l) => !["won", "lost"].includes(l.status)).length
  }), [leads]);

  const openNew = () => {
    if (!canCreate("max_leads").allowed) { setShowPlanLimit(true); return; }
    setEditingLead(null);
    setShowForm(true);
  };
  usePageCreateAction(openNew);
  const openEdit = (l) => { setEditingLead(l); setShowForm(true); };

  const handleDelete = async (lead) => {
    if (!await askConfirm(`${t("Delete lead")} "${lead.name}"?`)) return;
    if (isQueuedId(lead.id)) { discardOfflineItem(queryClient, lead.id); toast({ title: t("Lead deleted") }); return; } // never reached the server
    const undo = patchCache(queryClient, ["leads", workspaceId], (d) => (Array.isArray(d) ? d.filter((x) => x.id !== lead.id) : d));
    toast({ title: t("Lead deleted") });
    try {
      await base44.entities.Lead.delete(lead.id);
      invalidate();
    } catch {
      undo();
      toast({ title: t("Failed to delete lead"), variant: "destructive" });
    }
  };

  // Moving to Lost asks why first (so the pipeline summary can show it); every change lands in the lead's history.
  // In the list the question opens inside the lead's card (inline); the Board keeps the dialog.
  const handleStatusChange = async (lead, newStatus, { inline = false } = {}) => {
    if (newStatus === lead.status) return;
    if (notSentYet(lead)) return; // saved offline, not on the server yet: nothing to change there
    if (newStatus === "lost") { setLostLead({ lead, inline }); return; }
    setLostLead((cur) => (cur?.lead?.id === lead.id ? null : cur)); // another status picked: close an open Lost question
    const undo = patchCache(queryClient, ["leads", workspaceId], (d) => (Array.isArray(d) ? d.map((x) => (x.id === lead.id ? { ...x, status: newStatus } : x)) : d));
    try {
      await changeLeadStatus(workspaceId, lead, newStatus);
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["lead-activities", lead.id] });
    } catch {
      undo();
      toast({ title: t("Failed to update status"), variant: "destructive" });
    }
  };

  // Shown as Lost at once and the dialog closes; the save runs behind it and is undone on screen if it fails.
  const confirmLost = async (reason, note) => {
    const lead = lostLead?.lead;
    if (!lead) return;
    const undo = patchCache(queryClient, ["leads", workspaceId], (d) => (Array.isArray(d) ? d.map((x) => (x.id === lead.id ? { ...x, status: "lost", lost_reason: reason } : x)) : d));
    setLostLead(null);
    try {
      await changeLeadStatus(workspaceId, lead, "lost", { lostReason: reason, note });
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["lead-activities", lead.id] });
    } catch {
      undo();
      toast({ title: t("Failed to update status"), variant: "destructive" });
    }
  };

  // Switching view, filter or search closes an open in-card Lost question (it would come back later out of context).
  useEffect(() => { setLostLead((cur) => (cur?.inline ? null : cur)); }, [view, statusFilter, priorityFilter, query]);

  // Priority / source straight from the tag on the card: shown at once, saved behind it, undone on screen if it fails.
  const handleFieldChange = async (lead, patch) => {
    if (notSentYet(lead)) return;
    const undo = patchCache(queryClient, ["leads", workspaceId], (d) => (Array.isArray(d) ? d.map((x) => (x.id === lead.id ? { ...x, ...patch } : x)) : d));
    try {
      await base44.entities.Lead.update(lead.id, patch);
      invalidate();
    } catch {
      undo();
      toast({ title: t("Failed to update lead"), variant: "destructive" });
    }
  };

  // Exports what is on screen (after search / filters) with each lead's history on a second sheet.
  const handleExport = async () => {
    if (!checkFeature("excel_csv_export_enabled", "Excel Export")) return;
    let activities = [];
    try { activities = await base44.entities.LeadActivity.filter({ workspace_id: workspaceId }, "-created_date", 5000); } catch { /* history sheet is skipped */ }
    exportLeadsXlsx(filtered, activities);
  };

  const callLead = async (lead) => {
    window.location.href = `tel:${String(lead.phone).replace(/[^\d+]/g, "")}`;
    try { await markLeadContacted(workspaceId, lead, "call"); invalidate(); queryClient.invalidateQueries({ queryKey: ["lead-activities", lead.id] }); } catch { /* the call still goes ahead */ }
  };

  const handleConverted = (eventId) => {
    invalidate();
    if (eventId) navigate(`/events/${eventId}`);
  };

  // The whole page is the skeleton while loading (it has its own header/stats/filters), so nothing is shown twice.
  const gate = useSkeletonGate(isLoading, !!data);
  if (gate.skeleton) return <LeadsPageSkeleton />;
  if (gate.noData && !error) return <OfflineNoData online={gate.online} />;

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <PageHeader title={t("Leads")} subtitle={t("Track and manage potential clients through your sales pipeline.")}>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
            <FileSpreadsheet className="w-4 h-4" /> {t("Export")}
          </Button>
          <Button onClick={openNew} className="max-lg:hidden" data-tour="page-add">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">{t("Add Lead")}</span>
          </Button>
        </div>
      </PageHeader>
      <PlanLimitBanner limitKey="max_leads" usageKey="leads" noun="leads used" />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label={t("Total Leads")} value={stats.total} icon={Users} tone="primary" />
        <StatCard label={t("Active")} value={stats.active} icon={Target} tone="info" />
        <StatCard label={t("Hot Leads")} value={stats.hot} icon={Flame} tone="warning" />
        <StatCard label={t("Won")} value={stats.won} icon={TrendingUp} tone="success" />
      </div>

      {activeView !== "insights" && (
        <LeadFollowUpStrip overdue={followUps.overdue} today={followUps.today} onOpen={(l) => setDetailsId(l.id)} />
      )}

      <SegmentedTabs
        items={[
          { value: "list", label: t("List") },
          ...(isDesktop ? [{ value: "board", label: t("Board") }] : []),
          { value: "insights", label: t("Insights") },
        ]}
        value={activeView}
        onChange={setView}
        layoutId="leads-view-indicator"
      />

      {activeView === "insights" ? (
        <LeadsInsights leads={leads} />
      ) : (<>
      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <SearchInput data-tour="page-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search leads...")} className="sm:w-80 sm:shrink-0" />
        <div className="flex items-center gap-2 sm:ml-auto">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="flex-1 min-w-[140px] sm:flex-none sm:w-44">
          <option value="all">{t("All Statuses")}</option>
          {Object.entries(STATUS_STYLES).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
          {(spamLeads.length > 0 || statusFilter === "spam") && <option value="spam">{t("Spam")} ({spamLeads.length})</option>}
        </Select>
        <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="flex-1 min-w-[140px] sm:flex-none sm:w-40">
          <option value="all">{t("All Priorities")}</option>
          {Object.entries(PRIORITY_STYLES).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
        </Select>
        </div>
      </div>

      {/* List */}
      {error && !data ? (
        <RetryState onRetry={() => queryClient.invalidateQueries({ queryKey: ["leads", workspaceId] })} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query || statusFilter !== "all" || priorityFilter !== "all" ? t("No leads match your filters") : t("No leads yet")}
          description={query || statusFilter !== "all" || priorityFilter !== "all" ? t("Try adjusting your search or filters.") : t("Add your first lead to start tracking potential clients.")}
          action={!query && statusFilter === "all" && priorityFilter === "all" ? (
            <Button onClick={openNew}><Plus className="w-4 h-4" /> {t("Add Lead")}</Button>
          ) : null}
        />
      ) : activeView === "board" ? (
        <LeadsBoard leads={filtered} currency={workspace?.currency} onMove={handleStatusChange} onOpen={(l) => setDetailsId(l.id)} />
      ) : (
        <AnimatedList count={filtered.length} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((lead) => {
            return (
              <AnimatedListItem key={lead.id} className="bg-card border border-border rounded-[15px] p-4 shadow-card">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <button type="button" onClick={() => setDetailsId(lead.id)} className="block max-w-full text-left"><h3 className="font-heading font-semibold text-foreground truncate hover:text-primary transition-colors">{lead.name}</h3></button>
                    {lead.event_type && <p className="text-xs text-muted-foreground mt-0.5 truncate">{lead.event_type}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 ml-2 flex-shrink-0">
                    <TagMenu value={lead.priority || "warm"} options={PRIORITY_OPTIONS} ariaLabel={t("Priority")} onChange={(v) => handleFieldChange(lead, { priority: v })} />
                  </div>
                </div>

                {(lead.is_spam || (lead.status === "lost" && lead.lost_reason) || lead.source) && (
                <div className="flex items-center gap-1.5 mb-3 flex-wrap">
                  {lead.is_spam && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-warning/10 text-warning">
                      <ShieldAlert className="w-3 h-3" /> {t("Spam")}
                    </span>
                  )}
                  {lead.status === "lost" && lead.lost_reason && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground">
                      {t(LOST_REASONS.find((r) => r.value === lead.lost_reason)?.label || lead.lost_reason)}
                    </span>
                  )}
                  {lead.source && (
                    <TagMenu value={SOURCE_STYLES[lead.source] ? lead.source : "other"} options={SOURCE_OPTIONS} ariaLabel={t("Source")} onChange={(v) => handleFieldChange(lead, { source: v })} />
                  )}
                </div>
                )}

                {/* Lost: the reason is asked right here; the card opens for it and closes back when saved or cancelled. */}
                <AnimatePresence initial={false}>
                  {lostLead?.inline && lostLead.lead.id === lead.id && (
                    <motion.div
                      key="lost"
                      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: reduce ? 0.15 : 0.3, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <LostReasonInline onCancel={() => setLostLead(null)} onConfirm={confirmLost} />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="space-y-1.5 text-sm text-muted-foreground mb-3">
                  {lead.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="flex-1 min-w-0 truncate">{lead.phone}</span>
                      <RoundIconButton onClick={() => callLead(lead)} className="shrink-0 text-primary hover:text-primary" aria-label={t("Call")} title={t("Call")}>
                        <Phone className="w-3.5 h-3.5" />
                      </RoundIconButton>
                      <RoundIconButton onClick={() => setMessageLead({ lead, channel: "whatsapp" })} className="shrink-0 text-success hover:text-success" aria-label="WhatsApp" title="WhatsApp">
                        <MessageCircle className="w-3.5 h-3.5" />
                      </RoundIconButton>
                    </div>
                  )}
                  {lead.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="flex-1 min-w-0 truncate">{lead.email}</span>
                      {/* Only when an email is saved: sends from the connected Gmail (Pro). */}
                      <RoundIconButton onClick={() => setMessageLead({ lead, channel: "email" })} className="shrink-0 text-primary hover:text-primary" aria-label={t("Email")} title={t("Email")}>
                        <Mail className="w-3.5 h-3.5" />
                      </RoundIconButton>
                    </div>
                  )}
                  {(() => {
                    const dates = (lead.event_dates && lead.event_dates.length > 0)
                      ? lead.event_dates
                      : (lead.event_date ? [lead.event_date] : []);
                    if (dates.length === 0) return null;
                    return (
                      <div className="flex items-start gap-2">
                        <Calendar className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <span className="break-anywhere">
                          {dates.length === 1 ? formatEventDate(dates[0], dates[0]) : formatDatesList(dates)}
                        </span>
                      </div>
                    );
                  })()}
                  {lead.next_followup_date && !["won", "lost"].includes(lead.status) && (() => {
                    const overdue = isPastDate(lead.next_followup_date);
                    return (
                      <div className={`flex items-center gap-2 ${overdue ? "text-warning font-medium" : ""}`}>
                        <CalendarClock className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>{t("Follow-up")} {overdue ? t("was due") : t("due")} {formatDate(lead.next_followup_date)}</span>
                      </div>
                    );
                  })()}
                  {lead.last_contacted_at && (
                    <div className="flex items-center gap-2 text-xs">
                      <History className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{t("Last contacted")} {formatRelativeTime(lead.last_contacted_at)}</span>
                    </div>
                  )}
                </div>

                {lead.budget > 0 && (
                  <div className="text-sm font-medium text-foreground mb-3">
                    {t("Budget")}: {formatMoney(lead.budget, workspace?.currency)}
                  </div>
                )}

                {lead.notes && (
                  <p className="text-xs text-muted-foreground mb-3 whitespace-pre-wrap break-anywhere">{lead.notes}</p>
                )}

                {lead.is_spam ? null : lead.status === "won" && lead.converted_event_id ? (
                  <Button variant="primary" size="sm" className="w-full mb-3" onClick={() => navigate(`/events/${lead.converted_event_id}`)}>
                    {t("Go to")} {term.workItemSingular} <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                ) : lead.status === "lost" ? null : lead.status !== "won" ? (
                  <div className="grid grid-cols-[1fr_auto] gap-2 mb-3">
                    <Button variant="primary" size="sm" className="w-full min-w-0" onClick={() => setConvertLead(lead)}>
                      <CalendarPlus className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{t("Convert to")} {term.workItemSingular}</span>
                    </Button>
                    {lead.status !== "lost" && (
                      lead.quotation_id ? (
                        <Button variant="outline" size="sm" onClick={() => navigate(`/quotation/${lead.quotation_id}`)} aria-label={t("View quotation")}>
                          <FileText className="w-3.5 h-3.5" /> {t("View quotation")}
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => { if (!notSentYet(lead)) navigate("/quotation/new", { state: leadQuotationState(lead) }); }} aria-label={t("Create quotation")}>
                          <Plus className="w-3.5 h-3.5" /> {t("Quotation")}
                        </Button>
                      )
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 mb-3 text-xs font-medium text-success">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {t("Converted")}
                  </div>
                )}
                <div className="flex items-center gap-2 pt-3 border-t border-border">
                  {/* The status lives only here now, coloured like its tag. */}
                  <Select
                    size="sm"
                    value={lead.status}
                    onChange={(e) => handleStatusChange(lead, e.target.value, { inline: true })}
                    aria-label={t("Status")}
                    className={cn("flex-1 rounded-lg font-medium border-transparent transition-colors", STATUS_STYLES[lead.status]?.bg, STATUS_STYLES[lead.status]?.text)}
                  >
                    {Object.entries(STATUS_STYLES).map(([k, v]) => <option key={k} value={k} className="bg-card text-foreground font-normal">{t(v.label)}</option>)}
                  </Select>
                  {/* Spam: a small, quiet icon right next to the status dropdown (no border, so it does not draw the eye). */}
                  <button
                    type="button"
                    data-tour="lead-spam"
                    onClick={() => handleSpam(lead, !lead.is_spam)}
                    className={cn(
                      "shrink-0 w-7 h-7 -mx-0.5 flex items-center justify-center rounded-full transition-colors",
                      lead.is_spam ? "text-success hover:bg-success/10" : "text-muted-foreground/60 hover:text-warning hover:bg-warning/10"
                    )}
                    aria-label={lead.is_spam ? t("Not spam") : t("Mark as spam")}
                    title={lead.is_spam ? t("Not spam") : t("Mark as spam")}
                  >
                    {lead.is_spam ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  </button>
                  <RoundIconButton onClick={() => setDetailsId(lead.id)} className="shrink-0" aria-label={t("History")} title={t("History")}>
                    <History className="w-3.5 h-3.5" />
                  </RoundIconButton>
                  <RoundIconButton onClick={() => openEdit(lead)} className="shrink-0" aria-label={t("Edit")}>
                    <Pencil className="w-3.5 h-3.5" />
                  </RoundIconButton>
                  <RoundIconButton
                    onClick={() => handleDelete(lead)}
                    className="shrink-0 hover:text-destructive hover:bg-destructive/5"
                    aria-label={t("Delete")}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </RoundIconButton>
                </div>
              </AnimatedListItem>
            );
          })}
        </AnimatedList>
      )}

      </>)}

      <PlanLimitDialog
        open={showPlanLimit}
        onClose={() => setShowPlanLimit(false)}
        resource="leads"
        currentUsage={usage?.leads || 0}
        limit={plan?.limits?.max_leads || 0}
      />

      <LeadForm
        open={showForm}
        onClose={() => setShowForm(false)}
        editingLead={editingLead}
        onSaved={() => {}}
      />

      <LeadDetailsDialog
        open={!!detailsLead}
        lead={detailsLead}
        onClose={() => setDetailsId(null)}
        onEdit={(l) => { setDetailsId(null); openEdit(l); }}
        onMessage={(l, channel = "whatsapp") => setMessageLead({ lead: l, channel })}
      />
      <LeadMessageDialog open={!!messageLead} lead={messageLead?.lead} channel={messageLead?.channel} onClose={() => setMessageLead(null)} />
      <LostReasonDialog open={!!lostLead && !lostLead.inline} lead={lostLead?.lead} onClose={() => setLostLead(null)} onConfirm={confirmLost} />

      <ConvertLeadDialog
        open={!!convertLead}
        lead={convertLead}
        onClose={() => setConvertLead(null)}
        onConverted={handleConverted}
      />
      {FeatureGateDialog}
    </div>
  );
}
import useSkeletonGate from "@/hooks/useSkeletonGate";
import OfflineNoData from "@/components/common/OfflineNoData";
import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import SearchInput from "@/components/common/SearchInput";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ClientsPageSkeleton from "@/components/clients/ClientsPageSkeleton";
import ClientForm from "@/components/clients/ClientForm";
import PortalAccessDialog from "@/components/clients/PortalAccessDialog";
import { Plus, Pencil, Download, Users, CalendarCheck, UserCheck, KeyRound, ArrowRight, Phone, MessageCircle, RotateCcw } from "lucide-react";
import { isArchivedClient, restoreClient } from "@/lib/personHistory";
import { assertOnline } from "@/lib/offlineGuard";
import { toast } from "@/components/ui/use-toast";
import ArchivedTag from "@/components/common/ArchivedTag";
import FilterChips from "@/components/common/FilterChips";
import { isEventFinished } from "@/lib/dates";
import { sanitizePhoneInput, whatsappNumber } from "@/lib/validation";
import { openWhatsApp } from "@/lib/openWhatsApp";
import { exportClientsXlsx } from "@/lib/exportUtils";
import { useFeatureGate } from "@/components/common/ProGate";
import StatCard from "@/components/common/StatCard";
import PageHeader from "@/components/common/PageHeader";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { useT } from "@/hooks/useT";
import { usePageTitle } from "@/hooks/usePageTitle";
import { usePageCreateAction } from "@/lib/pageCreateAction";
import { invalidateEntities, patchCache } from "@/lib/queryInvalidation";
import { staggeredAllSettledKeepCache as staggeredAllSettled } from "@/lib/staggeredLoader";
import { usePartialErrorToast } from "@/hooks/usePartialErrorToast";
import RetryState from "@/components/common/RetryState";
import { AnimatedList, AnimatedListItem } from "@/components/common/AnimatedList";

export default function Clients() {
  const { workspaceId } = useWorkspace();
  const navigate = useNavigate();
  const term = useBusinessTerminology();
  const t = useT();
  usePageTitle("Clients");

  const [query, setQuery] = useState("");
  const [show, setShow] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [showPortal, setShowPortal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const queryClient = useQueryClient();
  const { checkFeature, FeatureGateDialog } = useFeatureGate();

  const { data, isLoading, error } = useQuery({
    queryKey: ["clients", workspaceId],
    queryFn: async () => {
      const results = await staggeredAllSettled([
        () => base44.entities.Client.filter({ workspace_id: workspaceId }, "name", 500),
        () => base44.entities.Event.filter({ workspace_id: workspaceId }, "-start_date", 500)
      ]);
      const [clR, evR] = results;
      const clList = clR.status === "fulfilled" ? clR.value : [];
      const evList = evR.status === "fulfilled" ? evR.value : [];
      const counts = {};
      // Clients with something still to come (not cancelled, not all dates past) — for the "Upcoming" filter.
      const upcoming = {};
      (evList || []).forEach((e) => {
        counts[e.client_id] = (counts[e.client_id] || 0) + 1;
        if (e.status !== "cancelled" && !isEventFinished(e)) upcoming[e.client_id] = true;
      });
      return { clients: clList || [], eventCounts: counts, upcomingClients: upcoming, partialError: results.some((r) => r.status === "rejected") };
    },
    enabled: !!workspaceId,
    staleTime: 15 * 1000,
    placeholderData: (prev) => prev
  });
  const allClients = data?.clients || [];
  // Archived clients are kept (their old work still shows them) but only listed under the "Archived" filter.
  const clients = useMemo(() => allClients.filter((c) => !isArchivedClient(c)), [allClients]);
  const archivedClients = useMemo(() => allClients.filter(isArchivedClient), [allClients]);
  const eventCounts = data?.eventCounts || {};
  const upcomingClients = data?.upcomingClients || {};
  const partialError = data?.partialError;
  usePartialErrorToast(partialError, error, !!data, () => queryClient.invalidateQueries({ queryKey: ["clients", workspaceId] }));
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["clients", workspaceId] });
    invalidateEntities(queryClient, ["Client"]);
  };

  // Quick filters: every client, ones with something coming up, ones with any work, ones with none yet.
  const matchesShow = (c, v) =>
    v === "upcoming" ? !!upcomingClients[c.id] : v === "with" ? (eventCounts[c.id] || 0) > 0 : v === "none" ? !eventCounts[c.id] : true;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = show === "archived" ? archivedClients : clients;
    return source.filter((c) =>
      (show === "archived" || matchesShow(c, show)) && (!q || `${c.name} ${c.phone || ""} ${c.email || ""}`.toLowerCase().includes(q))
    );
  }, [clients, archivedClients, query, show, eventCounts, upcomingClients]);
  // The last archived client restored: back to All so the page isn't left on an empty filter.
  useEffect(() => { if (show === "archived" && archivedClients.length === 0) setShow("all"); }, [show, archivedClients.length]);
  const plural = term.workItemPlural.toLowerCase();
  const chips = [
    { value: "all", label: t("All"), count: clients.length },
    { value: "upcoming", label: t("Upcoming {x}").replace("{x}", plural), count: clients.filter((c) => matchesShow(c, "upcoming")).length },
    { value: "with", label: t("With {x}").replace("{x}", plural), count: clients.filter((c) => matchesShow(c, "with")).length },
    { value: "none", label: t("No {x} yet").replace("{x}", plural), count: clients.filter((c) => matchesShow(c, "none")).length },
    ...(archivedClients.length > 0 ? [{ value: "archived", label: t("Archived"), count: archivedClients.length }] : [])
  ];

  const [restoringId, setRestoringId] = useState(null);
  const onRestore = async (c) => {
    if (!assertOnline()) return;
    setRestoringId(c.id);
    const undo = patchCache(queryClient, ["clients", workspaceId], (d) => (d?.clients ? { ...d, clients: d.clients.map((x) => (x.id === c.id ? { ...x, status: "active", archived_at: null } : x)) } : d));
    try {
      await restoreClient(c.id);
      toast({ title: t("Client restored") });
      invalidate();
    } catch (e) {
      undo();
      toast({ title: t("Couldn't restore"), description: e?.message, variant: "destructive" });
    } finally {
      setRestoringId(null);
    }
  };

  const openNew = () => { setEditingClient(null); setShowForm(true); };
  usePageCreateAction(openNew);
  const openEdit = (c) => { setEditingClient(c); setShowForm(true); };

  const totalEvents = clients.reduce((s, c) => s + (eventCounts[c.id] || 0), 0);

  // The whole page is the skeleton while loading (it has its own header/stats), so nothing is shown twice.
  const gate = useSkeletonGate(isLoading, !!data);
  if (gate.skeleton) return <ClientsPageSkeleton />;
  if (gate.noData && !error) return <OfflineNoData online={gate.online} />;

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <PageHeader title={t("Clients")} subtitle={`${t("Manage your client directory and their")} ${term.workItemSingular.toLowerCase()} ${t("history.")}`}>
        <Button variant="outline" size="sm" onClick={() => setShowPortal(true)} data-tour="clients-portal">
          <KeyRound className="w-3.5 h-3.5" />
          <span>{t("Portal access")}</span>
        </Button>
        <Button variant="outline" size="sm" onClick={() => { if (!checkFeature("excel_csv_export_enabled", "Excel Export")) return; exportClientsXlsx(filtered, eventCounts, term); }} disabled={filtered.length === 0}>
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t("Export")}</span>
        </Button>
        <Button onClick={openNew} className="max-lg:hidden" data-tour="page-add">
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">{t("Add Client")}</span>
        </Button>
      </PageHeader>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatCard label={t("Total Clients")} value={clients.length} icon={Users} tone="primary" />
        <StatCard label={`${t("Total")} ${term.workItemPlural}`} value={totalEvents} icon={CalendarCheck} tone="info" />
        <StatCard label={`${t("With")} ${term.workItemPlural}`} value={clients.filter((c) => (eventCounts[c.id] || 0) > 0).length} icon={UserCheck} tone="success" />
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <SearchInput
          data-tour="page-search"
          placeholder={t("Search by name, phone, email")}
          className="lg:w-80 lg:shrink-0"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <FilterChips items={chips} value={show} onChange={setShow} layoutId="clients-filter" label={t("Filter clients")} />
      </div>

      {error && !data ? (
        <RetryState onRetry={invalidate} message={error?.message} />
      ) : error ? (
        <div className="text-sm text-destructive bg-destructive/5 border border-destructive/20 rounded-md px-3 py-2">
          {error?.message || t("Failed to load clients.")}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-[15px]">
          <EmptyState
            title={clients.length > 0 ? t("No clients found") : t("No clients yet")}
            description={clients.length > 0 ? t("Try a different search or filter.") : `${t("Add a client to create and manage")} ${term.workItemPlural.toLowerCase()}.`}
            action={clients.length === 0 ? <Button onClick={openNew}>+ {t("Add Client")}</Button> : null}
          />
        </div>
      ) : (
        <AnimatedList count={filtered.length} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((c) => {
            const n = eventCounts[c.id] || 0;
            const phone = sanitizePhoneInput(c.phone || "");
            const contact = [c.phone, c.email].filter(Boolean).join(" · ");
            return (
              <AnimatedListItem key={c.id} className="bg-card border border-border rounded-[15px] p-4">
                <div className="flex items-start gap-2">
                  <button onClick={() => navigate(`/clients/${c.id}`)} className="text-left min-w-0 flex-1">
                    <div className="text-[15px] font-semibold text-foreground truncate hover:underline">{c.name}</div>
                    <div className="text-xs text-muted-foreground truncate mt-0.5">{contact || t("No contact details")}</div>
                  </button>
                  {isArchivedClient(c) && <ArchivedTag />}
                  {n > 0 && (
                    <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground tabular-nums">
                      {n} {(n === 1 ? term.workItemSingular : term.workItemPlural).toLowerCase()}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/clients/${c.id}`)}
                    className="flex-1 min-w-0 h-10 rounded-full border border-primary/25 bg-primary/5 text-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-primary/10 active:bg-primary/15 transition-colors"
                  >
                    <span className="truncate">{t("View details")}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                  {isArchivedClient(c) && (
                    <button type="button" onClick={() => onRestore(c)} disabled={restoringId === c.id} className="h-10 px-3.5 rounded-full flex items-center justify-center gap-1.5 bg-card border border-border text-[13px] font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors shrink-0">
                      <RotateCcw className="w-4 h-4" /> {t("Restore")}
                    </button>
                  )}
                  {phone && !isArchivedClient(c) && (
                    <a href={`tel:${phone}`} className="w-10 h-10 rounded-full flex items-center justify-center bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0" aria-label={t("Call")} title={t("Call")}>
                      <Phone className="w-4 h-4" />
                    </a>
                  )}
                  {phone && !isArchivedClient(c) && (
                    <button type="button" onClick={() => openWhatsApp(`https://wa.me/${whatsappNumber(phone)}`)} className="w-10 h-10 rounded-full flex items-center justify-center bg-card border border-border text-success hover:bg-muted transition-colors shrink-0" aria-label="WhatsApp" title="WhatsApp">
                      <MessageCircle className="w-4 h-4" />
                    </button>
                  )}
                  <button type="button" onClick={() => openEdit(c)} className="w-10 h-10 rounded-full flex items-center justify-center bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0" aria-label={t("Edit")} title={t("Edit")}>
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              </AnimatedListItem>
            );
          })}
        </AnimatedList>
      )}

      <ClientForm
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => {}}
        client={editingClient}
        workspaceId={workspaceId}
      />
      <PortalAccessDialog open={showPortal} onOpenChange={setShowPortal} clients={clients} workspaceId={workspaceId} onChanged={invalidate} />
      {FeatureGateDialog}
    </div>
  );
}
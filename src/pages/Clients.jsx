import { useState, useMemo } from "react";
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
import { Plus, Pencil, Eye, Download, Users, CalendarCheck, UserCheck, KeyRound } from "lucide-react";
import { exportClientsXlsx } from "@/lib/exportUtils";
import { useFeatureGate } from "@/components/common/ProGate";
import StatCard from "@/components/common/StatCard";
import PageHeader from "@/components/common/PageHeader";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { useT } from "@/hooks/useT";
import { usePageTitle } from "@/hooks/usePageTitle";
import { usePageCreateAction } from "@/lib/pageCreateAction";
import { invalidateEntities } from "@/lib/queryInvalidation";
import { staggeredAllSettled } from "@/lib/staggeredLoader";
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
      (evList || []).forEach((e) => { counts[e.client_id] = (counts[e.client_id] || 0) + 1; });
      return { clients: clList || [], eventCounts: counts, partialError: results.some((r) => r.status === "rejected") };
    },
    enabled: !!workspaceId,
    staleTime: 15 * 1000,
    placeholderData: (prev) => prev
  });
  const clients = data?.clients || [];
  const eventCounts = data?.eventCounts || {};
  const partialError = data?.partialError;
  usePartialErrorToast(partialError, error, !!data, () => queryClient.invalidateQueries({ queryKey: ["clients", workspaceId] }));
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["clients", workspaceId] });
    invalidateEntities(queryClient, ["Client"]);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) =>
      `${c.name} ${c.phone || ""} ${c.email || ""}`.toLowerCase().includes(q)
    );
  }, [clients, query]);

  const openNew = () => { setEditingClient(null); setShowForm(true); };
  usePageCreateAction(openNew);
  const openEdit = (c) => { setEditingClient(c); setShowForm(true); };

  const totalEvents = Object.values(eventCounts).reduce((s, n) => s + n, 0);

  // The whole page is the skeleton while loading (it has its own header/stats), so nothing is shown twice.
  if (isLoading) return <ClientsPageSkeleton />;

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
        <StatCard label={`${t("With")} ${term.workItemPlural}`} value={Object.keys(eventCounts).length} icon={UserCheck} tone="success" />
      </div>

      <SearchInput
        data-tour="page-search"
        placeholder={t("Search by name, phone, email")}
        className="sm:max-w-xs"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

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
            title={query ? t("No clients found") : t("No clients yet")}
            description={query ? t("Try a different search term.") : `${t("Add a client to create and manage")} ${term.workItemPlural.toLowerCase()}.`}
            action={!query ? <Button onClick={openNew}>+ {t("Add Client")}</Button> : null}
          />
        </div>
      ) : (
        <div className="bg-card border border-border rounded-[15px] overflow-hidden">
          <div className="hidden sm:grid grid-cols-[1.4fr_1fr_1.4fr_1fr_96px] gap-4 items-center px-4 py-2.5 border-b border-border text-xs font-medium text-muted-foreground uppercase tracking-wide">
            <span>{t("Name")}</span>
            <span>{t("Phone")}</span>
            <span>{t("Email")}</span>
            <span>{term.workItemPlural}</span>
            <span className="text-right">{t("Actions")}</span>
          </div>
          <AnimatedList count={filtered.length}>
          {filtered.map((c) => (
            <AnimatedListItem key={c.id} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1.4fr_1fr_1.4fr_1fr_96px] gap-3 sm:gap-4 items-center px-4 py-3 border-b border-border last:border-0 hover:bg-muted/40 transition-colors">
              <button onClick={() => navigate(`/clients/${c.id}`)} className="text-left min-w-0">
                <div className="text-sm font-medium text-foreground truncate">{c.name}</div>
                <div className="text-xs text-muted-foreground sm:hidden">{c.phone || c.email || "—"}</div>
              </button>
              <span className="text-sm text-foreground hidden sm:block truncate min-w-0">{c.phone || "—"}</span>
              <span className="text-sm text-muted-foreground hidden sm:block truncate min-w-0">{c.email || "—"}</span>
              <span className="text-sm text-foreground hidden sm:block min-w-0">{eventCounts[c.id] || 0}</span>
              <div className="flex items-center gap-1 justify-self-end">
                <Button variant="outline" size="icon" aria-label={t("View")} onClick={() => navigate(`/clients/${c.id}`)}>
                  <Eye className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="icon" aria-label={t("Edit")} onClick={() => openEdit(c)}>
                  <Pencil className="w-4 h-4" />
                </Button>
              </div>
            </AnimatedListItem>
          ))}
          </AnimatedList>
        </div>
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
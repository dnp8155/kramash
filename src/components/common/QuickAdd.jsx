// Quick-add dialogs (team member, team role, service, event/work types) that can be opened
// from anywhere — the setup banner, Rate Estimator, Event details — without leaving the page.
// Usage: const { open, dialogs } = useQuickAdd({ onChanged }); open("team"); ... {dialogs}
import { useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { loadTeamMembers, loadRoles } from "@/lib/teamService";
import { formatMoney } from "@/utils/format";
import { base44 } from "@/api/base44Client";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { usePlan } from "@/hooks/usePlan";
import { useT } from "@/hooks/useT";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { invalidateEntities, upsertSortedByName } from "@/lib/queryInvalidation";
import { getDefaultEventTypes } from "@/lib/eventTypeService";
import { toast } from "@/components/ui/use-toast";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import PlanLimitDialog from "@/components/common/PlanLimitDialog";
import TeamMemberForm from "@/components/team/TeamMemberForm";
import TeamRoleForm from "@/components/team/TeamRoleForm";
import ServiceForm from "@/components/services/ServiceForm";
import EventTypeManager from "@/components/preferences/EventTypeManager";

const LIMITS = {
  team: { key: "max_team_members", resource: "team members", usage: "team_members" },
  service: { key: "max_services", resource: "services", usage: "services" }
};

// What the "View" / "Review" button in the setup checklist opens: the current list in a dialog, on the same page (like Event types),
// with Edit on each row and an Add button, instead of leaving the page.
const LISTS = {
  team: { title: "Your team", empty: "No team members yet.", add: "Add team member" },
  role: { title: "Team roles", empty: "No roles yet.", add: "Add role" },
  service: { title: "Your services", empty: "No services yet.", add: "Add service" },
};

// Roles, services and event types start with ready-made samples: say so, so nobody wonders where they came from.
function SampleNote() {
  const t = useT();
  return (
    <p className="mb-3 rounded-xl bg-primary/5 border border-primary/15 px-3 py-2 text-xs text-foreground">
      {t("These are samples to get you started. Edit, remove or add your own anytime.")}
    </p>
  );
}

// Same test as the setup card: the workspace has its own list of types saved.
function hasSavedTypes(workspace) {
  try { return JSON.parse(workspace?.event_types || "[]").filter(Boolean).length > 0; } catch { return false; }
}

function ListDialog({ kind, open, onClose, onAdd, onEdit, workspaceId, currency }) {
  const t = useT();
  const cfg = LISTS[kind] || LISTS.team;
  const { data, isLoading } = useQuery({
    queryKey: ["setup-list", kind, workspaceId],
    enabled: !!workspaceId && open && !!LISTS[kind],
    queryFn: async () => {
      if (kind === "team") return loadTeamMembers(workspaceId);
      if (kind === "role") return loadRoles(workspaceId);
      return base44.entities.Service.filter({ workspace_id: workspaceId }, "name", 500);
    },
  });
  const rows = data || [];
  const sub = (r) => {
    const rate = Number(r.default_rate) > 0 ? formatMoney(Number(r.default_rate), currency) : "";
    if (kind === "team") return [r.profession, r.is_self ? t("You") : "", r.status === "inactive" ? t("Inactive") : ""].filter(Boolean).join(" · ");
    return [rate, r.rate_type, r.status === "inactive" ? t("Inactive") : ""].filter(Boolean).join(" · ");
  };
  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose()}>
      <AppDialogContent maxWidth="max-w-md">
        <AppDialogHeader>
          <AppDialogTitle>{t(cfg.title)}</AppDialogTitle>
          <AppDialogDescription>{rows.length ? `${rows.length} ${t("in total")}` : t(cfg.empty)}</AppDialogDescription>
        </AppDialogHeader>
        <AppDialogBody>
          {kind !== "team" && rows.length > 0 && <SampleNote />}
          {isLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 rounded-xl bg-muted animate-pulse motion-reduce:animate-none" />)}</div>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-foreground truncate">{r.name}</div>
                    {sub(r) && <div className="text-xs text-muted-foreground truncate">{sub(r)}</div>}
                  </div>
                  <button type="button" onClick={() => onEdit(r)} aria-label={t("Edit")} title={t("Edit")} className="w-8 h-8 shrink-0 rounded-full border border-border bg-card flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </AppDialogBody>
        <AppDialogFooter>
          <Button type="button" variant="outline" onClick={onAdd}><Plus className="w-3.5 h-3.5" /> {t(cfg.add)}</Button>
          <Button type="button" onClick={onClose}>{t("Done")}</Button>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  );
}

export function useQuickAdd({ onChanged } = {}) {
  const t = useT();
  const queryClient = useQueryClient();
  const term = useBusinessTerminology();
  const { workspace, workspaceId, setWorkspace } = useWorkspace();
  const { plan, usage, canCreate, reload } = usePlan();
  const [active, setActive] = useState(null); // "team" | "role" | "service" | "types"
  const [viewing, setViewing] = useState(null); // "team" | "role" | "service": the list dialog
  const [editing, setEditing] = useState(null); // { kind, record } while a row from that list is being edited
  const [limit, setLimit] = useState(null); // LIMITS entry when the plan cap blocks an add

  const open = useCallback((kind) => {
    const cap = LIMITS[kind];
    if (cap && !canCreate(cap.key).allowed) { setLimit(cap); return; }
    setActive(kind);
  }, [canCreate]);

  const close = () => { setActive(null); setEditing(null); };
  const view = useCallback((kind) => setViewing(kind), []);

  // A NEW team member / role / service ticks its setup step at once: bump the cached counts the
  // checklist reads, then the refetch below confirms them from the server.
  const showNewInSetup = (kind, saved) => {
    if (editing || !saved?.id || !workspaceId) return;
    const usageKey = { team: "team_members", service: "services" }[kind];
    if (usageKey) {
      queryClient.setQueryData(["plan-usage", workspaceId], (old) => (old ? { ...old, [usageKey]: (old[usageKey] || 0) + 1 } : old));
    }
    if (kind === "role") {
      queryClient.setQueryData(["team", "roles", workspaceId], (old) => upsertSortedByName(old, saved));
    }
  };

  const changed = (entities, saved, kind = active) => {
    if (kind !== "service") showNewInSetup(kind, saved); // services were shown at their optimistic save
    invalidateEntities(queryClient, entities);
    queryClient.invalidateQueries({ queryKey: ["setup-list"] });
    reload();
    onChanged?.(kind, saved);
  };

  // Deleted or archived from an Edit form opened here: refresh the list and the setup card.
  const removed = (entities, kind) => {
    invalidateEntities(queryClient, entities);
    queryClient.invalidateQueries({ queryKey: ["setup-list"] });
    reload();
    onChanged?.(kind, null);
  };

  // Event types only count as "set" once saved; persist the shown defaults when the user confirms them.
  const [savingTypes, setSavingTypes] = useState(false);
  const finishTypes = async () => {
    if (!workspace?.event_types && workspace?.id) {
      setSavingTypes(true);
      try {
        const defaults = JSON.stringify(getDefaultEventTypes(workspace.business_category));
        await base44.entities.Workspace.update(workspace.id, { event_types: defaults });
        setWorkspace((w) => (w ? { ...w, event_types: defaults } : w));
      } catch (e) {
        toast({ title: t("Failed to save"), description: e?.message, variant: "destructive" });
        setSavingTypes(false);
        return;
      }
      setSavingTypes(false);
    }
    onChanged?.("types");
    close();
  };

  const dialogs = (
    <>
      <ListDialog
        kind={viewing}
        open={!!viewing && !active && !editing}
        onClose={() => setViewing(null)}
        onAdd={() => open(viewing)}
        onEdit={(record) => setEditing({ kind: viewing, record })}
        workspaceId={workspaceId}
        currency={workspace?.currency}
      />
      <TeamMemberForm
        open={active === "team" || editing?.kind === "team"}
        member={editing?.kind === "team" ? editing.record : null}
        onClose={close}
        onSaved={(saved) => changed(["TeamMember"], saved, "team")}
        onRemoved={() => removed(["TeamMember"], "team")}
        workspaceId={workspaceId}
      />
      <TeamRoleForm
        open={active === "role" || editing?.kind === "role"}
        role={editing?.kind === "role" ? editing.record : null}
        onClose={close}
        onSaved={(saved, opts) => { if (!opts?.optimistic) changed(["TeamRole"], saved, "role"); }}
        onRemoved={() => removed(["TeamRole"], "role")}
        workspaceId={workspaceId}
      />
      <ServiceForm
        open={active === "service" || editing?.kind === "service"}
        service={editing?.kind === "service" ? editing.record : null}
        onClose={close}
        onSaved={(saved, opts) => { if (opts?.optimistic) { showNewInSetup("service", saved); onChanged?.("service", saved, { optimistic: true }); } else changed(["Service"], saved, "service"); }}
        onSaveFailed={() => { reload(); invalidateEntities(queryClient, ["Service"]); onChanged?.("service", null); }}
        onRemoved={() => removed(["Service"], "service")}
        workspaceId={workspaceId}
        gstEnabled={!!workspace?.gst_enabled}
      />
      <AppDialog open={active === "types"} onOpenChange={(o) => !o && close()}>
        <AppDialogContent maxWidth="max-w-md">
          <AppDialogHeader>
            <AppDialogTitle>{term.workItemSingular} {t("types")}</AppDialogTitle>
            <AppDialogDescription>
              {t("Choose the kinds of {items} you handle.").replace("{items}", term.workItemPlural.toLowerCase())}
            </AppDialogDescription>
          </AppDialogHeader>
          <AppDialogBody>
            {hasSavedTypes(workspace) && <SampleNote />}
            <EventTypeManager workspace={workspace} />
          </AppDialogBody>
          <AppDialogFooter>
            <Button type="button" onClick={finishTypes} disabled={savingTypes}>{savingTypes ? t("Saving…") : t("Done")}</Button>
          </AppDialogFooter>
        </AppDialogContent>
      </AppDialog>
      <PlanLimitDialog
        open={!!limit}
        onClose={() => setLimit(null)}
        resource={limit?.resource}
        currentUsage={limit ? usage?.[limit.usage] || 0 : 0}
        limit={limit ? plan?.limits?.[limit.key] || 0 : 0}
      />
    </>
  );

  return { open, view, dialogs };
}

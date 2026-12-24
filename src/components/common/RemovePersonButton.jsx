import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useT } from "@/hooks/useT";
import { useBusinessTerminology } from "@/hooks/useBusinessTerminology";
import { askConfirm } from "@/lib/confirmDialog";
import { assertOnline } from "@/lib/offlineGuard";
import { toast } from "@/components/ui/use-toast";
import { patchCache, invalidateRelated } from "@/lib/queryInvalidation";
import { loadPersonHistory, removeAction, describeHistory, isHistoryRefusal } from "@/lib/personHistory";

// The one Delete / Archive button, bottom-left in the Edit dialogs of clients, team members, services and roles.
// No history → "Delete" (gone for good). Any history → "Archive" (hidden, everything kept, restore anytime).
// kind: "client" | "team" | "service" | "role". onDone(action) runs after the change: "deleted" | "archived".
// onOptimistic(action, patch) lets a page with its own copy of the list update it at once; it returns an undo.
const KINDS = {
  client: { entity: "Client", listKey: "clients", listField: "clients", person: true, fallbackName: "this client",
    archivedPatch: () => ({ status: "archived", archived_at: new Date().toISOString() }), isArchived: (r) => r.status === "archived",
    archivedToast: "Client archived", deletedToast: "Client deleted" },
  team: { entity: "TeamMember", listKey: "team", listField: "members", person: true, fallbackName: "this member",
    archivedPatch: () => ({ status: "inactive" }), isArchived: (r) => r.status === "inactive",
    archivedToast: "Member archived", deletedToast: "Member deleted" },
  service: { entity: "Service", person: false, fallbackName: "this service",
    archivedPatch: () => ({ status: "inactive" }), isArchived: (r) => r.status === "inactive",
    archivedToast: "Service archived", deletedToast: "Service deleted" },
  role: { entity: "TeamRole", person: false, fallbackName: "this role",
    archivedPatch: () => ({ status: "inactive" }), isArchived: (r) => r.status === "inactive",
    archivedToast: "Role archived", deletedToast: "Role deleted" },
};
export default function RemovePersonButton({ kind, record, workspaceId, onDone, onBusyChange, onOptimistic, disabled }) {
  const t = useT();
  const term = useBusinessTerminology();
  const queryClient = useQueryClient();
  const [counts, setCounts] = useState(null);
  const [busy, setBusy] = useState(false);
  const id = record?.id;

  useEffect(() => {
    let alive = true;
    setCounts(null);
    if (!id) return undefined;
    loadPersonHistory(kind, id)
      .then((c) => { if (alive) setCounts(c || {}); })
      // Can't tell (offline, error): play safe and offer Archive, never Delete.
      .catch(() => { if (alive) setCounts({ unknown: 1 }); });
    return () => { alive = false; };
  }, [kind, id]);

  const cfg = KINDS[kind];
  if (!id || !cfg) return null;
  const hasHistory = removeAction(counts) === "archive";
  // Already archived / inactive: Restore (or turning it back on) lives on the list. A switched-off service or role
  // that was never used can still be deleted for good, so old samples don't pile up.
  if (cfg.isArchived(record) && (cfg.person || !counts || hasHistory)) return null;
  const label = hasHistory ? t("Archive") : t("Delete");
  const name = record.name || t(cfg.fallbackName);
  const listKey = cfg.listKey ? [cfg.listKey, workspaceId] : null;
  const archivedPatch = cfg.archivedPatch();

  const onClick = async () => {
    if (!assertOnline()) return;
    const what = counts && !counts.unknown
      ? describeHistory(kind, counts, { t, workSingular: term.workItemSingular.toLowerCase(), workPlural: term.workItemPlural.toLowerCase() })
      : "";
    const message = hasHistory
      ? cfg.person
        ? `${what ? t("Their {what} stay.").replace("{what}", what) : t("Everything linked to them stays.")} ${t("You can restore them anytime.")}`
        : `${what ? t("Used in {what}, which stay as they are.").replace("{what}", what) : t("Everything it's used in stays as it is.")} ${t("It's hidden from new work. Turn it back on anytime.")}`
      : t("This can't be undone.");
    const ok = await askConfirm(message, {
      title: (hasHistory ? t("Archive {name}?") : t("Delete {name}?")).replace("{name}", name),
      confirmLabel: label,
      destructive: true,
    });
    if (!ok || !assertOnline()) return;

    setBusy(true);
    onBusyChange?.(true);
    const undoCache = listKey && cfg.listField
      ? patchCache(queryClient, listKey, (d) => {
          if (!d || !Array.isArray(d[cfg.listField])) return d;
          const list = d[cfg.listField];
          return { ...d, [cfg.listField]: hasHistory ? list.map((x) => (x.id === id ? { ...x, ...archivedPatch } : x)) : list.filter((x) => x.id !== id) };
        })
      : () => {};
    // A page that keeps its own copy of the list (Preferences) changes it at once too.
    const undoLocal = onOptimistic?.(hasHistory ? "archived" : "deleted", archivedPatch) || (() => {});
    const undo = () => { undoCache(); undoLocal(); };
    try {
      if (hasHistory) {
        await base44.entities[cfg.entity].update(id, archivedPatch);
        toast({ title: t(cfg.archivedToast), description: cfg.person ? t("You can restore them anytime.") : undefined });
      } else {
        await base44.entities[cfg.entity].delete(id);
        toast({ title: t(cfg.deletedToast) });
      }
      if (listKey) queryClient.invalidateQueries({ queryKey: listKey });
      invalidateRelated(queryClient, cfg.entity);
      onDone?.(hasHistory ? "archived" : "deleted");
    } catch (e) {
      undo();
      toast({
        title: hasHistory ? t("Couldn't archive") : t("Couldn't delete"),
        description: isHistoryRefusal(e) ? t(cfg.person ? "They now have history, so archive them instead." : "It's in use now, so archive it instead.") : e?.message,
        variant: "destructive",
      });
      // Someone added history meanwhile: look again so the button turns into Archive.
      if (isHistoryRefusal(e)) loadPersonHistory(kind, id).then(setCounts).catch(() => {});
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy || !counts}
      className="sm:mr-auto h-10 px-2 sm:-ml-2 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50 transition-colors"
    >
      {counts ? label : "…"}
    </button>
  );
}

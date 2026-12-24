import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogBody, AppDialogFooter } from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import { toast } from "@/components/ui/use-toast";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { assertOnline } from "@/lib/offlineGuard";
import { invalidateEntities } from "@/lib/queryInvalidation";
import { loadEarlierEntries, linkEntriesToMember } from "@/lib/linkServiceProviders";
import { formatDate } from "@/lib/dates";
import { useT } from "@/hooks/useT";

function useEarlierEntries(member) {
  const { workspaceId } = useWorkspace();
  return useQuery({
    queryKey: ["link-earlier-services", workspaceId, member?.id, member?.name],
    queryFn: () => loadEarlierEntries(workspaceId, member),
    enabled: !!workspaceId && !!member?.id && !member?.is_self,
    staleTime: 0,
    retry: false,
  });
}

// The list and the one button.
function LinkDialog({ open, member, entries, events, onClose, onLinked }) {
  const t = useT();
  const queryClient = useQueryClient();
  const { workspaceId } = useWorkspace();
  const [busy, setBusy] = useState(false);

  const link = async () => {
    if (!assertOnline()) return;
    setBusy(true);
    const { linked, failed } = await linkEntriesToMember(entries, member.id);
    setBusy(false);
    invalidateEntities(queryClient, ["EventServiceAssignment", "TeamMember"]);
    queryClient.invalidateQueries({ queryKey: ["team-member", member.id, workspaceId] });
    queryClient.invalidateQueries({ queryKey: ["link-earlier-services"] });
    toast(failed
      ? { title: `${linked} ${t("linked")}, ${failed} ${t("could not be linked. Try again.")}`, variant: "destructive" }
      : { title: `${linked} ${linked === 1 ? t("service entry linked to") : t("service entries linked to")} ${member.name}` });
    onLinked?.();
    onClose?.();
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && !busy && onClose?.()}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>{`${t("Link earlier services to")} ${member?.name || ""}`}</AppDialogTitle>
        </AppDialogHeader>
        <AppDialogBody className="space-y-3">
          <ul className="space-y-1.5">
            {entries.map((a) => {
              const ev = events?.[a.event_id];
              return (
                <li key={a.id} className="rounded-md border border-border px-3 py-2 text-sm">
                  <span className="font-medium">{a.service_name_snapshot || t("Service")}</span>
                  <span className="text-muted-foreground">
                    {ev ? ` · ${ev.title}` : ""}{ev?.start_date ? ` · ${formatDate(ev.start_date)}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">{t("Only the link changes. Amounts and payments stay the same.")}</p>
        </AppDialogBody>
        <AppDialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>{t("Cancel")}</Button>
          <Button type="button" onClick={link} disabled={busy || entries.length === 0}>
            {busy ? t("Linking…") : `${t("Link")} ${entries.length} ${entries.length === 1 ? t("entry") : t("entries")}`}
          </Button>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  );
}

// On the team member's page: a small box when earlier service entries carry his name. Nothing shows when there are none.
export function LinkEarlierServicesBox({ member }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { data } = useEarlierEntries(member);
  const entries = data?.entries || [];
  if (!entries.length) return null;
  const n = entries.length;
  return (
    <>
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 flex items-center gap-3">
        <Link2 className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="flex-1 text-sm text-foreground">
          {n === 1
            ? `${t("1 earlier service entry is named")} "${member.name}". ${t("Link it to him?")}`
            : `${n} ${t("earlier service entries are named")} "${member.name}". ${t("Link them to him?")}`}
        </p>
        <Button type="button" size="sm" onClick={() => setOpen(true)}>{t("Review")}</Button>
      </div>
      <LinkDialog open={open} member={member} entries={entries} events={data?.events} onClose={() => setOpen(false)} />
    </>
  );
}

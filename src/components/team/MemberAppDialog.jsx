import { useEffect, useMemo, useState } from "react";
import { Orbit, CheckCircle2, Clock, RotateCcw, Power, EyeOff } from "lucide-react";
import { AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter } from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import SearchInput from "@/components/common/SearchInput";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { friendlyError } from "@/lib/friendlyError";
import { askConfirm } from "@/lib/confirmDialog";
import { useT } from "@/hooks/useT";
import { FadeSwap } from "@/components/common/SmoothSwap";
import Collapse from "@/components/common/Collapse";
import { AnimatedList, AnimatedListItem } from "@/components/common/AnimatedList";

// "Their Kramasha app" for the whole team in one place (Team page, beside Portal access): each member's on/off switch
// and whether they accepted. Same rules as the section on a member's own page (MemberAppSection).
export default function MemberAppDialog({ open, onOpenChange, members, onChanged }) {
  const t = useT();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  // Changes made here show straight away, before the list reloads.
  const [local, setLocal] = useState({});
  // Fresh data from the server wins again (they may have accepted meanwhile).
  useEffect(() => { setLocal({}); }, [members, open]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (members || [])
      .filter((m) => (m.status || "active") === "active") // inactive members are never asked
      .map((m) => ({ ...m, ...(local[m.id] || {}) }))
      .filter((m) => !q || `${m.name} ${m.email || ""}`.toLowerCase().includes(q))
      .sort((a, b) => Number(!!b.member_app_sharing) - Number(!!a.member_app_sharing) || (a.name || "").localeCompare(b.name || ""));
  }, [members, query, local]);
  const onCount = rows.filter((m) => m.member_app_sharing).length;
  const showingCount = rows.filter((m) => m.member_app_sharing && m.member_app_status === "accepted").length;

  // Instant: the row and the message change the moment it is tapped; the save runs in the background and the row
  // goes back (with the reason) only if it fails.
  const save = (m, patch, message) => {
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, m[k] ?? null]));
    setLocal((l) => ({ ...l, [m.id]: { ...(l[m.id] || {}), ...patch } }));
    if (message) toast({ title: message });
    base44.entities.TeamMember.update(m.id, patch)
      .then(() => onChanged?.())
      .catch((e) => {
        setLocal((l) => ({ ...l, [m.id]: { ...(l[m.id] || {}), ...before } }));
        toast({ title: t("Couldn't update"), description: /member_app/i.test(e?.message || "") ? t("This needs the latest server update. Please try again later.") : friendlyError(e), variant: "destructive" });
      });
  };

  const turnOff = async (m) => {
    if (!(await askConfirm(t("Stop showing your bookings in {name}'s Kramasha app? They disappear from their app straight away.").replace("{name}", m.name), { title: t("Turn off?"), confirmLabel: t("Turn off"), destructive: true }))) return;
    save(m, { member_app_sharing: false }, t("Turned off"));
  };

  const statusOf = (m) => {
    if (!m.member_app_sharing) return null;
    if (m.member_app_status === "accepted") return <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="w-3 h-3" />{t("Showing")}</span>;
    if (m.member_app_status === "declined") return <span className="inline-flex items-center gap-1 text-muted-foreground"><EyeOff className="w-3 h-3" />{t("Not now")}</span>;
    return <span className="inline-flex items-center gap-1 text-muted-foreground"><Clock className="w-3 h-3" />{t("Waiting")}</span>;
  };

  return (
    <AppDialog open={open} onOpenChange={onOpenChange}>
      <AppDialogContent maxWidth="sm:max-w-xl">
        <AppDialogHeader>
          <AppDialogTitle className="flex items-center gap-2"><Orbit className="w-[18px] h-[18px] text-outside" />{t("Their Kramasha app")}</AppDialogTitle>
          <AppDialogDescription>
            {t("Show the work you book them for in their own Kramasha app, once they accept.")}{" "}
            {t("{on} on, {showing} showing.").replace("{on}", onCount).replace("{showing}", showingCount)}
          </AppDialogDescription>
        </AppDialogHeader>
        <AppDialogBody className="space-y-3">
          {(members || []).length > 6 && <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search team members")} />}
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("No team members yet.")}</p>
          ) : (
            <AnimatedList count={rows.length} className="divide-y divide-border rounded-xl border border-border">
              {rows.map((m) => {
                const email = (m.email || "").trim();
                return (
                  <AnimatedListItem key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-foreground truncate">{m.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{email || <span className="text-warning">{t("Add their email on their page first")}</span>}</div>
                      <Collapse open={!!m.member_app_sharing}><div className="text-xs mt-0.5"><FadeSwap id={m.member_app_status || "waiting"} className="inline-flex">{statusOf(m)}</FadeSwap></div></Collapse>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {m.member_app_sharing && m.member_app_status === "declined" && (
                        <Button variant="outline" size="sm" aria-label={t("Ask again")} onClick={() => save(m, { member_app_status: null, member_app_user_id: null }, t("Asked again"))}>
                          <RotateCcw className="w-3.5 h-3.5" /><span className="hidden sm:inline">{t("Ask again")}</span>
                        </Button>
                      )}
                      <FadeSwap as="div" id={m.member_app_sharing ? "on" : "off"}>
                      {m.member_app_sharing ? (
                        <Button variant="outline" size="sm" onClick={() => turnOff(m)}>
                          <Power className="w-3.5 h-3.5" /> {t("Turn off")}
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => save(m, { member_app_sharing: true }, t("Turned on"))} disabled={!email}>
                          <Orbit className="w-3.5 h-3.5" /> {t("Turn on")}
                        </Button>
                      )}
                      </FadeSwap>
                    </div>
                  </AnimatedListItem>
                );
              })}
            </AnimatedList>
          )}
        </AppDialogBody>
        <AppDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("Done")}</Button>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  );
}

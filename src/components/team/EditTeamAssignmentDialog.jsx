import { useState, useEffect, useMemo, useRef } from "react";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import DialogContextCard from "@/components/common/DialogContextCard";
import { fmtShort } from "@/components/common/DateRangeChips";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { Label } from "@/components/ui/label";
import { RATE_TYPES } from "@/constants/teamConfig";
import { formatMoney } from "@/utils/format";
import { CURRENCY_SYMBOLS } from "@/constants/financeConfig";
import { Info, Crown, Plus, Check } from "lucide-react";
import { isSelfMember } from "@/lib/teamService";
import { suggestedRate } from "@/lib/suggestedRate";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateEntity, invalidateEntities } from "@/lib/queryInvalidation";
import { getMemberTypes } from "@/lib/memberTypeService";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { assertOnline } from "@/lib/offlineGuard";
import { useT } from "@/hooks/useT";
import { useWorkspace } from "@/lib/WorkspaceContext";
import TeamRoleForm from "@/components/team/TeamRoleForm";
import { invalidateRelated } from "@/lib/queryInvalidation";

export default function EditTeamAssignmentDialog({
  open, onClose, onSaved,
  assignment, event, workspace,
  member, roles: rolesProp = [],
  members = [], assignments = [], transactions = []
}) {
  const t = useT();
  const { toast } = useToast();
  const { workspaceId, workspace: ctxWorkspace } = useWorkspace();
  const currency = (workspace || ctxWorkspace)?.currency || "INR";
  const [roleFormOpen, setRoleFormOpen] = useState(false);
  const [addedRoles, setAddedRoles] = useState([]);
  const roles = useMemo(() => [...rolesProp, ...addedRoles.filter((a) => !rolesProp.some((r) => r.id === a.id))], [rolesProp, addedRoles]);
  const [memberId, setMemberId] = useState("");
  const [roleId, setRoleId] = useState("");
  const [memberTypeId, setMemberTypeId] = useState("");
  const [agreedRate, setAgreedRate] = useState("");
  const [rateType, setRateType] = useState("Per Event");
  const [workingDates, setWorkingDates] = useState([]);
  const [notes, setNotes] = useState("");
  const { saving, start, stop } = useSubmitGuard();
  const [error, setError] = useState("");
  const [rateManuallyEdited, setRateManuallyEdited] = useState(false);
  const queryClient = useQueryClient();

  const memberTypes = useMemo(() => getMemberTypes(workspace), [workspace]);

  const eventDates = useMemo(() => {
    const dates = event?.event_dates?.length ? event.event_dates : (event?.start_date ? [event.start_date] : []);
    return [...dates].sort();
  }, [event]);

  // Load the assignment once per open (or when a different assignment is opened). A background
  // refetch hands back a new object for the same assignment — that must not reset in-progress edits.
  const loadedKey = useRef(null);
  useEffect(() => {
    const key = open && assignment ? assignment.id : null;
    if (key === loadedKey.current) return;
    loadedKey.current = key;
    if (key) {
      setError("");
      setMemberId(assignment.team_member_id || "");
      setRoleId(assignment.role_id || "");
      setMemberTypeId(assignment.member_type_id || "");
      setAgreedRate(String(assignment.agreed_rate ?? ""));
      setRateType(assignment.rate_type || "Per Event");
      setWorkingDates(Array.isArray(assignment.working_dates) ? [...assignment.working_dates].sort() : []);
      setNotes(assignment.notes || "");
      setRateManuallyEdited(false);
    }
  }, [open, assignment]);

  const selectedRole = roles.find((r) => r.id === roleId);
  const roleRate = selectedRole?.default_rate;
  const roleRateConfigured = selectedRole != null && Number(selectedRole.default_rate) > 0;

  const calcSuggested = suggestedRate;

  const toggleWorkingDate = (date) => {
    const has = workingDates.includes(date);
    const next = has ? workingDates.filter((d) => d !== date) : [...workingDates, date].sort();
    setWorkingDates(next);
    if (rateType === "Per Day" && !rateManuallyEdited && roleRate != null) {
      setAgreedRate(calcSuggested("Per Day", roleRate, next.length || 1));
    }
  };

  const onRateTypeChange = (newType) => {
    setRateType(newType);
    if (!rateManuallyEdited && roleRate != null) {
      const days = workingDates.length || 1;
      setAgreedRate(calcSuggested(newType, roleRate, days));
    }
  };

  // Payments are recorded against the person, so the member can only be swapped while none exist.
  const hasPayments = !!assignment && transactions.some((tx) =>
    tx.team_assignment_id === assignment.id && tx.transaction_type === "TEAM_PAYMENT" && tx.status === "ACTIVE");
  const alreadyOnEvent = (id) => assignments.some((a) =>
    a.event_id === assignment?.event_id && a.id !== assignment?.id && a.team_member_id === id && a.assignment_status !== "removed");
  const swappableMembers = members.filter((m) => m.id === assignment?.team_member_id || (m.status !== "inactive" && !alreadyOnEvent(m.id)));
  const canChangeMember = !hasPayments && swappableMembers.length > 1;
  const currentMember = members.find((m) => m.id === memberId) || member;

  // Picking a different person re-suggests role and rate from their profile, like a fresh assignment.
  const onMemberChange = (id) => {
    setMemberId(id);
    const m = members.find((x) => x.id === id);
    if (!m) return;
    setRateManuallyEdited(false);
    const rid = m.role_id || "";
    const role = roles.find((r) => r.id === rid);
    setRoleId(rid);
    if (role) {
      const rt = role.rate_type || "Per Event";
      setRateType(rt);
      setAgreedRate(calcSuggested(rt, role.default_rate, workingDates.length || 1));
    }
  };

  const onRoleChange = (id, created) => {
    setRoleId(id);
    const r = created || roles.find((x) => x.id === id);
    if (r && !rateManuallyEdited) {
      const rt = r.rate_type || rateType;
      setRateType(rt);
      const days = workingDates.length || 1;
      setAgreedRate(calcSuggested(rt, r.default_rate, days));
    }
  };

  // A role created from here joins the list and is selected right away.
  const onRoleCreated = (saved) => {
    if (!saved?.id) return;
    setAddedRoles((prev) => [...prev, saved]);
    invalidateRelated(queryClient, "TeamRole");
    onRoleChange(saved.id, saved);
  };

  const onRateChange = (val) => {
    setAgreedRate(val);
    setRateManuallyEdited(true);
  };

  const validate = () => {
    if (!memberId) return t("Please select a team member.");
    if (memberId !== assignment?.team_member_id) {
      if (hasPayments) return t("Payments are already recorded for this assignment, so the team member can't be changed.");
      if (alreadyOnEvent(memberId)) return t("This member is already assigned to this event.");
    }
    if (!roleId) return t("Please select a role.");
    if (!rateType) return t("Please select a rate type.");
    if (workingDates.length === 0) return t("Please select at least one working date.");
    const amt = Number(agreedRate);
    if (agreedRate === "" || isNaN(amt) || amt < 0) return t("Rate must be a valid non-negative number.");
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    if (!assertOnline()) return;
    if (!start()) return;
    setError("");
    try {
      const role = roles.find((r) => r.id === roleId);
      const mType = memberTypes.find((mt) => mt.id === memberTypeId);
      const sortedDates = [...workingDates].sort();
      const payload = {
        role_id: roleId || null,
        team_member_id: memberId,
        role_name_snapshot: role?.name || currentMember?.profession || assignment?.role_name_snapshot || "",
        member_type_id: memberTypeId || "",
        member_type_snapshot: mType?.title || "",
        agreed_rate: Number(agreedRate) || 0,
        rate_type: rateType,
        working_dates: sortedDates,
        booking_start_date: sortedDates[0] || event?.start_date || "",
        booking_end_date: sortedDates[sortedDates.length - 1] || sortedDates[0] || event?.start_date || "",
        notes: notes.trim()
      };
      // Show the new rate/details and close at once; the save runs in the background and is undone if it fails.
      onSaved?.({ ...assignment, ...payload }, { silent: true });
      onClose?.();
      stop();
      let saved;
      try {
        saved = await base44.entities.EventTeamAssignment.update(assignment.id, payload);
      } catch (err) {
        onSaved?.(assignment);
        toast({ title: t("Couldn't save the change"), description: err?.message || t("Please try again."), variant: "destructive" });
        return;
      }
      const oldId = assignment.team_member_id;
      // The member swap below finishes in the background.
      invalidateEntity(queryClient, "EventTeamAssignment");
      onSaved?.(saved);
      if (memberId !== oldId) {
       (async () => {
        try {
        // Keep the event's and each day plan's member lists pointing at the new person.
        const swap = (ids) => {
          const list = Array.isArray(ids) ? ids : [];
          if (!list.includes(oldId)) return null;
          return [...new Set(list.map((x) => (x === oldId ? memberId : x)))];
        };
        const evIds = swap(event?.team_member_ids);
        const evNext = evIds || (Array.isArray(event?.team_member_ids) && !event.team_member_ids.includes(memberId) ? [...event.team_member_ids, memberId] : null);
        // The event and its day plans are separate rows: read and write them together.
        const [, days] = await Promise.all([
          evNext ? base44.entities.Event.update(assignment.event_id, { team_member_ids: evNext }) : null,
          base44.entities.EventDayAssignment.filter({ workspace_id: assignment.workspace_id, event_id: assignment.event_id }, "date", 500),
        ]);
        await Promise.all((days || []).map((d) => {
          const next = swap(d.team_member_ids);
          return next ? base44.entities.EventDayAssignment.update(d.id, { team_member_ids: next }) : null;
        }));
        invalidateEntities(queryClient, ["Event", "EventDayAssignment", "TeamMember"]);
        onSaved?.(saved);
        } catch {
          toast({ title: t("Saved, but the member swap did not finish"), description: t("Please open the event's Team by date and check the day plans."), variant: "destructive" });
        }
       })();
      }
    } catch (err) {
      setError(err?.message || t("Failed to update assignment. Please try again."));
    } finally {
      stop();
    }
  };

  if (!assignment) return null;

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>{t("Edit Team Assignment")}</AppDialogTitle>
          <AppDialogDescription>{t("Update this event assignment.")}</AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
            <DialogContextCard event={event} />
            <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
              <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <p className="text-xs text-foreground">
                {t("Editing the event assignment for")} <span className="font-semibold">{currentMember?.name || t("this member")}</span>.{" "}
                {t("This does not change the team member's master record or any existing payments.")}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Team Member")}</Label>
              {canChangeMember ? (
                <Select value={memberId} onChange={(e) => onMemberChange(e.target.value)} className="w-full">
                  {swappableMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}{m.profession ? ` — ${m.profession}` : ""}{isSelfMember(m) ? ` (${t("Self")})` : ""}</option>
                  ))}
                </Select>
              ) : (
                <>
                  <div className="px-3 py-2 rounded-lg bg-muted/50 text-sm font-medium text-foreground border border-border flex items-center gap-1.5">
                    {isSelfMember(currentMember) && <Crown className="w-3.5 h-3.5 text-primary shrink-0" />}
                    {currentMember?.name || t("Unknown member")}
                    {currentMember?.profession ? ` — ${currentMember.profession}` : ""}
                    {isSelfMember(currentMember) && <span className="text-xs text-primary font-semibold">({t("Self")})</span>}
                  </div>
                  {hasPayments && (
                    <p className="text-[11px] text-muted-foreground">{t("Payments are already recorded for this assignment, so the team member can't be changed.")}</p>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Role")} <span className="text-destructive">*</span></Label>
                <Select value={roleId} onChange={(e) => onRoleChange(e.target.value)} className="w-full">
                  <option value="" disabled>{t("Select a role")}</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </Select>
                <button type="button" onClick={() => setRoleFormOpen(true)} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                  <Plus className="w-3.5 h-3.5" />{t("Add role")}
                </button>
              </div>
              <div className="space-y-1.5">
                <Label>{t("Type")}</Label>
                <Select value={memberTypeId} onChange={(e) => setMemberTypeId(e.target.value)} className="w-full">
                  <option value="">{t("No type")}</option>
                  {memberTypes.map((mt) => <option key={mt.id} value={mt.id}>{mt.title}</option>)}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t("Working Date(s)")} <span className="text-destructive">*</span></Label>
              {eventDates.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {eventDates.map((d) => {
                    const selected = workingDates.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleWorkingDate(d)}
                        aria-pressed={selected}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium border transition-all",
                          selected
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                        )}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        {fmtShort(d)}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{t("No event dates available. Set dates on the event first.")}</p>
              )}
              {workingDates.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {workingDates.length} {t("day(s) selected")}
                  {rateType === "Per Day" && roleRateConfigured ? ` · ${t("Suggested")}: ${formatMoney(Number(roleRate) * workingDates.length, currency)}` : ""}
                </p>
              )}
              {selectedRole && !roleRateConfigured && (
                <p className="text-xs text-warning">
                  {t("Rate not configured for the")} "{selectedRole.name}" {t("role. Please configure the role rate in Preferences.")}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Agreed Rate")} ({CURRENCY_SYMBOLS[currency] || currency})</Label>
                <Input type="number" inputMode="decimal" min="0" step="0.01" value={agreedRate} onChange={(e) => onRateChange(e.target.value)} placeholder="0" />
                {rateType === "Per Day" && roleRateConfigured && (
                  <p className="text-[11px] text-muted-foreground">
                    {formatMoney(roleRate, currency)}/{t("day")} × {workingDates.length || 1} = {formatMoney(Number(roleRate) * (workingDates.length || 1), currency)}
                    {rateManuallyEdited && ` · ${t("manually overridden")}`}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>{t("Rate Type")}</Label>
                <Select value={rateType} onChange={(e) => onRateTypeChange(e.target.value)} className="w-full">
                  {RATE_TYPES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>{t("Notes")}</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Assignment notes (optional)")} />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </AppDialogBody>

          <AppDialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>{t("Cancel")}</Button>
            <Button type="submit" disabled={saving}>{saving ? t("Saving…") : t("Save Changes")}</Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
      <TeamRoleForm open={roleFormOpen} onClose={() => setRoleFormOpen(false)} onSaved={onRoleCreated} workspaceId={workspaceId} />
    </AppDialog>
  );
}
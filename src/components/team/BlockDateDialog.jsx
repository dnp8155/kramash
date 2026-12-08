import { useState, useEffect, useMemo } from "react";
import ExpenseCategoryAutocomplete from "@/components/financial/ExpenseCategoryAutocomplete";
import { base44 } from "@/api/base44Client";
import Button from "@/components/common/Button";
import Select from "@/components/common/Select";
import Input from "@/components/common/Input";
import { useToast } from "@/components/ui/use-toast";
import { Ban } from "lucide-react";
import { todayISO } from "@/lib/dates";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateEntity, upsertOptimistic } from "@/lib/queryInvalidation";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogBody, AppDialogFooter } from "@/components/ui/AppDialog";
import { useT } from "@/hooks/useT";

// Common reasons, offered alongside any reason typed before. Any text can be typed.
const REASONS = ["Leave", "Sick", "Personal", "Holiday", "Travel", "Other"];

export default function BlockDateDialog({ open, onClose, onSaved, workspaceId, members, blockDates = [], preselectedMemberId = null, preselectedDate = null }) {
  const t = useT();
  const reasonSuggestions = useMemo(
    () => [...REASONS, ...(blockDates || []).map((b) => (b.reason || "").trim()).filter(Boolean)],
    [blockDates]
  );
  const [memberId, setMemberId] = useState(preselectedMemberId || "");
  const [startDate, setStartDate] = useState(preselectedDate || todayISO());
  const [endDate, setEndDate] = useState(preselectedDate || todayISO());
  const [reason, setReason] = useState("");
  const { saving, start, stop } = useSubmitGuard();
  const [error, setError] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (open) {
      setMemberId(preselectedMemberId || "");
      setStartDate(preselectedDate || todayISO());
      setEndDate(preselectedDate || todayISO());
      setReason("");
      setError("");
    }
  }, [open, preselectedMemberId, preselectedDate]);

  const activeMembers = members.filter((m) => m.status === "active");

  const submit = async () => {
    setError("");
    if (!memberId) { setError(t("Please select a team member.")); return; }
    if (!startDate) { setError(t("Start date is required.")); return; }
    if (endDate && endDate < startDate) { setError(t("End date cannot be before start date.")); return; }
    if (!start()) return;
    try {
      const saved = await base44.entities.TeamBlockDate.create({
        workspace_id: workspaceId,
        team_member_id: memberId,
        start_date: startDate,
        end_date: endDate || startDate,
        reason: reason.trim() || "Leave",
        status: "active"
      });
      // Shown on the Team page at once; the reload afterwards confirms it.
      upsertOptimistic(queryClient, ["team", workspaceId], saved, (d) => d?.blockDates, (d, list) => ({ ...d, blockDates: list }));
      invalidateEntity(queryClient, "TeamBlockDate");
      toast({ title: t("Dates blocked"), description: t("Team member marked unavailable.") });
      onSaved?.();
      onClose();
    } catch (e) {
      setError(e?.message || t("Failed to block dates."));
    } finally {
      stop();
    }
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent maxWidth="max-w-md">
        <AppDialogHeader>
          <AppDialogTitle className="flex items-center gap-2">
            <Ban className="w-5 h-5 text-warning" /> {t("Block Dates")}
          </AppDialogTitle>
        </AppDialogHeader>
        <AppDialogBody className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Team Member")} *</label>
            <Select value={memberId} onChange={(e) => setMemberId(e.target.value)} className="w-full">
              <option value="">{t("Select member…")}</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}{m.profession ? ` — ${m.profession}` : ""}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Start Date")} *</label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("End Date")}</label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground mb-1 block">{t("Reason")}</label>
            <ExpenseCategoryAutocomplete
              key={open ? "open" : "closed"}
              value={reason}
              onChange={setReason}
              suggestions={reasonSuggestions}
              placeholder={t("Type or pick a reason")}
              addLabel={t("Use")}
              emptyLabel={t("No matching reasons")}
              allowEmpty
            />
            <p className="text-[11px] text-muted-foreground mt-1">{t("Optional. Left empty, it's saved as Leave.")}</p>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </AppDialogBody>
        <AppDialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t("Cancel")}</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? t("Blocking…") : t("Block Dates")}
          </Button>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  );
}
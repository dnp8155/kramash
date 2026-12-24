import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { Label } from "@/components/ui/label";
import { RATE_TYPES } from "@/constants/teamConfig";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useT } from "@/hooks/useT";
import { toast } from "@/components/ui/use-toast";
import { assertOnline } from "@/lib/offlineGuard";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { CURRENCY_SYMBOLS } from "@/constants/financeConfig";
import RemovePersonButton from "@/components/common/RemovePersonButton";

const empty = { name: "", default_rate: "", rate_type: "Per Event", status: "active" };

export default function TeamRoleForm({ open, onClose, onSaved, onRemoved, onOptimisticRemove, role = null, workspaceId }) {
  const { workspace } = useWorkspace();
  const currency = workspace?.currency || "INR";
  const t = useT();
  const [form, setForm] = useState(empty);
  const { saving, start, stop } = useSubmitGuard();
  const [removing, setRemoving] = useState(false); // Delete / Archive in progress: Save waits
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setError("");
      setForm(role ? { ...empty, ...role, default_rate: role.default_rate ?? "" } : empty);
    }
  }, [open, role]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const validate = () => {
    if (!form.name.trim()) return t("Role name is required.");
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    if (!start()) return;
    setError("");
    try {
      const payload = {
        workspace_id: workspaceId,
        name: form.name.trim(),
        default_rate: Number(form.default_rate) || 0,
        rate_type: form.rate_type,
        status: form.status
      };
      let saved;
      if (role?.id) {
        // Edits (a new rate, say) show at once and the form closes; the save runs in the background and
        // is undone if it fails. New roles still wait, as forms pick them straight away.
        if (!assertOnline()) return;
        onSaved?.({ ...role, ...payload }, { optimistic: true });
        onClose?.();
        stop();
        try {
          saved = await base44.entities.TeamRole.update(role.id, payload);
        } catch (err) {
          onSaved?.(role);
          toast({ title: t("Couldn't save the role"), description: err?.message || t("Please try again."), variant: "destructive" });
          return;
        }
        onSaved?.(saved);
        return;
      } else {
        saved = await base44.entities.TeamRole.create(payload);
      }
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      setError(err?.message || t("Failed to save role. Please try again."));
    } finally {
      stop();
    }
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent maxWidth="max-w-md">
        <AppDialogHeader>
          <AppDialogTitle>{role ? t("Edit Role") : t("Add Role")}</AppDialogTitle>
          <AppDialogDescription>
            {role ? t("Update this team role.") : t("Create a new team role for your workspace.")}
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t("Role Name")} <span className="text-destructive">*</span></Label>
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder={t("Role name")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("Default Rate")} ({CURRENCY_SYMBOLS[currency] || currency})</Label>
                <Input type="number" inputMode="decimal" min="0" value={form.default_rate} onChange={(e) => set("default_rate", e.target.value)} placeholder="0" />
              </div>
              <div className="space-y-1.5">
                <Label>{t("Rate Type")}</Label>
                <Select value={form.rate_type} onChange={(e) => set("rate_type", e.target.value)} className="w-full">
                  {RATE_TYPES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("Status")}</Label>
              <Select value={form.status} onChange={(e) => set("status", e.target.value)} className="w-full">
                <option value="active">{t("Active")}</option>
                <option value="inactive">{t("Inactive")}</option>
              </Select>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </AppDialogBody>

          <AppDialogFooter>
            {role?.id && open && (
              <RemovePersonButton kind="role" record={role} workspaceId={workspaceId} disabled={saving} onBusyChange={setRemoving}
                onOptimistic={onOptimisticRemove} onDone={(action) => { onClose?.(); onRemoved?.(action); }} />
            )}
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>{t("Cancel")}</Button>
            <Button type="submit" disabled={saving || removing}>{saving ? t("Saving…") : role ? t("Save Changes") : t("Add Role")}</Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  );
}
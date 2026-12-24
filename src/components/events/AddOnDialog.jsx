import { useState, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { patchCache } from "@/lib/queryInvalidation";
import { assertOnline } from "@/lib/offlineGuard";
import { beginPendingSave } from "@/lib/pendingSaves";
import { supabase } from "@/lib/supabaseClient";
import ExpenseCategoryAutocomplete from "@/components/financial/ExpenseCategoryAutocomplete";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import DialogContextCard from "@/components/common/DialogContextCard";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { usePaymentPreset } from "@/hooks/usePaymentPreset";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { parseMiscExpenses } from "@/components/events/EventMiscExpenseEditor";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { useT } from "@/hooks/useT";
import { todayISO, addOnDate } from "@/lib/dates";

export default function AddOnDialog({ open, onClose, onSaved, event, editingItem = null }) {
  const queryClient = useQueryClient();
  const t = useT();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState("");
  // How it is / will be paid, like a payment (optional; older add-ons have none). Names follow the workspace currency.
  const [method, setMethod] = useState("");
  const pm = usePaymentPreset();
  const { saving, start, stop } = useSubmitGuard();
  // Add-on names used before on any event of this workspace, offered again. This replaces the phone's
  // own autofill, which offered random past typing from any form.
  const workspaceId = event?.workspace_id;
  const { data: pastNames = [] } = useQuery({
    queryKey: ["addon-names", workspaceId],
    enabled: open && !!workspaceId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.from("events").select("misc_expenses_json")
        .eq("workspace_id", workspaceId).not("misc_expenses_json", "is", null)
        .order("start_date", { ascending: false }).limit(500);
      return (data || []).flatMap((r) => parseMiscExpenses(r.misc_expenses_json).map((it) => it?.name)).filter(Boolean);
    },
  });
  // This event's own add-ons too (so a just-added one shows without a refetch).
  const suggestions = useMemo(
    () => [...parseMiscExpenses(event?.misc_expenses_json).map((it) => it?.name).filter(Boolean), ...pastNames],
    [event?.misc_expenses_json, pastNames]
  );

  useEffect(() => {
    if (open) {
      setName(editingItem?.name || "");
      setAmount(editingItem?.amount != null ? String(editingItem.amount) : "");
      // Older add-ons have no saved date: start from the day they were added.
      setDate(editingItem ? addOnDate(editingItem) : todayISO());
      setNotes(editingItem?.notes || "");
      setMethod(editingItem?.method || "");
    }
  }, [open, editingItem]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim() || !amount) {
      toast({ title: t("Name and amount are required"), variant: "destructive" });
      return;
    }
    if (!start()) return;
    try {
      const items = parseMiscExpenses(event?.misc_expenses_json);
      const parsedAmount = Number(amount) || 0;
      const fields = { name: name.trim(), amount: parsedAmount, date: date || "", notes: notes.trim(), method: method || "" };
      let updated;
      if (editingItem) {
        updated = items.map((it) =>
          it.id === editingItem.id ? { ...it, ...fields } : it
        );
      } else {
        updated = [...items, { id: `ao${Date.now()}`, ...fields }];
      }
      if (!assertOnline()) return;
      // Show the add-on (and the new total) and close at once; undone if the save fails.
      const json = JSON.stringify(updated);
      const undo = patchCache(queryClient, ["event", event.id, event.workspace_id], (d) => (d?.event ? { ...d, event: { ...d.event, misc_expenses_json: json } } : d));
      onClose?.();
      stop();
      const done = beginPendingSave();
      try {
        await base44.entities.Event.update(event.id, { misc_expenses_json: json });
        toast({ title: editingItem ? t("Add-on updated") : t("Add-on added") });
        onSaved?.();
      } catch (err) {
        undo();
        toast({ title: err?.message || t("Failed to save add-on"), variant: "destructive" });
      } finally {
        done();
      }
    } catch (err) {
      toast({ title: err?.message || t("Failed to save add-on"), variant: "destructive" });
    } finally {
      stop();
    }
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent maxWidth="max-w-md">
        <AppDialogHeader>
          <AppDialogTitle>{editingItem ? t("Edit Add-on") : t("Add Add-on")}</AppDialogTitle>
          <AppDialogDescription>{t("Adds to the contract value for this event.")}</AppDialogDescription>
        </AppDialogHeader>
        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
            <DialogContextCard event={event} />
            <div className="space-y-1.5">
              <Label className="text-xs">{t("Name")} <span className="text-destructive">*</span></Label>
              <ExpenseCategoryAutocomplete
                key={open ? (editingItem?.id || "new") : "closed"}
                value={name}
                onChange={setName}
                suggestions={suggestions}
                placeholder={t("Type or pick (e.g. Extra hour, Album)")}
                addLabel={t("Use")}
                emptyLabel={t("No matching add-ons")}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("Amount")} <span className="text-destructive">*</span></Label>
              <Input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("Date")}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("Method")}</Label>
              <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full">
                <option value="">{t("Select method")}</option>
                {pm.methodsWith(method).map((m) => <option key={m} value={m}>{t(pm.label(m))}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("Notes")}</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Optional notes")} />
            </div>
          </AppDialogBody>
          <AppDialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>{t("Cancel")}</Button>
            <Button type="submit" disabled={saving}>{saving ? t("Saving…") : t("Save")}</Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  );
}
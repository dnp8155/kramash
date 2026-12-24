import { useState, useEffect } from "react";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { Label } from "@/components/ui/label";
import { TRANSACTION_TYPES } from "@/constants/financeConfig";
import { resolveFYForDate } from "@/lib/financialYearService";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateRelated, upsertOptimistic, patchCache } from "@/lib/queryInvalidation";
import { toast } from "@/components/ui/use-toast";
import { editTransaction } from "@/lib/financeService";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { assertOnline } from "@/lib/offlineGuard";
import { lockErrorMessage } from "@/lib/transactionLock";
import { Lock } from "lucide-react";
import { usePaymentPreset } from "@/hooks/usePaymentPreset";

export default function EditTransactionDialog({
  open, onClose, onSaved,
  transaction, currency = "INR", locked = false
}) {
  const pm = usePaymentPreset(); // the workspace currency's payment methods and their names
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const { saving, start, stop } = useSubmitGuard();
  const [error, setError] = useState("");
  const { fiscalYears } = useFinancialYear();
  const queryClient = useQueryClient();
  const { workspaceId } = useWorkspace();

  useEffect(() => {
    if (open && transaction) {
      setError("");
      setAmount(transaction.amount != null ? String(transaction.amount) : "");
      setDate(transaction.transaction_date || "");
      setMethod(transaction.payment_method || "Cash");
      setReference(transaction.reference_number || "");
      setNotes(transaction.notes || "");
    }
  }, [open, transaction]);

  if (!transaction) return null;

  const typeLabel = TRANSACTION_TYPES[transaction.transaction_type]?.label || transaction.transaction_type;

  const validate = () => {
    const amt = Number(amount);
    if (!amount || isNaN(amt) || amt <= 0) return "Amount must be greater than zero.";
    if (!date) return "Please select a date.";
    if (!method) return "Please select a payment method.";
    const fy = resolveFYForDate(date, fiscalYears);
    if (!fy) return "No Financial Year is available for this transaction date. Please create the applicable Financial Year first.";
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
      const fy = resolveFYForDate(date, fiscalYears);
      if (!fy) {
        setError("No Financial Year is available for this transaction date. Please create the applicable Financial Year first.");
        return;
      }
      // On a completed job the amount, date and type are locked (database rule) — only these may change.
      const changes = locked
        ? { payment_method: method, reference_number: reference.trim(), notes: notes.trim() }
        : {
            amount: Number(amount),
            transaction_date: date,
            payment_method: method,
            reference_number: reference.trim(),
            notes: notes.trim(),
            financial_year_id: fy.id
          };
      // Show the new amount everywhere at once (Financial page and the event) and close; the save runs in
      // the background and the old values come back, with a message, if the server refuses it.
      const shown = { ...transaction, ...changes };
      const swap = (list) => (Array.isArray(list) ? list.map((x) => (x.id === transaction.id ? { ...x, ...shown } : x)) : list);
      const undoFin = patchCache(queryClient, ["financial", workspaceId], (d) => (d?.allTx ? { ...d, allTx: swap(d.allTx) } : d));
      const undoEv = transaction.event_id
        ? patchCache(queryClient, ["event", transaction.event_id, workspaceId], (d) => (d?.transactions ? { ...d, transactions: swap(d.transactions) } : d))
        : () => {};
      onClose?.();
      stop();
      let data;
      try {
        const res = await editTransaction(workspaceId, transaction.id, changes);
        data = res?.data || res;
      } catch (err) {
        undoFin(); undoEv();
        toast({ title: "Couldn't update the payment", description: lockErrorMessage(err) || err?.message || "Please try again.", variant: "destructive" });
        return;
      }
      if (data?.error) {
        undoFin(); undoEv();
        toast({ title: "Couldn't update the payment", description: data.message || data.error, variant: "destructive" });
        return;
      }
      upsertOptimistic(queryClient, ["financial", workspaceId], data,
        (d) => d?.allTx, (d, list) => ({ ...d, allTx: list }));
      invalidateRelated(queryClient, "FinancialTransaction");
      invalidateRelated(queryClient, "Invoice");
      invalidateRelated(queryClient, "PaymentMilestone");
      onSaved?.(data);
    } catch (err) {
      setError(lockErrorMessage(err) || "Failed to update transaction. Please try again.");
    } finally {
      stop();
    }
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>Edit Transaction</AppDialogTitle>
          <AppDialogDescription>
            {typeLabel} · {transaction.transaction_date}
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
          {locked && (
            <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
              <Lock className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              This job is completed, so the amount and date are locked. To correct them, void this entry (with a reason) and add the right one.
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Amount ({currency}) <span className="text-destructive">*</span></Label>
              <Input
                type="number" inputMode="decimal"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={locked}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Date <span className="text-destructive">*</span></Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={locked} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Payment Method <span className="text-destructive">*</span></Label>
              <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full">
                {pm.methodsWith(method).map((m) => <option key={m} value={m}>{pm.label(m)}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Reference No.</Label>
              <Input value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          </AppDialogBody>

          <AppDialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save Changes"}
            </Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  );
}
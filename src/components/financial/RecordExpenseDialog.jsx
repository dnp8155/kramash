import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import SegmentedTabs from "@/components/common/SegmentedTabs";
import Select from "@/components/common/Select";
import { Label } from "@/components/ui/label";
import { resolveFYForDate } from "@/lib/financialYearService";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { todayISO } from "@/lib/dates";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateRelated, upsertOptimistic } from "@/lib/queryInvalidation";
import ExpenseCategoryAutocomplete from "@/components/financial/ExpenseCategoryAutocomplete";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { assertOnline } from "@/lib/offlineGuard";
import { saveOrQueue } from "@/lib/offlineQueue";
import { friendlyError } from "@/lib/friendlyError";
import { toast } from "@/components/ui/use-toast";
import { usePaymentPreset } from "@/hooks/usePaymentPreset";

// The category box opens with the last one saved, per workspace and per kind (event expense,
// misc expense, misc income). Only a convenience: a blocked storage just means a blank box.
const lastCategoryKey = (workspaceId, kind) => `kramasha:lastExpenseCategory:${workspaceId || "-"}:${kind}`;
function readLastCategory(workspaceId, kind) {
  try { return localStorage.getItem(lastCategoryKey(workspaceId, kind)) || ""; } catch { return ""; }
}
function writeLastCategory(workspaceId, kind, name) {
  try { if (name) localStorage.setItem(lastCategoryKey(workspaceId, kind), name); } catch { /* ignore */ }
}
const categoryKind = (miscMode, direction) => (miscMode ? (direction === "Received" ? "misc-in" : "misc-out") : "event");

export default function RecordExpenseDialog({
  open, onClose, onSaved,
  workspaceId, currency = "INR",
  events = [],
  categories = [],
  preselectedEventId = "",
  miscMode = false,
  miscCategorySuggestions = [],
  miscIncomeSuggestions = []
}) {
  const pm = usePaymentPreset(); // the workspace currency's payment methods and their names
  const [direction, setDirection] = useState("Paid");
  const [eventId, setEventId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const { saving, start, stop } = useSubmitGuard();
  const [error, setError] = useState("");
  const { fiscalYears } = useFinancialYear();
  const queryClient = useQueryClient();
  // Bumped on every open so the category box remounts with the last saved category.
  const [session, setSession] = useState(0);

  // Reset on close as well as on open, so the dialog never reopens showing the last session's
  // "Received (In)" / income wording for a moment (or for good) when you came to add a misc expense.
  useEffect(() => {
    if (!open) {
      setDirection("Paid");
      setCategoryId("");
      setAmount("");
      setError("");
      return;
    }
    setSession((n) => n + 1);
    setError("");
    setDirection("Paid");
    setEventId(miscMode ? "" : (preselectedEventId || ""));
    setCategoryId(readLastCategory(workspaceId, categoryKind(miscMode, "Paid")));
    setAmount("");
    setDate(todayISO());
    setMethod("Cash");
    setReference("");
    setNotes("");
  }, [open, preselectedEventId, miscMode, workspaceId]);

  // Switching Paid ↔ Received keeps whatever was already filled in.
  const changeDirection = (d) => {
    if (d === direction) return;
    // Swap in the other side's last category, unless something different was typed here.
    const prevLast = readLastCategory(workspaceId, categoryKind(miscMode, direction));
    if (!categoryId.trim() || categoryId.trim() === prevLast) {
      setCategoryId(readLastCategory(workspaceId, categoryKind(miscMode, d)));
    }
    setDirection(d);
    setError("");
  };

  const isIncome = miscMode && direction === "Received";
  // Saved categories plus names used before, so anything typed once is offered again.
  const eventCategorySuggestions = useMemo(
    () => [...categories.filter((c) => c.status === "active").map((c) => c.name), ...miscCategorySuggestions],
    [categories, miscCategorySuggestions]
  );

  const validate = () => {
    if (miscMode) {
      if (!categoryId.trim()) return isIncome ? "Please enter an income category." : "Please enter an expense category.";
    } else {
      if (!categoryId.trim()) return "Please enter or pick an expense category.";
    }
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
    // Expenses can be saved without internet (kept on this device, sent later). Money received still needs a connection.
    if (isIncome && !assertOnline()) return;
    if (!start()) return;
    setError("");
    try {
      if (eventId) {
        const ev = events.find((x) => x.id === eventId);
        if (!ev || ev.workspace_id !== workspaceId) {
          setError("Selected event is not available in this workspace.");
          return;
        }
      }
      const fy = resolveFYForDate(date, fiscalYears);
      if (!fy) {
        setError("No Financial Year is available for this transaction date. Please create the applicable Financial Year first.");
        return;
      }
      let expenseCategoryId = categoryId;
      let expenseCategoryName = "";
      if (miscMode) {
        expenseCategoryId = "";
        expenseCategoryName = categoryId.trim();
      } else {
        // The box takes a typed name: a saved category when it matches one, otherwise a new custom name.
        const typed = categoryId.trim();
        const cat = categories.find((c) => c.status === "active" && (c.name || "").trim().toLowerCase() === typed.toLowerCase());
        expenseCategoryId = cat?.id || "";
        expenseCategoryName = cat?.name || typed;
      }
      const payload = {
        workspace_id: workspaceId,
        financial_year_id: fy.id,
        // Empty strings are not valid UUIDs — send null for "no event" / "no category id".
        event_id: eventId || null,
        // Misc income is stored as a CLIENT_RECEIPT with no event/client, so it counts as
        // "in" in every FY total, method breakdown and export.
        transaction_type: isIncome ? "CLIENT_RECEIPT" : "BUSINESS_EXPENSE",
        expense_category_id: expenseCategoryId || null,
        expense_category_name_snapshot: expenseCategoryName,
        amount: Number(amount),
        payment_method: method,
        transaction_date: date,
        reference_number: reference.trim(),
        notes: notes.trim(),
        status: "ACTIVE"
      };
      let saved;
      let waiting = false;
      if (isIncome) {
        saved = await base44.entities.FinancialTransaction.create(payload);
      } else {
        const res = await saveOrQueue("expense", payload, `₹${Number(amount)} · ${expenseCategoryName}`);
        saved = res.record;
        waiting = res.queued;
      }
      if (waiting) toast({ title: "Saved on this device. It will be added when you're back online." });
      writeLastCategory(workspaceId, categoryKind(miscMode, direction), expenseCategoryName);
      upsertOptimistic(queryClient, ["financial", workspaceId], saved,
        (d) => d?.allTx, (d, list) => ({ ...d, allTx: list }));
      invalidateRelated(queryClient, "FinancialTransaction");
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      setError(friendlyError(err, isIncome ? "Failed to record income. Please try again." : "Failed to record expense. Please try again."));
    } finally {
      stop();
    }
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>{miscMode ? (isIncome ? "Misc Income" : "Misc Expense") : "Record Expense"}</AppDialogTitle>
          <AppDialogDescription>{miscMode ? `Record ${isIncome ? "money received" : "an expense"} not tied to any event — added directly to the financial year.` : "Record a business, event, or misc expense."}</AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
          {miscMode && (
            <SegmentedTabs
              items={[{ value: "Paid", label: "Paid (Out)" }, { value: "Received", label: "Received (In)" }]}
              value={direction}
              onChange={changeDirection}
              layoutId="misc-direction-indicator"
              size="sm"
            />
          )}

          {!miscMode && (
            <div className="space-y-1.5">
              <Label>Event <span className="text-muted-foreground font-normal">(optional — leave blank for misc expense)</span></Label>
              <Select value={eventId} onChange={(e) => setEventId(e.target.value)} className="w-full">
                <option value="">No event (misc expense)</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>{ev.title}</option>
                ))}
              </Select>
            </div>
          )}

          {miscMode ? (
            <div className="space-y-1.5">
              <Label>{isIncome ? "Misc Income" : "Misc Expense"} <span className="text-destructive">*</span></Label>
              <ExpenseCategoryAutocomplete
                key={session}
                value={categoryId}
                onChange={(v) => { setCategoryId(v); if (v.trim()) setError(""); }}
                suggestions={isIncome ? miscIncomeSuggestions : miscCategorySuggestions}
                placeholder={isIncome ? "Type a source (e.g. Print sales, Rental)" : "Type a category name (e.g. Travel, Equipment)"}
              />
              <p className="text-xs text-muted-foreground">This text will appear as the category in the FY payments list.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Expense Category <span className="text-destructive">*</span></Label>
              <ExpenseCategoryAutocomplete
                key={session}
                value={categoryId}
                onChange={(v) => { setCategoryId(v); if (v.trim()) setError(""); }}
                suggestions={eventCategorySuggestions}
                placeholder="Pick one or type your own (e.g. Travel, Props)"
              />
              <p className="text-xs text-muted-foreground">Not in the list? Just type it — it is remembered for next time.</p>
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
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Date <span className="text-destructive">*</span></Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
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
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes" />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          </AppDialogBody>

          <AppDialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : isIncome ? "Record Income" : "Record Expense"}
            </Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  );
}
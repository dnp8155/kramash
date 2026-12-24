import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import DialogContextCard from "@/components/common/DialogContextCard";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { Label } from "@/components/ui/label";
import {
  verifyClientPaymentRefs, assignmentPaid
} from "@/lib/financeService";
import { resolveFYForDate } from "@/lib/financialYearService";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { formatMoney } from "@/utils/format";
import { todayISO } from "@/lib/dates";
import { isSelfMember } from "@/lib/teamService";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { assertOnline } from "@/lib/offlineGuard";
import { AlertTriangle, Crown } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateRelated, upsertOptimistic } from "@/lib/queryInvalidation";
import { recordPayment, reconcileEventInvoices } from "@/lib/clientEdgeFunctions";
import { usePaymentPreset } from "@/hooks/usePaymentPreset";

export default function RecordPaymentDialog({
  open, onClose, onSaved,
  mode = "client",
  workspaceId, currency = "INR",
  events = [],
  clientsById = {},
  assignments = [],
  membersById = {},
  preselectedEventId = "",
  preselectedClientId = "",
  preselectedAssignmentId = "",
  transactions = []
}) {
  const pm = usePaymentPreset(); // the workspace currency's payment methods and their names
  const [eventId, setEventId] = useState("");
  const [clientId, setClientId] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState("Cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const { saving, start, stop } = useSubmitGuard();
  const [error, setError] = useState("");
  const { fiscalYears } = useFinancialYear();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (open) {
      setError("");
      setEventId(preselectedEventId || "");
      setClientId(preselectedClientId || "");
      setAssignmentId(preselectedAssignmentId || "");
      setAmount("");
      setDate(todayISO());
      setMethod("Cash");
      setReference("");
      setNotes("");
    }
  }, [open, preselectedEventId, preselectedClientId, preselectedAssignmentId]);

  useEffect(() => {
    if (mode === "client" && eventId) {
      const ev = events.find((e) => e.id === eventId);
      setClientId(ev?.client_id || "");
    }
  }, [eventId, mode, events]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === eventId),
    [events, eventId]
  );

  const eventAssignments = useMemo(() => {
    if (mode !== "team" || !eventId) return [];
    return assignments.filter((a) => {
      if (a.event_id !== eventId || a.assignment_status === "removed") return false;
      const m = membersById[a.team_member_id];
      return !isSelfMember(m);
    });
  }, [mode, eventId, assignments, membersById]);

  const selectedAssignment = useMemo(
    () => eventAssignments.find((a) => a.id === assignmentId),
    [eventAssignments, assignmentId]
  );

  const teamTotal = selectedAssignment ? (Number(selectedAssignment.agreed_rate) || 0) : 0;
  const teamPaid = selectedAssignment ? assignmentPaid(transactions, selectedAssignment.id) : 0;
  const teamRemaining = Math.max(0, teamTotal - teamPaid);

  const validate = () => {
    if (!eventId) return "Please select an event.";
    if (mode === "client" && !clientId) return "This event has no client linked. Add a client first.";
    if (mode === "team" && !assignmentId) return "Please select a team assignment.";
    const amt = Number(amount);
    if (!amount || isNaN(amt) || amt <= 0) return "Amount must be greater than zero.";
    if (!date) return "Please select a payment date.";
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
      const amt = Number(amount);
      let ok = true;
      if (mode === "client") {
        // Always checked on the server: the event/client on screen can be a saved copy from an earlier visit (the app
        // restores it for up to a day), and a client changed on another device would otherwise get the payment.
        ok = await verifyClientPaymentRefs(workspaceId, eventId, clientId);
      }
      if (!ok) {
        setError("This payment could not be linked to the selected event. Please verify your selection.");
        return;
      }
      const fy = resolveFYForDate(date, fiscalYears);
      if (!fy) {
        setError("No Financial Year is available for this transaction date. Please create the applicable Financial Year first.");
        return;
      }
      let saved;
      if (mode === "client") {
        saved = await base44.entities.FinancialTransaction.create({
          workspace_id: workspaceId,
          financial_year_id: fy.id,
          event_id: eventId,
          transaction_type: "CLIENT_RECEIPT",
          client_id: clientId,
          amount: amt,
          payment_method: method,
          transaction_date: date,
          reference_number: reference.trim(),
          notes: notes.trim(),
          status: "ACTIVE"
        });
      } else {
        const a = selectedAssignment;
        saved = await recordPayment({
          kind: "team",
          workspace_id: workspaceId,
          event_id: eventId,
          assignment_id: assignmentId,
          team_member_id: a.team_member_id,
          amount: amt,
          payment_method: method,
          transaction_date: date,
          reference_number: reference.trim(),
          notes: notes.trim(),
          financial_year_id: fy.id,
          known: { event: (events || []).find((ev) => ev.id === eventId), assignment: a, member: membersById?.[a.team_member_id] }
        });
      }
      // Money received from the client also counts towards that event's invoices, so they show Paid instead of Due.
      // Runs after the dialog has closed; the payment is already saved and shown.
      if (mode === "client") {
        (async () => {
          try {
            if (await reconcileEventInvoices(workspaceId, eventId)) {
              invalidateRelated(queryClient, "Invoice");
              queryClient.invalidateQueries({ queryKey: ["invoices", workspaceId] });
            }
            invalidateRelated(queryClient, "PaymentMilestone");
          } catch { /* the invoices catch up the next time they are opened */ }
        })();
      }
      upsertOptimistic(queryClient, ["financial", workspaceId], saved,
        (d) => d?.allTx, (d, list) => ({ ...d, allTx: list }));
      invalidateRelated(queryClient, "FinancialTransaction");
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      setError(err?.data?.message || err?.data?.error || err?.message || "Failed to record payment. Please try again.");
    } finally {
      stop();
    }
  };

  const title = mode === "client" ? "Record Client Payment" : "Record Team Payment";
  const description = mode === "client"
    ? "Record money received from a client for an event."
    : "Record money paid to a team member for an assignment.";

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>{title}</AppDialogTitle>
          <AppDialogDescription>{description}</AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
            <DialogContextCard event={selectedEvent} clientsById={clientsById} />
          <div className="space-y-1.5">
            <Label>Event <span className="text-destructive">*</span></Label>
            <Select value={eventId} onChange={(e) => setEventId(e.target.value)} className="w-full">
              <option value="">Select an event</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </Select>
          </div>

          {mode === "client" && (
            <div className="space-y-1.5">
              <Label>Client</Label>
              <div className="h-9 px-3 flex items-center rounded-md border border-input bg-muted/40 text-sm text-foreground">
                {clientId ? (clientsById[clientId]?.name || "Client") : "— derived from event —"}
              </div>
              {selectedEvent && !selectedEvent.client_id && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> This event has no client linked.
                </p>
              )}
            </div>
          )}

          {mode === "team" && (
            <div className="space-y-1.5">
              <Label>Team Assignment <span className="text-destructive">*</span></Label>
              <Select value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} className="w-full" disabled={!eventId}>
                <option value="">{eventId ? "Select an assignment" : "Select an event first"}</option>
                {eventAssignments.map((a) => {
                  const m = membersById[a.team_member_id];
                  return (
                    <option key={a.id} value={a.id}>
                      {m?.name || "Unknown"} — {a.role_name_snapshot || "—"} ({formatMoney(a.agreed_rate, currency)})
                    </option>
                  );
                })}
              </Select>
              {eventId && assignments.some((a) => a.event_id === eventId && a.assignment_status !== "removed" && isSelfMember(membersById[a.team_member_id])) && (
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                  <Crown className="w-3 h-3 text-primary" /> Owner (Self) assignments are excluded — owner share is not paid externally.
                </p>
              )}
              {eventId && eventAssignments.length === 0 && (
                <p className="text-xs text-muted-foreground">No active team assignments for this event.</p>
              )}
              {selectedAssignment && (
                <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-muted/20 p-3">
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Total Agreed</div>
                    <div className="text-sm font-semibold text-foreground tabular-nums">{formatMoney(teamTotal, currency)}</div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Already Paid</div>
                    <div className="text-sm font-semibold text-success tabular-nums">{formatMoney(teamPaid, currency)}</div>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-muted-foreground">Remaining</div>
                    <div className="text-sm font-semibold text-warning tabular-nums">{formatMoney(teamRemaining, currency)}</div>
                  </div>
                </div>
              )}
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
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTR / cheque no." />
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
              {saving ? "Saving…" : "Record Payment"}
            </Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  );
}
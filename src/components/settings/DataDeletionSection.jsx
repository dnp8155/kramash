import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { supabase } from "@/lib/supabaseClient";
import { lockErrorMessage } from "@/lib/transactionLock";
import { trackSaving } from "@/lib/savingTracker";
import { useWorkspace } from "@/lib/WorkspaceContext";
import { useToast } from "@/components/ui/use-toast";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { usePlan } from "@/hooks/usePlan";
import { planValidity } from "@/lib/planValidity";
import { Crown } from "lucide-react";
import { invalidateEntities } from "@/lib/queryInvalidation";
import Button from "@/components/common/Button";
import Select from "@/components/common/Select";
import Input from "@/components/common/Input";
import { Trash2, Loader2, AlertTriangle } from "lucide-react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function DataDeletionSection() {
  const { workspaceId } = useWorkspace();
  const { toast } = useToast();
  const { fiscalYears } = useFinancialYear();
  const queryClient = useQueryClient();
  // Deleting the workspace deletes its Pro subscription too: say so, with the days that would be lost.
  const { plan } = usePlan();
  const isPro = plan?.planCode === "PRO" && !plan?.isExpired;
  const proDaysLeft = isPro && plan?.subscription ? planValidity(plan.subscription)?.daysLeft : null;

  const [rangeType, setRangeType] = useState("fy");
  const [selectedFY, setSelectedFY] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [deleteTx, setDeleteTx] = useState(true);
  const [deleteEvents, setDeleteEvents] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Factory reset state
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetText, setResetText] = useState("");
  const [resetting, setResetting] = useState(false);

  const years = useMemo(() => {
    const now = new Date().getFullYear();
    return [now - 2, now - 1, now, now + 1];
  }, []);

  const dateRange = useMemo(() => {
    if (rangeType === "fy") {
      const fy = fiscalYears.find((f) => f.id === selectedFY);
      if (!fy) return null;
      return { start: fy.start_date, end: fy.end_date, label: fy.label };
    }
    if (rangeType === "month") {
      const start = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-01`;
      const end = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-${new Date(selectedYear, selectedMonth + 1, 0).getDate()}`;
      return { start, end, label: `${MONTHS[selectedMonth]} ${selectedYear}` };
    }
    if (rangeType === "year") {
      return { start: `${selectedYear}-01-01`, end: `${selectedYear}-12-31`, label: `Year ${selectedYear}` };
    }
    if (rangeType === "custom") {
      if (!customStart || !customEnd) return null;
      return { start: customStart, end: customEnd, label: `${customStart} to ${customEnd}` };
    }
    return null;
  }, [rangeType, selectedFY, selectedMonth, selectedYear, customStart, customEnd, fiscalYears]);

  const handleDelete = async () => {
    if (!dateRange) {
      toast({ title: "Please select a valid date range", variant: "destructive" });
      return;
    }
    if (confirmText !== "DELETE") {
      toast({ title: 'Type DELETE to confirm', variant: "destructive" });
      return;
    }
    setDeleting(true);
    try {
      let txCount = 0;
      let eventCount = 0;

      if (deleteTx) {
        const txs = await base44.entities.FinancialTransaction.filter({
          workspace_id: workspaceId,
          transaction_date: { $gte: dateRange.start, $lte: dateRange.end }
        });
        if (txs.length > 0) {
          // Owner-only database function: saves every entry to the change history before removing it,
          // because payments of completed jobs are otherwise locked.
          const { data: removed, error: rpcError } = await trackSaving(() => supabase.rpc("owner_delete_transactions", {
            p_workspace: workspaceId,
            p_ids: txs.map((t) => t.id),
            p_reason: `Data deletion for ${dateRange.label}`,
          }));
          if (rpcError) throw rpcError;
          txCount = typeof removed === "number" ? removed : txs.length;
        }
      }

      if (deleteEvents) {
        const events = await base44.entities.Event.filter({
          workspace_id: workspaceId,
          start_date: { $gte: dateRange.start, $lte: dateRange.end }
        });
        if (events.length > 0) {
          await base44.entities.Event.deleteMany({
            id: { $in: events.map((e) => e.id) }
          });
          eventCount = events.length;
        }
      }

      const parts = [];
      if (txCount > 0) parts.push(`${txCount} transactions`);
      if (eventCount > 0) parts.push(`${eventCount} events`);
      toast({
        title: "Data deleted",
        description: parts.length > 0 ? `Deleted ${parts.join(" and ")} for ${dateRange.label}.` : "No records found in this range."
      });
      invalidateEntities(queryClient, ["FinancialTransaction", "Event", "EventTeamAssignment", "EventDayAssignment", "EventServiceAssignment", "PaymentMilestone"]);
      setConfirming(false);
      setConfirmText("");
    } catch (err) {
      toast({ title: "Deletion failed", description: lockErrorMessage(err), variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const handleFactoryReset = async () => {
    if (resetText !== "RESET") {
      toast({ title: 'Type RESET to confirm', variant: "destructive" });
      return;
    }
    setResetting(true);
    try {
      // Check a row really went: only the owner may delete a workspace, and for anyone else nothing is removed.
      const { data: gone, error: delErr } = await supabase.from("workspaces").delete().eq("id", workspaceId).select("id");
      if (delErr) throw delErr;
      if (!gone || gone.length === 0) throw new Error("Only the workspace owner can delete the workspace.");
      toast({ title: "Workspace deleted", description: "Signing you out. Sign in again any time to start a new workspace." });
      // Same as a deleted account: signed out cleanly and back to the login / sign-up page.
      setTimeout(() => {
        base44.auth.logout(`${window.location.origin}/login?reason=reset`).catch(() => { window.location.href = "/login?reason=reset"; });
      }, 1500);
    } catch (err) {
      toast({ title: "Reset failed", description: err?.message, variant: "destructive" });
      setResetting(false);
    }
  };

  return (
    <div className="bg-card border border-destructive/30 rounded-[15px] p-5 max-w-lg">
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle className="w-4 h-4 text-destructive" />
        <h3 className="text-sm font-semibold text-destructive">Data Deletion</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">
        Permanently delete records within a date range. This action cannot be undone.
      </p>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Select Range Type</label>
          <Select value={rangeType} onChange={(e) => setRangeType(e.target.value)} className="w-full">
            <option value="fy">By Financial Year</option>
            <option value="month">By Month</option>
            <option value="year">By Year</option>
            <option value="custom">Custom Range</option>
          </Select>
        </div>

        {rangeType === "fy" && (
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Financial Year</label>
            <Select value={selectedFY} onChange={(e) => setSelectedFY(e.target.value)} className="w-full">
              <option value="">Select FY…</option>
              {fiscalYears.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </Select>
          </div>
        )}

        {rangeType === "month" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Month</label>
              <Select value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))} className="w-full">
                {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Year</label>
              <Select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} className="w-full">
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </Select>
            </div>
          </div>
        )}

        {rangeType === "year" && (
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Year</label>
            <Select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} className="w-full">
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </div>
        )}

        {rangeType === "custom" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">From Date</label>
              <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">To Date</label>
              <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </div>
          </div>
        )}

        {dateRange && (
          <div className="text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
            Range: <span className="font-medium text-foreground">{dateRange.label}</span>
          </div>
        )}

        <div className="space-y-2 pt-2 border-t border-border">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={deleteTx} onChange={(e) => setDeleteTx(e.target.checked)} className="rounded" />
            <span className="text-sm">Delete financial transactions in this range</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={deleteEvents} onChange={(e) => setDeleteEvents(e.target.checked)} className="rounded" />
            <span className="text-sm text-destructive">Delete events in this range (irreversible)</span>
          </label>
        </div>

        {!confirming ? (
          <Button variant="destructive" size="sm" onClick={() => setConfirming(true)} disabled={!dateRange || (!deleteTx && !deleteEvents)}>
            <Trash2 className="w-3.5 h-3.5" /> Delete Data
          </Button>
        ) : (
          <div className="space-y-3 p-3 bg-destructive/5 border border-destructive/30 rounded-lg">
            <p className="text-xs text-destructive font-medium">
              ⚠ This will permanently delete the selected data for {dateRange?.label}. Type DELETE to confirm.
            </p>
            <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="Type DELETE" className="max-w-[160px]" />
            <div className="flex items-center gap-2">
              <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting || confirmText !== "DELETE"}>
                {deleting ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Deleting…</> : "Confirm Delete"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => { setConfirming(false); setConfirmText(""); }}>Cancel</Button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-8 pt-6 border-t border-destructive/20">
        <h4 className="text-sm font-semibold text-destructive mb-2">Factory Reset (Delete Workspace)</h4>
        <p className="text-xs text-muted-foreground mb-4">
          This will permanently delete your entire workspace, including all clients, events, transactions, and settings. You will be signed out and taken to the login page; sign in again to start a new workspace.
        </p>
        <div className="flex items-start gap-2 text-xs rounded-lg border border-warning/40 bg-warning/10 text-foreground px-3 py-2.5 mb-4">
          <Crown className="w-3.5 h-3.5 mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <p>
            {isPro ? (
              <><span className="font-semibold">Your Pro subscription is deleted with the workspace.</span>{" "}
              {typeof proDaysLeft === "number" && proDaysLeft > 0 ? `The ${proDaysLeft} day${proDaysLeft === 1 ? "" : "s"} of Pro you have left are lost` : "Any Pro time you have left is lost"}
              {" "}and can't be restored or moved to a new workspace. Paid fees are non-refundable.</>
            ) : (
              <>If this workspace is on Pro, the Pro subscription is deleted with it. It can't be restored or moved to a new workspace, and paid fees are non-refundable.</>
            )}
          </p>
        </div>
        
        {!confirmingReset ? (
          <Button variant="destructive" size="sm" onClick={() => setConfirmingReset(true)}>
            <Trash2 className="w-3.5 h-3.5" /> Factory Reset Workspace
          </Button>
        ) : (
          <div className="space-y-3 p-3 bg-destructive/5 border border-destructive/30 rounded-lg">
            <p className="text-xs text-destructive font-medium">
              ⚠ This will permanently delete your ENTIRE workspace{isPro ? " and its Pro subscription" : ""}. Type RESET to confirm.
            </p>
            <Input value={resetText} onChange={(e) => setResetText(e.target.value)} placeholder="Type RESET" className="max-w-[160px]" />
            <div className="flex items-center gap-2">
              <Button variant="destructive" size="sm" onClick={handleFactoryReset} disabled={resetting || resetText !== "RESET"}>
                {resetting ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Resetting…</> : "Confirm Factory Reset"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => { setConfirmingReset(false); setResetText(""); }}>Cancel</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
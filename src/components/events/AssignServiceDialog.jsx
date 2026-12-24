import { useState, useEffect, useMemo, useRef } from "react";
import { base44 } from "@/api/base44Client";
import {
  AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter
} from "@/components/ui/AppDialog";
import DialogContextCard from "@/components/common/DialogContextCard";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import Toggle from "@/components/common/Toggle";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/utils/format";
import { resolveFYForDate } from "@/lib/financialYearService";
import { useFinancialYear } from "@/hooks/useFinancialYear";
import { isSelfMember } from "@/lib/teamService";
import {
  normalizeProviderName,
  ensureServiceProvider,
  buildProviderSuggestions
} from "@/lib/serviceProviderService";
import ServiceProviderAutocomplete from "@/components/events/ServiceProviderAutocomplete";
import { Wallet, Crown, Plus, Check, Briefcase } from "lucide-react";
import AddOnTag from "@/components/common/AddOnTag";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateEntities } from "@/lib/queryInvalidation";
import { useSubmitGuard } from "@/hooks/useSubmitGuard";
import { assertOnline } from "@/lib/offlineGuard";
import { recordPayment } from "@/lib/clientEdgeFunctions";
import { useT } from "@/hooks/useT";
import { usePaymentPreset } from "@/hooks/usePaymentPreset";

export default function AssignServiceDialog({
  open, onClose, onSaved, onFlush,
  event, workspaceId, currency = "INR",
  services = [], members = [],
  providers = [],
  existingAssignments = [],
  onAddService,
  selectServiceId
}) {
  const pm = usePaymentPreset(); // the workspace currency's payment methods and their names
  const t = useT();
  const [provider, setProvider] = useState({ id: "", name: "", type: "custom" });
  const [serviceId, setServiceId] = useState("");
  const [agreedRate, setAgreedRate] = useState("");
  const [rateType, setRateType] = useState("Fixed");
  const [isAddon, setIsAddon] = useState(false);
  const [notes, setNotes] = useState("");
  const { saving, start, stop } = useSubmitGuard();
  const [error, setError] = useState("");
  const [recordPaymentNow, setRecordPaymentNow] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const { fiscalYears } = useFinancialYear();
  const queryClient = useQueryClient();
  // Services added in a row without closing: listed at the top, and the refetch is held until the dialog closes.
  const [addedList, setAddedList] = useState([]);
  const dirty = useRef(false);
  const closeDialog = () => {
    if (dirty.current) {
      dirty.current = false;
      invalidateEntities(queryClient, ["EventServiceAssignment", "Event", "FinancialTransaction"]);
      onFlush?.();
    }
    onClose?.();
  };

  const suggestions = useMemo(
    () => buildProviderSuggestions(members, providers),
    [members, providers]
  );

  const liveAssignments = useMemo(
    () => (existingAssignments || []).filter((a) => a.event_id === event?.id && a.assignment_status !== "removed"),
    [existingAssignments, event]
  );

  const selectedMember = provider.type === "member" ? members.find((m) => m.id === provider.id) : null;
  const selectedProviderIsSelf = isSelfMember(selectedMember);

  const selfMember = useMemo(() => members.find((m) => isSelfMember(m)), [members]);
  const selfAlreadyProvider = useMemo(() => {
    if (!selfMember) return false;
    return (existingAssignments || []).some(
      (a) => a.provider_id === selfMember.id && a.assignment_status !== "removed"
    );
  }, [selfMember, existingAssignments]);

  const filteredSuggestions = useMemo(() => {
    if (!selfAlreadyProvider) return suggestions;
    return suggestions.filter((s) => !s.isSelf);
  }, [suggestions, selfAlreadyProvider]);

  // Reset only when the dialog opens; an event refetch must not clear the form.
  const wasOpen = useRef(false);
  useEffect(() => {
    const justOpened = open && !wasOpen.current;
    wasOpen.current = open;
    if (justOpened) {
      setAddedList([]);
      setError("");
      setProvider({ id: "", name: "", type: "custom" });
      setServiceId("");
      setAgreedRate("");
      setRateType("Fixed");
      setIsAddon(false);
      setNotes("");
      setRecordPaymentNow(false);
      setPaymentAmount("");
      setPaymentDate(event?.start_date || "");
      setPaymentMethod("Cash");
    }
  }, [open, event]);

  useEffect(() => {
    if (selectedProviderIsSelf) setRecordPaymentNow(false);
  }, [selectedProviderIsSelf]);

  const onServiceChange = (id) => {
    setServiceId(id);
    const svc = services.find((s) => s.id === id);
    if (svc) {
      setAgreedRate(String(svc.default_rate || 0));
      setRateType(svc.rate_type || "Fixed");
    }
  };
  // A service just added with "Add new service" is picked as soon as it appears in the list.
  const pickedNew = useRef("");
  useEffect(() => {
    if (!open || !selectServiceId || pickedNew.current === selectServiceId) return;
    if (!services.some((x) => x.id === selectServiceId)) return;
    pickedNew.current = selectServiceId;
    onServiceChange(selectServiceId);
  }, [open, selectServiceId, services]);
  // A picked service that disappears (its save failed) is un-picked, so Assign can't point at it.
  useEffect(() => {
    if (serviceId && !services.some((x) => x.id === serviceId)) setServiceId("");
  }, [serviceId, services]);


  const validate = () => {
    if (!serviceId) return t("Please select a service.");
    const amt = Number(agreedRate);
    if (agreedRate === "" || isNaN(amt) || amt < 0) return t("Rate must be a valid non-negative number.");
    if (recordPaymentNow) {
      const pAmt = Number(paymentAmount);
      if (!paymentAmount || isNaN(pAmt) || pAmt <= 0) return t("Payment amount must be greater than zero.");
      if (!paymentDate) return t("Please select a payment date.");
      if (!paymentMethod) return t("Please select a payment method.");
      const fy = resolveFYForDate(paymentDate, fiscalYears);
      if (!fy) return t("No Financial Year is available for this payment date. Please create the applicable Financial Year first.");
    }
    return "";
  };

  const resetForNext = () => {
    setError(""); setProvider({ id: "", name: "", type: "custom" }); setServiceId(""); setAgreedRate("");
    setRateType("Fixed"); setIsAddon(false); setNotes(""); setRecordPaymentNow(false); setPaymentAmount("");
    setPaymentDate(event?.start_date || ""); setPaymentMethod("Cash");
  };

  const handleSubmit = async (e, another = false) => {
    e.preventDefault();
    const v = validate();
    if (v) { setError(v); return; }
    if (!assertOnline()) return;
    if (!start()) return;
    setError("");
    try {
      const svc = services.find((s) => s.id === serviceId);
      const providerName = normalizeProviderName(provider.name);

      if (provider.type === "custom" && providerName) {
        await ensureServiceProvider(workspaceId, providerName, providers);
      }

      const payload = {
        workspace_id: workspaceId,
        event_id: event.id,
        service_id: serviceId,
        service_name_snapshot: svc?.name || "",
        provider_id: provider.type === "member" ? provider.id : null,
        provider_name_snapshot: providerName,
        agreed_rate: Number(agreedRate) || 0,
        rate_type: rateType,
        is_addon: isAddon,
        assignment_status: "assigned",
        notes: notes.trim()
      };
      const saved = await base44.entities.EventServiceAssignment.create(payload);
      const currentIds = Array.isArray(event?.service_ids) ? event.service_ids : [];
      if (!currentIds.includes(serviceId)) {
        // Not awaited: the assignment is saved; this list sync needn't hold the dialog open.
        base44.entities.Event.update(event.id, {
          service_ids: [...currentIds, serviceId]
        }).catch(() => {});
      }
      if (recordPaymentNow) {
        const fy = resolveFYForDate(paymentDate, fiscalYears);
        if (!fy) {
          setError(t("No Financial Year is available for this payment date. Please create the applicable Financial Year first."));
          return;
        }
        await recordPayment({
          kind: "service",
          workspace_id: workspaceId,
          event_id: event.id,
          service_assignment_id: saved.id,
          amount: Number(paymentAmount),
          payment_method: paymentMethod,
          transaction_date: paymentDate,
          notes: `Service payment: ${svc?.name || ""}${providerName ? ` (${providerName})` : ""}${notes.trim() ? ` · ${notes.trim()}` : ""}`,
          financial_year_id: fy.id
        });
      }
      if (another) {
        dirty.current = true;
        onSaved?.(saved, { silent: true });
        setAddedList((l) => [...l, { id: saved.id, name: svc?.name || "", provider: providerName, isAddon }]);
        resetForNext();
      } else {
        invalidateEntities(queryClient, ["EventServiceAssignment", "Event", "FinancialTransaction"]);
        dirty.current = false;
        onSaved?.(saved);
        onClose?.();
      }
    } catch (err) {
      setError(err?.message || t("Failed to assign service. Please try again."));
    } finally {
      stop();
    }
  };

  return (
    <AppDialog open={open} onOpenChange={(o) => !o && closeDialog()}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>{t("Add Service")}</AppDialogTitle>
          <AppDialogDescription>
            {t("Assign a service to this event.")}
          </AppDialogDescription>
        </AppDialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <AppDialogBody className="space-y-3">
            <DialogContextCard event={event} compact />
            {liveAssignments.length > 0 && (
              <div className="rounded-lg bg-muted/40 border border-border p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Briefcase className="w-3.5 h-3.5 text-muted-foreground" /> {t("Services on this event")}
                  {addedList.length > 0 && <span className="ml-auto text-[11px] font-medium text-primary">{addedList.length} {t("added just now")}</span>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {liveAssignments.map((a) => {
                    const isNew = addedList.some((x) => x.id === a.id);
                    return (
                      <span key={a.id} className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                        isNew ? "bg-primary/10 border-primary/30 text-primary" : "bg-card border-border text-foreground"
                      )}>
                        {isNew && <Check className="w-3 h-3" />}
                        {a.service_name_snapshot || t("Service")}
                        {a.provider_name_snapshot && <span className="text-[10px] font-normal text-muted-foreground">— {a.provider_name_snapshot}</span>}
                        {a.is_addon && <AddOnTag className="ml-0.5" />}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          <div className="space-y-1.5">
            <Label>{t("Service Provider")}</Label>
            <ServiceProviderAutocomplete
              value={provider}
              onChange={setProvider}
              suggestions={filteredSuggestions}
              placeholder={t("Type or select a provider…")}
            />
            <p className="text-xs text-muted-foreground">
              {t("Select an existing provider or type a new one. Custom providers are saved to your workspace for future use.")}
            </p>
            {selfAlreadyProvider && (
              <p className="text-xs text-muted-foreground">
                {t("Owner (Self) is already assigned as a provider for this event.")}
              </p>
            )}
            {selectedProviderIsSelf && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <Crown className="w-3.5 h-3.5" />
                {t("Workspace Owner (Self) — owner share, no external payment.")}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{t("Service")} <span className="text-destructive">*</span></Label>
            <Select value={serviceId} onChange={(e) => onServiceChange(e.target.value)} className="w-full">
              <option value="">{t("Select a service")}</option>
              {services.filter((s) => s.status === "active").map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
            {services.filter((s) => s.status === "active").length === 0 && (
              <p className="text-xs text-muted-foreground">{t("No services available.")}{!onAddService && ` ${t("Add services in Preferences → Business Setup.")}`}</p>
            )}
            {onAddService && (
              <button type="button" onClick={onAddService} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                <Plus className="w-3.5 h-3.5" />{t("Add new service")}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("Rate")} ({currency}) <span className="text-destructive">*</span></Label>
              <Input
                type="number" inputMode="decimal"
                min="0"
                step="0.01"
                value={agreedRate}
                onChange={(e) => setAgreedRate(e.target.value)}
                placeholder="0"
              />
              {serviceId && (() => {
                const svc = services.find((s) => s.id === serviceId);
                const masterRate = svc?.default_rate || 0;
                const currentRate = Number(agreedRate) || 0;
                if (masterRate && currentRate !== masterRate) {
                  return (
                    <p className="text-[11px] text-muted-foreground">
                      {t("Master rate")}: {formatMoney(masterRate, currency)} · {t("Event-specific override")}
                    </p>
                  );
                }
                return (
                  <p className="text-[11px] text-muted-foreground">
                    {t("Loaded from master")}: {formatMoney(masterRate, currency)}
                  </p>
                );
              })()}
            </div>
            <div className="space-y-1.5">
              <Label>{t("Rate Type")}</Label>
              <Select value={rateType} onChange={(e) => setRateType(e.target.value)} className="w-full">
                <option value="Fixed">{t("Fixed")}</option>
                <option value="Per Day">{t("Per Day")}</option>
                <option value="Per Unit">{t("Per Unit")}</option>
              </Select>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="cursor-pointer">{t("Add-on (last-minute request)")}</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("Adds this amount on top of the contract value.")}
                </p>
              </div>
              <Toggle checked={isAddon} onChange={setIsAddon} label={t("Add-on")} />
            </div>
            {isAddon && (
              <div className="mt-2 pt-2 border-t border-border">
                <p className="text-xs text-warning font-medium">
                  {t("This service will be added to the contract value as an add-on.")}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{t("Notes")}</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("Assignment notes (optional)")} />
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-muted-foreground" />
                <Label className={cn(!selectedProviderIsSelf && "cursor-pointer")}>{t("Record Payment Now")}</Label>
              </div>
              <Toggle
                checked={recordPaymentNow && !selectedProviderIsSelf}
                onChange={selectedProviderIsSelf ? () => {} : setRecordPaymentNow}
                label={t("Record Payment")}
              />
            </div>
            {selectedProviderIsSelf ? (
              <p className="text-xs text-muted-foreground">
                {t("The workspace owner cannot be paid as a service provider — this is treated as owner share.")}
              </p>
            ) : recordPaymentNow && (
              <div className="space-y-3 pt-1 border-t border-border">
                <p className="text-xs text-muted-foreground">
                  {t("Creates an expense transaction. Financial Year is auto-assigned from the payment date.")}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>{t("Payment Amount")} <span className="text-destructive">*</span></Label>
                    <Input
                      type="number" inputMode="decimal"
                      min="0.01"
                      step="0.01"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("Payment Date")} <span className="text-destructive">*</span></Label>
                    <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("Payment Method")} <span className="text-destructive">*</span></Label>
                  <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full">
                    {pm.methodsWith(paymentMethod).map((m) => <option key={m} value={m}>{t(pm.label(m))}</option>)}
                  </Select>
                </div>
                {paymentDate && (() => {
                  const fy = resolveFYForDate(paymentDate, fiscalYears);
                  return fy ? (
                    <p className="text-xs text-muted-foreground">
                      {t("Will be recorded under")} <span className="font-medium text-foreground">{fy.fy_id}</span> ({fy.label})
                    </p>
                  ) : (
                    <p className="text-xs text-destructive">
                      {t("No Financial Year covers this date. Create the applicable FY first.")}
                    </p>
                  );
                })()}
              </div>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          </AppDialogBody>

          <AppDialogFooter>
            <Button type="button" variant="outline" onClick={closeDialog} disabled={saving}>{addedList.length ? t("Done") : t("Cancel")}</Button>
            <Button type="button" variant="outline" onClick={(e) => handleSubmit(e, true)} disabled={saving}>{t("Save & add more")}</Button>
            <Button type="submit" disabled={saving}>
              {saving ? t("Adding…") : t("Add Service")}
            </Button>
          </AppDialogFooter>
        </form>
      </AppDialogContent>
    </AppDialog>
  );
}
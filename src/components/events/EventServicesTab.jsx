import { Plus, Briefcase, AlertTriangle } from "lucide-react";
import AnimatedHeight from "@/components/common/AnimatedHeight";
import Card from "@/components/common/Card";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ServiceAssignmentCard from "@/components/events/ServiceAssignmentCard";
import FinancialSummaryCards from "@/components/events/FinancialSummaryCards";
import { serviceAssignmentPaid, clientPaidInFull } from "@/lib/financeService";
import { formatMoney } from "@/utils/format";
import { useT } from "@/hooks/useT";

export default function EventServicesTab({
  event, services, serviceAssignments, currency,
  contractValue,
  transactions, membersById = {},
  costOverrun,
  onAddService, onRemoveService, onEditService, onAddPayment, onShareService,
  onRefresh,
  viewToggle, dateView
}) {
  const t = useT();
  const activeAssignments = (serviceAssignments || []).filter((a) => a.assignment_status !== "removed");

  const serviceTotalRate = activeAssignments.reduce((s, a) => s + (Number(a.agreed_rate) || 0), 0);
  // The owner's own share (Self as provider) counts as paid once the client has paid in full.
  const ownerCleared = clientPaidInFull(transactions, event, contractValue);
  const serviceTotalPaid = activeAssignments.reduce(
    (s, a) => s + (ownerCleared && a.provider_id && membersById[a.provider_id]?.is_self ? (Number(a.agreed_rate) || 0) : serviceAssignmentPaid(transactions, a.id)), 0
  );
  const serviceTotalRemaining = Math.max(0, serviceTotalRate - serviceTotalPaid);

  return (
    <div className="space-y-4">
      {costOverrun && (
        <div className="flex items-start gap-2 bg-destructive/5 border border-destructive/30 rounded-lg p-3 text-sm text-destructive">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t("Team + Service cost")} ({formatMoney(costOverrun.combined, currency)}) {t("exceeds contract value")} ({formatMoney(costOverrun.contractValue, currency)}) {t("by")} {formatMoney(costOverrun.overrun, currency)}</span>
        </div>
      )}
      <FinancialSummaryCards
        totalRate={serviceTotalRate}
        totalPayments={serviceTotalPaid}
        totalRemaining={serviceTotalRemaining}
        currency={currency}
      />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">{t("Services")}</span>
          <span className="text-xs text-muted-foreground">({activeAssignments.length})</span>
        </div>
        <Button size="sm" onClick={onAddService}>
          <Plus className="w-3.5 h-3.5" /> {t("Add Service")}
        </Button>
      </div>

      {viewToggle}

      <AnimatedHeight>
      <div key={dateView ? "date" : "member"} className="motion-safe:animate-fade-in">
      {activeAssignments.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            title={t("No services assigned")}
            description={t("Add services to track what's included.")}
            action={
              <Button size="sm" onClick={onAddService}>
                <Plus className="w-3.5 h-3.5" /> {t("Add Service")}
              </Button>
            }
          />
        </Card>
      ) : dateView ? (
        dateView
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activeAssignments.map((a) => {
            const svc = services.find((s) => s.id === a.service_id);
            return (
              <ServiceAssignmentCard
                key={a.id}
                assignment={a}
                service={svc}
                event={event}
                currency={currency}
                contractValue={contractValue}
                transactions={transactions}
                membersById={membersById}
                onAddPayment={onAddPayment}
                onEdit={onEditService}
                onRemove={onRemoveService}
                onShare={onShareService}
                onRefresh={onRefresh}
              />
            );
          })}
        </div>
      )}
      </div>
      </AnimatedHeight>
    </div>
  );
}
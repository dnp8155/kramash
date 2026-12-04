import { Link } from "react-router-dom";
import { XCircle, Undo2, Clock, Loader2 } from "lucide-react";
import {
  AppDialog, AppDialogContent, AppDialogTitle, AppDialogDescription, AppDialogBody, AppDialogFooter,
} from "@/components/ui/AppDialog";
import Button from "@/components/common/Button";
import { VARIANTS as WELCOME, ProWelcomeDetails } from "@/components/plan/ProWelcomeDialog";
import { useT } from "@/hooks/useT";

// What the person sees when a payment did not end in Pro straight away. A success is celebrated by ProWelcomeDialog
// once the plan reloads; these stay on screen until closed, because a toast is easy to miss when money may have moved.
// activating → Razorpay took the payment and Pro is being switched on (the page keeps checking and swaps this for the
// Pro sheet by itself); unconfirmed → still not on after a few minutes.
const KINDS = {
  activating: {
    icon: Loader2,
    spin: true,
    tone: "bg-primary/10 text-primary ring-primary/5",
    title: "Activating your Pro…",
    sub: "Your payment went through. We're confirming it with Razorpay, which usually takes under a minute.",
    note: "You can keep this open or close it: Pro switches on by itself as soon as it's confirmed. Please don't pay again.",
  },
  cancelled: {
    icon: Undo2,
    tone: "bg-muted text-muted-foreground ring-muted/50",
    title: "Payment cancelled",
    sub: "You closed the payment window, so nothing was charged and your plan has not changed.",
    note: null,
  },
  failed: {
    icon: XCircle,
    tone: "bg-destructive/10 text-destructive ring-destructive/5",
    title: "Payment failed",
    sub: "The payment did not go through, so Pro has not been added.",
    note: "If money was deducted from your account, your bank returns it automatically, usually within 5–7 business days.",
  },
  unconfirmed: {
    icon: Clock,
    tone: "bg-warning/10 text-warning ring-warning/5",
    title: "Still confirming your payment",
    sub: "This is taking longer than usual. If you were charged, Pro switches on by itself, so please don't pay again.",
    note: "If Pro hasn't appeared within 30 minutes, write to us with the payment ID below and we'll sort it out.",
  },
};

// success: the "Activating your Pro…" sheet turned into the Pro welcome in place (no second sheet). welcome carries
// { variant, cycle, startedAt, expiresAt } for it.
export default function PaymentResultDialog({ open, onOpenChange, kind = "failed", detail, paymentId, onRetry, welcome }) {
  const t = useT();
  if (kind === "success") {
    const w = WELCOME[welcome?.variant] || WELCOME.paid;
    const WIcon = w.icon;
    return (
      <AppDialog open={open} onOpenChange={onOpenChange}>
        <AppDialogContent maxWidth="max-w-md">
          {/* The big icon and title scroll with the content (not pinned): on a short screen nothing slides behind them. */}
          <AppDialogBody>
            <div className="flex flex-col items-center text-center gap-1 pb-4 px-6" data-dialog-hero>
              <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
                <WIcon className="h-8 w-8" />
              </div>
              <AppDialogTitle className="pr-0 text-xl">{t(w.title)}</AppDialogTitle>
              <AppDialogDescription className="pr-0">{t(w.sub)}</AppDialogDescription>
            </div>
            <ProWelcomeDetails cycle={welcome?.cycle} startedAt={welcome?.startedAt} expiresAt={welcome?.expiresAt} />
          </AppDialogBody>
          <AppDialogFooter>
            <Button onClick={() => onOpenChange(false)}>{t("Let's go")}</Button>
          </AppDialogFooter>
        </AppDialogContent>
      </AppDialog>
    );
  }
  const k = KINDS[kind] || KINDS.failed;
  const Icon = k.icon;
  return (
    <AppDialog open={open} onOpenChange={onOpenChange}>
      <AppDialogContent maxWidth="max-w-md">
        {/* The big icon and title scroll with the content (not pinned): on a short screen nothing slides behind them. */}
        <AppDialogBody className="space-y-3">
          <div className="flex flex-col items-center text-center gap-1 pb-4 px-6" data-dialog-hero>
            <div className={`mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full ring-8 ${k.tone}`}>
              <Icon className={`h-8 w-8 ${k.spin ? "animate-spin" : ""}`} />
            </div>
            <AppDialogTitle className="pr-0 text-xl">{k.title}</AppDialogTitle>
            <AppDialogDescription className="pr-0">{k.sub}</AppDialogDescription>
          </div>
          {detail && <p className="text-sm text-foreground text-center">{detail}</p>}
          {k.note && <p className="text-sm text-muted-foreground text-center">{k.note}</p>}
          {paymentId && (
            <div className="rounded-xl border border-border bg-card px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">Payment ID</span>
              <span className="text-xs font-medium text-foreground break-all text-right select-all">{paymentId}</span>
            </div>
          )}
          {kind !== "cancelled" && kind !== "activating" && (
            <p className="text-xs text-muted-foreground text-center">
              Need help? Email <a href="mailto:kramashaofficial@gmail.com" className="font-medium text-foreground underline underline-offset-2">kramashaofficial@gmail.com</a>
              {" "}from your sign-in address, or read the <Link to="/refund-policy" className="font-medium text-foreground underline underline-offset-2">Refund &amp; Cancellation Policy</Link>.
            </p>
          )}
        </AppDialogBody>
        <AppDialogFooter>
          {(kind === "cancelled" || kind === "failed") && onRetry && <Button onClick={onRetry}>Try again</Button>}
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </AppDialogFooter>
      </AppDialogContent>
    </AppDialog>
  );
}

import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { AppDialog, AppDialogContent, AppDialogHeader, AppDialogTitle, AppDialogBody } from "@/components/ui/AppDialog";
import { useT } from "@/hooks/useT";

// The info icon in the offline banner: only the few things that matter, no long lists.
// The full explanation is the "Offline Mode" accordion in Help & Support → Help Center (linked below).
export const WORKS_OFFLINE = [
  "See pages you opened before",
  "Add a lead, a lead note or an expense",
  "Use the rate estimator",
  "Sign a PDF",
];

export default function OfflineHelpDialog({ open, onOpenChange }) {
  const t = useT();
  return (
    <AppDialog open={open} onOpenChange={onOpenChange}>
      <AppDialogContent>
        <AppDialogHeader>
          <AppDialogTitle>{t("What works offline")}</AppDialogTitle>
        </AppDialogHeader>
        <AppDialogBody className="space-y-4">
          <ul className="space-y-2.5">
            {WORKS_OFFLINE.map((x) => (
              <li key={x} className="flex items-center gap-2.5 text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-success" aria-hidden="true" />
                {t(x)}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t("Everything else needs internet. Things you add offline are sent when you're back online.")}</p>
          <Link to="/help?guide=offline-mode" onClick={() => onOpenChange?.(false)} className="inline-block text-xs font-semibold text-primary underline underline-offset-2">
            {t("More details")}
          </Link>
        </AppDialogBody>
      </AppDialogContent>
    </AppDialog>
  );
}

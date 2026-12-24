import { WifiOff } from "lucide-react";
import Button from "@/components/common/Button";
import { useT } from "@/hooks/useT";

// Shown instead of a never-ending skeleton when there is no connection and nothing saved on this device yet.
export default function OfflineNoData({ onRetry, online = false, className }) {
  const t = useT();
  return (
    <div className={className || "p-4 sm:p-6"}>
      <div className="flex flex-col items-center text-center p-10 rounded-[15px] border border-border bg-card">
        <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
          <WifiOff className="w-6 h-6 text-muted-foreground" />
        </div>
        <h3 className="text-base font-semibold text-foreground">
          {online ? t("Taking longer than usual") : t("You're offline")}
        </h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm">
          {online
            ? t("The connection looks slow. Your data will appear as soon as it loads.")
            : t("This page hasn't been opened on this device yet, so there's nothing saved to show. It will load when you're back online.")}
        </p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry || (() => window.location.reload())}>
          {t("Try again")}
        </Button>
      </div>
    </div>
  );
}

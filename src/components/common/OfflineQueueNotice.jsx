import { useQueryClient } from "@tanstack/react-query";
import { CloudUpload, AlertCircle } from "lucide-react";
import { useOnlineStatus } from "@/hooks/usePWA";
import { useOfflineQueue, retryFailedItems, discardOfflineItem } from "@/lib/offlineQueue";
import { useT } from "@/hooks/useT";

// Under the header: things saved on this device that have not reached the server yet, and ones that could not be sent.
export default function OfflineQueueNotice() {
  const t = useT();
  const queryClient = useQueryClient();
  const online = useOnlineStatus();
  const { items, pending, failed, flushing } = useOfflineQueue();
  if (!pending && !failed) return null;

  const failedItems = items.filter((i) => i.status === "failed");
  // Whole sentences (the number first), so each translates as one piece.
  const waitingText = pending === 1
    ? t("1 change is saved on this device. It will be sent when you're back online.")
    : `${pending} ${t("changes are saved on this device. They will be sent when you're back online.")}`;
  const sendingText = pending === 1 ? t("Sending 1 saved change…") : `${pending} ${t("saved changes are being sent…")}`;
  const failedText = failed === 1 ? t("1 saved change could not be sent.") : `${failed} ${t("saved changes could not be sent.")}`;

  return (
    <div className="shrink-0 px-4 sm:px-6 pt-3 space-y-2" role="status">
      {pending > 0 && (
        <div className="text-xs text-foreground bg-primary/5 border border-primary/20 rounded-md px-3 py-2 flex items-center gap-1.5">
          <CloudUpload className={`w-3.5 h-3.5 shrink-0 text-primary ${flushing ? "animate-pulse" : ""}`} aria-hidden="true" />
          <span className="flex-1">
            {online || flushing ? sendingText : waitingText}
          </span>
        </div>
      )}
      {failed > 0 && (
        <div className="text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-md px-3 py-2 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="flex-1 font-medium">{failedText}</span>
            <button type="button" onClick={() => retryFailedItems(queryClient)} disabled={!online} className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 disabled:no-underline disabled:opacity-50">
              {t("Try again")}
            </button>
          </div>
          <ul className="space-y-1">
            {failedItems.slice(0, 3).map((i) => (
              <li key={i.id} className="flex items-start gap-2 text-foreground/80">
                <span className="flex-1 min-w-0 break-words">{i.label ? `${i.label}: ` : ""}{i.error}</span>
                <button type="button" onClick={() => discardOfflineItem(queryClient, i.id)} className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80 text-destructive">
                  {t("Remove")}
                </button>
              </li>
            ))}
          </ul>
          {failedItems.length > 3 && <p className="text-foreground/70">{`+${failedItems.length - 3} ${t("more")}`}</p>}
        </div>
      )}
    </div>
  );
}

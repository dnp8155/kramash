import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import { useOnlineStatus } from "@/hooks/usePWA";
import { getRestoredAt, getResumedAt, isPageDataKey } from "@/lib/queryPersistence";
import { useT } from "@/hooks/useT";

// Shown above the page whenever what is on screen may not be the latest:
//  - offline: the page is showing data saved on this device,
//  - online, but a list on screen could not be refreshed yet (old saved data still waiting, or the refresh failed).
// It goes away by itself once the lists are refreshed. Offline, the banner above says why; online, Refresh retries.
// "" = nothing to say · "offline" · "stale"
function useNoticeMode() {
  const queryClient = useQueryClient();
  const online = useOnlineStatus();
  const [mode, setMode] = useState("");

  useEffect(() => {
    const cache = queryClient.getQueryCache();
    const compute = () => {
      const since = Math.max(getRestoredAt(), getResumedAt());
      let onScreen = false;
      let stale = false;
      for (const q of cache.getAll()) {
        if (q.getObserversCount() === 0 || q.state.data === undefined || !isPageDataKey(q.queryKey)) continue;
        onScreen = true;
        const old = since > 0 && q.state.dataUpdatedAt < since;
        const failed = q.state.status === "error" && q.state.fetchStatus !== "fetching";
        const partial = !!(q.state.data?.partialError || q.state.data?.partial); // some of the page's requests did not load
        if ((old && q.state.fetchStatus === "paused") || failed || partial) stale = true;
      }
      if (!onScreen) return "";
      if (!online) return "offline";
      return stale ? "stale" : "";
    };
    setMode(compute());
    return cache.subscribe(() => setMode(compute()));
  }, [queryClient, online]);

  return mode;
}

export default function SavedDataNotice() {
  const t = useT();
  const queryClient = useQueryClient();
  const mode = useNoticeMode();
  const [refreshing, setRefreshing] = useState(false);
  if (!mode) return null;

  // Always tappable. Offline there is nothing to wait for, so it tries and gives up after a few seconds instead of
  // spinning until the connection returns.
  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.race([
        queryClient.refetchQueries({ type: "active" }),
        new Promise((resolve) => setTimeout(resolve, 6000)),
      ]);
    } catch { /* the banner stays if it still could not refresh */ }
    finally { setRefreshing(false); }
  };

  return (
    <div className="shrink-0 px-4 sm:px-6 pt-3" role="status">
      <div className="text-xs text-warning bg-warning/5 border border-warning/20 rounded-md px-3 py-2 flex items-center gap-1.5">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="flex-1">{t("Some data could not be loaded — showing last saved.")}</span>
        <button
          type="button"
          onClick={refresh}
          className={`shrink-0 px-2 py-1 -my-1 -mr-1 rounded font-semibold underline underline-offset-2 hover:bg-warning/10 active:bg-warning/20 ${refreshing ? "animate-pulse" : ""}`}
        >
          {refreshing ? t("Refreshing…") : t("Refresh")}
        </button>
      </div>
    </div>
  );
}

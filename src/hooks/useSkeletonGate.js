import { useEffect, useState } from "react";
import { useOnlineStatus } from "@/hooks/usePWA";

// A skeleton is for a short wait, not a permanent state. With no connection (or a connection that hangs) a query
// can sit "loading" for ever, so the page would show grey blocks and nothing else.
//   skeleton: show the page skeleton (loading, online, and not yet slow)
//   noData:   loading ended or stalled with nothing saved to show; render a clear offline / retry message instead
// When a saved copy exists the query isn't "loading" at all, so the page shows that copy as before.
export default function useSkeletonGate(isLoading, hasData, graceMs = 6000) {
  const online = useOnlineStatus();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!isLoading) { setSlow(false); return undefined; }
    const id = setTimeout(() => setSlow(true), graceMs);
    return () => clearTimeout(id);
  }, [isLoading, graceMs]);

  const stalled = isLoading && (!online || slow);
  return {
    skeleton: isLoading && !stalled,
    noData: !hasData && (stalled || (!isLoading && !online)),
    online,
  };
}

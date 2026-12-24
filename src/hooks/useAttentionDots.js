// Blue dots in the menu:
// - App & Updates: a new version of the app is ready to install.
// - SaaS Admin (platform admins only): a new website message or an open support ticket is waiting.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useServiceWorkerUpdate } from "@/hooks/usePWA";
import { fetchAdminAttentionCount } from "@/lib/oneCall";

export function useUpdateDot() {
  return useServiceWorkerUpdate().updateAvailable;
}

async function countWaiting() {
  const one = await fetchAdminAttentionCount(); // one call (0083_one_call_reads.sql)
  if (one !== null) return one;
  const count = async (table, column, value) => {
    const { count: n, error } = await supabase.from(table).select("id", { count: "exact", head: true }).eq(column, value);
    return error ? 0 : n || 0;
  };
  const [messages, tickets] = await Promise.all([count("contact_messages", "status", "new"), count("support_tickets", "status", "open")]);
  return messages + tickets;
}

export function useAdminDot() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { data = 0 } = useQuery({
    queryKey: ["admin-attention"],
    queryFn: countWaiting,
    enabled: isAdmin,
    staleTime: 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
  return isAdmin && data > 0;
}

// Same look everywhere: a small app-blue dot.
export const DOT_CLASS = "w-2 h-2 rounded-full bg-primary ring-2 ring-card shrink-0";

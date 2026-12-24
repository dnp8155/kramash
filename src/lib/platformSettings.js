// Switches the platform admin can flip without a release (table platform_settings, Admin → Plans & Pricing).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";

async function readSetting(key) {
  const { data, error } = await supabase.from("platform_settings").select("value").eq("key", key).maybeSingle();
  if (error) throw error;
  return data ? data.value : undefined;
}

// Refer & Earn on or off. On while loading, and if the setting can't be read (before migration 0081, offline).
export function useReferralsEnabled() {
  const { data } = useQuery({
    queryKey: ["platform-setting", "referrals_enabled"],
    queryFn: () => readSetting("referrals_enabled").catch(() => undefined),
    staleTime: 5 * 60 * 1000,
  });
  return data !== false;
}

// Admin only (the database refuses everyone else).
export function useSetPlatformSetting() {
  const qc = useQueryClient();
  return async (key, value) => {
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("platform_settings").upsert({ key, value, updated_by: user?.id || null, updated_at: new Date().toISOString() });
    if (error) throw error;
    qc.setQueryData(["platform-setting", key], value);
  };
}

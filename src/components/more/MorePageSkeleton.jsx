import { Skeleton } from "@/components/ui/skeleton";
import { navGroups, aboutLegalNav } from "@/constants/navigation";
import { useShowOutsideWorkNav } from "@/lib/outsideWork";
import { useReferralsEnabled } from "@/lib/platformSettings";

// Pages already in the phone's bottom bar, so More doesn't list them again (shared with the More page).
export const MOBILE_BAR_PATHS = ["/events", "/team", "/financial"];

// Mirrors the More page while it loads, on phones and desktop alike: title and line, My Profile card, the Your Plan
// card, then each group of rows, the About & Legal 2-column grid and Log out. The number of rows per group comes from
// the same menu list as the page, so the skeleton stays right when pages are added or removed.
function RowSk() {
  return (
    <div className="w-full flex items-center gap-3 bg-card rounded-[15px] p-4 border border-border/60 shadow-sm">
      <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
      <Skeleton className="h-4 w-32" />
      <Skeleton className="ml-auto w-4 h-4 rounded shrink-0" />
    </div>
  );
}

function HeadingSk({ w = "w-20" }) {
  return <Skeleton className={`h-3 ${w} mt-6 mb-2 mx-1`} />;
}

export default function MorePageSkeleton() {
  // Same switches as the page itself (Work from others, Refer & Earn), so no row appears or vanishes on load.
  const showOutside = useShowOutsideWorkNav();
  const referralsOn = useReferralsEnabled();
  const groups = navGroups
    .map((g) => ({ label: g.label, count: g.items.filter((i) => (!i.onlyWithOutsideWork || showOutside) && (!i.onlyWithReferrals || referralsOn) && !MOBILE_BAR_PATHS.includes(i.path)).length }))
    .filter((g) => g.count > 0);
  return (
    <div className="px-4 pt-6 pb-24 max-w-2xl mx-auto" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-24" />
      <Skeleton className="h-4 w-64 max-w-full mt-1" />

      {/* My Profile */}
      <div className="mt-6"><RowSk /></div>

      {/* Your Plan: title with the plan tag, and a line under it */}
      <HeadingSk w="w-16" />
      <div className="w-full flex items-center gap-3 bg-card rounded-[15px] p-4 border border-border/60 shadow-sm">
        <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-9 rounded" /></div>
          <Skeleton className="h-3 w-56 max-w-full" />
        </div>
        <Skeleton className="w-4 h-4 rounded shrink-0" />
      </div>

      {groups.map((g) => (
        <div key={g.label}>
          <HeadingSk />
          <div className="flex flex-col gap-2.5">
            {Array.from({ length: g.count }).map((_, i) => <RowSk key={i} />)}
          </div>
        </div>
      ))}

      {/* About & Legal: compact 2-column grid */}
      <HeadingSk w="w-28" />
      <div className="grid grid-cols-2 gap-2.5">
        {aboutLegalNav.map((i) => (
          <div key={i.path} className="flex items-center gap-2.5 bg-card rounded-2xl px-3 py-2.5 min-h-[56px] border border-border/60 shadow-sm">
            <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>

      {/* Log out */}
      <div className="mt-2.5"><RowSk /></div>
    </div>
  );
}

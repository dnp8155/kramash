import { Skeleton } from "@/components/ui/skeleton";
import { SkCard, SkField, SkPageHeader, SkStatGrid } from "@/components/common/Skeletons";

// Mirrors a lead card: name + priority tag, the source tag (with its ▾), contact lines, Convert + Quotation,
// then the coloured status select, the small spam shield and three round icon buttons (History, Edit, Delete).
function LeadCardSkeleton() {
  return (
    <SkCard className="p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 space-y-1.5">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-5 w-[72px] rounded-full ml-2" />
      </div>
      <div className="flex items-center gap-1.5 mb-3">
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
      <div className="space-y-1.5 mb-3">
        {/* phone row: number + round Call and WhatsApp buttons */}
        <div className="flex items-center gap-2">
          <Skeleton className="h-3.5 w-3.5 rounded shrink-0" />
          <Skeleton className="h-4 w-32 flex-1" style={{ maxWidth: "60%" }} />
          <Skeleton className="h-8 w-8 rounded-full shrink-0 ml-auto" />
          <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        </div>
        {[48, 36].map((w) => (
          <div key={w} className="flex items-center gap-2">
            <Skeleton className="h-3.5 w-3.5 rounded shrink-0" />
            <Skeleton className="h-4" style={{ width: `${w * 4}px`, maxWidth: "80%" }} />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2 mb-3">
        <Skeleton className="h-8 rounded-full" />
        <Skeleton className="h-8 w-[104px] rounded-full" />
      </div>
      <div className="flex items-center gap-2 pt-3 border-t border-border">
        <Skeleton className="h-8 flex-1 rounded-lg" />
        <Skeleton className="h-3.5 w-3.5 rounded-full shrink-0 mx-1.5" />
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
      </div>
    </SkCard>
  );
}

// Mirrors the Leads page: header (Export, Add — Add is hidden below lg), 4 stats, the List / Board / Insights
// switch (Board only from lg), search + two selects, then the card grid (1 / 2 / 3 columns).
export default function LeadsPageSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <SkPageHeader eyebrow={false} actions={[96, 118]} hideActionsBelowLg subtitleWidth="w-80" />

      <SkStatGrid />

      <div className="flex items-center gap-1 bg-foreground/[0.05] dark:bg-black/30 p-1 rounded-full w-fit max-w-full">
        <Skeleton className="h-8 w-16 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full max-lg:hidden" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <SkField className="flex-1" />
        <SkField className="sm:w-44" />
        <SkField className="sm:w-40" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <LeadCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

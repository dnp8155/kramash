import { Skeleton } from "@/components/ui/skeleton";
import { SkCard, SkField, SkStatGrid } from "@/components/common/Skeletons";

// Mirrors the Clients page: header (Portal access, Export, Add), 3 stat cards, search + filter chips (under the
// search on phones, beside it on wide screens), then client cards: name + contact line + count pill, and the
// actions row (View details + Call, WhatsApp, Edit).
function ClientCardSkeleton() {
  return (
    <SkCard className="p-4">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-52 max-w-full mt-1.5" />
        </div>
        <Skeleton className="h-5 w-16 rounded-full shrink-0" />
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Skeleton className="h-10 flex-1 rounded-full" />
        {/* Call + WhatsApp (only for clients with a phone) and Edit */}
        {[0, 1, 2].map((i) => <Skeleton key={i} className="w-10 h-10 rounded-full shrink-0" />)}
      </div>
    </SkCard>
  );
}

export default function ClientsPageSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <Skeleton className="h-6 sm:h-8 w-32" />
          <Skeleton className="h-4 mt-2 w-72 max-w-full" />
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <Skeleton className="h-8 w-[118px] rounded-full" />
          <Skeleton className="h-8 w-8 sm:w-[86px] rounded-full" />
          <Skeleton className="h-9 w-[130px] rounded-full max-lg:hidden" />
        </div>
      </div>

      <SkStatGrid count={3} className="grid-cols-2 sm:grid-cols-3" />

      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <SkField className="w-full lg:w-80 lg:shrink-0" />
        <div className="flex items-center gap-1.5 overflow-hidden py-0.5">
          <Skeleton className="h-9 w-16 rounded-full shrink-0" />
          <Skeleton className="h-9 w-36 rounded-full shrink-0" />
          <Skeleton className="h-9 w-28 rounded-full shrink-0" />
          <Skeleton className="h-9 w-32 rounded-full shrink-0" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <ClientCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

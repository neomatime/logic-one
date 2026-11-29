import { Skeleton } from "@/components/ui/display";

/** Layout-matched skeleton: hero, tab bar, metric row and two content panels. */
export function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading page">
      <Skeleton className="h-[168px] w-full" />
      <Skeleton className="h-10 w-1/2" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[112px]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

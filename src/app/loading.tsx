import { Skeleton } from "@/components/ui/display";

export default function RootLoading() {
  return (
    <div className="p-10" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
    </div>
  );
}

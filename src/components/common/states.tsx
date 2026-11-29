"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { AlertTriangle, Inbox, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/display";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-6 py-12 text-center", className)}>
      <Icon className="mb-1 size-8 text-steel" aria-hidden />
      <p className="text-[15px] font-medium text-navy">{title}</p>
      {description ? <p className="max-w-sm text-sm text-slate">{description}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function NoResults({ onReset, className }: { onReset: () => void; className?: string }) {
  return (
    <EmptyState
      className={className}
      icon={SearchX}
      title="No records match your filters"
      description="Try a different search term or clear the filters to see everything."
      action={
        <Button variant="secondary" size="sm" onClick={onReset}>
          Clear filters
        </Button>
      }
    />
  );
}

export function ErrorState({ message, onRetry, className }: { message?: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center gap-2 px-6 py-10 text-center", className)}>
      <AlertTriangle className="mb-1 size-7 text-danger-fg" aria-hidden />
      <p className="text-[15px] font-medium text-navy">This section could not be loaded</p>
      <p className="max-w-sm text-sm text-slate">{message ?? "The demo server did not respond. Your data is safe."}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" className="mt-2" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/** Rows of skeleton lines shaped like a list or table. */
export function ListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)} aria-label="Loading" role="status">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-8 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="h-2.5 w-2/5" />
          </div>
          <Skeleton className="h-6 w-20" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-3 border border-line bg-white p-5", className)} role="status" aria-label="Loading">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-3 w-2/3" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line border-y border-line">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid gap-4 px-4 py-3.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton key={c} className={cn("h-3.5", c === 0 ? "w-4/5" : "w-3/5")} />
          ))}
        </div>
      ))}
    </div>
  );
}

type AnyQuery = Pick<UseQueryResult<unknown>, "isPending" | "isError" | "error" | "refetch">;

/**
 * Renders a section once all its queries succeed. Each dashboard section uses its
 * own boundary so sections load (and fail) independently.
 */
export function QueryBoundary({
  queries,
  skeleton,
  children,
  className,
}: {
  queries: AnyQuery[];
  skeleton?: React.ReactNode;
  children: () => React.ReactNode;
  className?: string;
}) {
  const failed = queries.find((q) => q.isError);
  if (failed) {
    return (
      <ErrorState
        className={className}
        message={failed.error instanceof Error ? failed.error.message : undefined}
        onRetry={() => queries.filter((q) => q.isError).forEach((q) => void q.refetch())}
      />
    );
  }
  if (queries.some((q) => q.isPending)) return <>{skeleton ?? <ListSkeleton className={cn("p-5", className)} />}</>;
  return <>{children()}</>;
}

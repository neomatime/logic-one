"use client";

import { ErrorState } from "@/components/common/states";

export default function MyWorkError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="border border-line bg-white">
      <ErrorState message={error.message || "My Work could not be loaded."} onRetry={reset} className="py-20" />
    </div>
  );
}

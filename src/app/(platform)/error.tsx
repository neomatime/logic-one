"use client";

import { ErrorState } from "@/components/common/states";

export default function PlatformError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="border border-line bg-white">
      <ErrorState message={error.message || "An unexpected error occurred while rendering this page."} onRetry={reset} className="py-20" />
    </div>
  );
}

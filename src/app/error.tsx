"use client";

import { ErrorState } from "@/components/common/states";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <ErrorState message={error.message} onRetry={reset} />
    </main>
  );
}

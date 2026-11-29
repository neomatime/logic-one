"use client";

import { Dialog as DialogPrimitive } from "radix-ui";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { SheetContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/display";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";
import { useUiStore } from "@/stores/ui-store";
import { AppHeader } from "./app-header";
import { FloatingSidebar, SidebarNav } from "./floating-sidebar";

function useSessionHydrated() {
  return useSyncExternalStore(
    (cb) => useSessionStore.persist.onFinishHydration(cb),
    () => useSessionStore.persist.hasHydrated(),
    () => false,
  );
}

function MobileNavigation() {
  const open = useUiStore((s) => s.mobileNavOpen);
  const setOpen = useUiStore((s) => s.setMobileNavOpen);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname, setOpen]);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <SheetContent side="left" title="Navigation" className="w-[min(86vw,300px)]">
        <div className="overflow-y-auto px-2 py-3">
          <SidebarNav layoutId="mobile-active" onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </DialogPrimitive.Root>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh" role="status" aria-label="Loading LOGIC ONE">
      <div className="flex h-20 items-center gap-6 border-b border-line px-11">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="ml-auto h-12 w-[420px]" />
      </div>
      <div className="flex gap-6 px-5 pt-5">
        <Skeleton className="hidden h-[440px] w-[212px] lg:block" />
        <Skeleton className="h-[230px] flex-1" />
      </div>
    </div>
  );
}

/**
 * Authenticated application shell. The header and floating sidebar stay mounted
 * while page content transitions. Unauthenticated demo visitors go to sign-in.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useSessionHydrated();
  const userId = useSessionStore((s) => s.userId);
  const router = useRouter();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);

  useEffect(() => {
    if (hydrated && !userId) router.replace("/");
  }, [hydrated, userId, router]);

  if (!hydrated || !userId) return <ShellSkeleton />;

  return (
    <div className="min-h-dvh bg-white">
      <AppHeader />
      <MobileNavigation />
      <div className="flex gap-6 px-3 pt-4 sm:px-5 lg:pt-5 lg:pr-4">
        <aside className={cn("hidden shrink-0 transition-[width] duration-200 ease-out motion-reduce:transition-none lg:block", collapsed ? "w-[68px]" : "w-[212px]")}>
          <div className="sticky top-[100px]">
            <FloatingSidebar />
          </div>
        </aside>
        <main id="main-content" className="min-w-0 flex-1 pb-16" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}

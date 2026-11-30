"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/menus";
import { useExploreConfig } from "@/features/explore/hooks";
import { useOrganisation } from "@/hooks/use-data";
import { DEFAULT_DARK_BACKGROUND, darkBackgroundProblem, darkSurfaceTokens, isHex } from "@/lib/organisation-config/colour";
import { setSessionActor } from "@/lib/repositories";
import { useSessionStore } from "@/stores/session-store";
import { useThemeStore } from "@/stores/theme-store";

function SessionBridge() {
  const userId = useSessionStore((s) => s.userId);
  useEffect(() => {
    setSessionActor(userId ?? "");
  }, [userId]);
  return null;
}

function ThemeBridge() {
  const theme = useThemeStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  return null;
}

/** Applies the organisation's accent colour preference (Settings > Branding). */
function BrandBridge() {
  const userId = useSessionStore((s) => s.userId);
  const org = useOrganisation();
  const accent = userId ? org.data?.brandAccent : undefined;
  useEffect(() => {
    const root = document.documentElement;
    if (accent && /^#[0-9a-f]{6}$/i.test(accent)) root.style.setProperty("--color-teal", accent);
    else root.style.removeProperty("--color-teal");
  }, [accent]);
  return null;
}

/** Applies the client's own dark-mode background (Settings > Branding), in dark mode only. */
function DarkBackgroundBridge() {
  const theme = useThemeStore((s) => s.theme);
  const colour = useExploreConfig().data?.darkBackground;
  useEffect(() => {
    const root = document.documentElement;
    const tokens = darkSurfaceTokens(DEFAULT_DARK_BACKGROUND);
    const apply = theme === "dark" && isHex(colour) && !darkBackgroundProblem(colour);
    for (const [name, value] of Object.entries(apply ? darkSurfaceTokens(colour) : tokens)) {
      if (apply) root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
  }, [theme, colour]);
  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
          mutations: { retry: 0 },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={250}>
          <SessionBridge />
          <ThemeBridge />
          <BrandBridge />
          <DarkBackgroundBridge />
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              classNames: {
                toast: "!rounded-none !border !border-line !bg-white !text-graphite !shadow-pop !font-sans",
                description: "!text-slate",
                success: "[&_[data-icon]]:!text-teal",
                error: "[&_[data-icon]]:!text-danger-fg",
              },
            }}
          />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}

"use client";

import { Moon, Sun } from "lucide-react";
import { Tooltip } from "@/components/ui/menus";
import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme-store";

/** Light / dark mode switch shared by the Workspace and Explore headers. */
export function ThemeToggle({ className, iconClassName = "size-[22px]" }: { className?: string; iconClassName?: string }) {
  const theme = useThemeStore((s) => s.theme);
  const toggle = useThemeStore((s) => s.toggle);
  const dark = theme === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Tooltip content={label}>
      <button
        type="button"
        className={cn("relative inline-flex size-10 items-center justify-center text-navy transition-colors hover:bg-offwhite", className)}
        onClick={toggle}
        aria-label={label}
        aria-pressed={dark}
      >
        {dark ? <Sun className={iconClassName} strokeWidth={1.6} /> : <Moon className={iconClassName} strokeWidth={1.6} />}
      </button>
    </Tooltip>
  );
}

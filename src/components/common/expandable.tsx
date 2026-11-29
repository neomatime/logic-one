"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/menus";
import { cn } from "@/lib/utils";

/**
 * Expanded (full-screen) view for documents, editors, videos and images.
 *
 * - `screen` (default): the browser Fullscreen API on the wrapped element, so it works inside
 *   dialogs too. Where element full screen is unavailable (e.g. iPhone Safari) it falls back to
 *   covering the browser window.
 * - `window`: always covers the browser window. Use it for editors, whose dialogs, menus and
 *   tooltips render in portals that true full screen would hide.
 * Esc (or the button) returns to the normal view.
 */
export function useExpandable<T extends HTMLElement = HTMLDivElement>({ mode = "screen" }: { mode?: "screen" | "window" } = {}) {
  // A callback ref (element in state) keeps everything this hook returns safe to read during render.
  const [el, attach] = useState<T | null>(null);
  const [nativeExpanded, setNativeExpanded] = useState(false);
  const [fallbackExpanded, setFallbackExpanded] = useState(false);

  useEffect(() => {
    const sync = () => setNativeExpanded(!!el && document.fullscreenElement === el);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [el]);

  // Esc closes the window-filling fallback (native full screen handles Esc itself).
  useEffect(() => {
    if (!fallbackExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // Let a dialog, menu or dropdown opened on top of the expanded view close first.
      const layers = document.querySelectorAll('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
      if ([...layers].some((layer) => !layer.contains(el))) return;
      setFallbackExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [el, fallbackExpanded]);

  const toggle = useCallback(async () => {
    if (!el) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (fallbackExpanded) {
      setFallbackExpanded(false);
      return;
    }
    if (mode === "screen" && el.requestFullscreen && document.fullscreenEnabled) {
      // Some embedded browsers (e.g. apps hosting LOGIC ONE in a frame) never settle the request,
      // so fall back if full screen has not started within a second.
      const started = await Promise.race([
        el.requestFullscreen().then(() => true, () => false),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1000)),
      ]);
      if (started || document.fullscreenElement === el) return;
    }
    setFallbackExpanded(true);
  }, [el, fallbackExpanded, mode]);

  const expanded = nativeExpanded || fallbackExpanded;
  /** Classes for the wrapped element: fills the screen with the page background while expanded. */
  const expandedClassName = cn(expanded && "bg-white", fallbackExpanded && "fixed top-0 left-0 z-[45] h-dvh w-screen overflow-auto");
  /**
   * `attach`: pass as the `ref` of the element to expand.
   * `filling`: true when the window-filling fallback is active. Inside a dialog, grow the dialog
   * to the full window as well, because a dialog's transform confines fixed positioning to it.
   */
  return { attach, expanded, filling: fallbackExpanded, toggle, expandedClassName };
}

export function ExpandButton({ expanded, onToggle, label = "view", className, variant = "secondary", iconOnly }: { expanded: boolean; onToggle: () => void; label?: string; className?: string; variant?: "secondary" | "ghost"; iconOnly?: boolean }) {
  const text = expanded ? "Exit full view" : "Expand";
  const aria = expanded ? `Exit full ${label}` : `Expand ${label}`;
  const icon = expanded ? <Minimize2 /> : <Maximize2 />;
  return (
    <Tooltip content={expanded ? "Exit full view (Esc)" : "Expand to full screen"}>
      <Button type="button" size={iconOnly ? "icon-sm" : "sm"} variant={variant} aria-label={aria} aria-pressed={expanded} className={className} onClick={onToggle}>
        {icon}
        {iconOnly ? null : text}
      </Button>
    </Tooltip>
  );
}

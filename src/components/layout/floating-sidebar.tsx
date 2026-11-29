"use client";

import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/display";
import { Tooltip } from "@/components/ui/menus";
import { usePermissions } from "@/hooks/use-data";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { canAccessSettings, isActivePath, PRIMARY_NAV, SECONDARY_NAV, type NavItem } from "./navigation";

function NavLink({ item, layoutId, onNavigate, collapsed }: { item: NavItem; layoutId: string; onNavigate?: () => void; collapsed?: boolean }) {
  const pathname = usePathname();
  const active = isActivePath(pathname, item.href);
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? (item.future ? `${item.label} (future)` : item.label) : undefined}
      className={cn(
        "group relative flex h-12 items-center gap-3.5 text-[15px] transition-colors duration-150",
        collapsed ? "justify-center px-0" : "px-4",
        active ? "font-medium text-teal-strong" : "text-navy hover:bg-offwhite",
      )}
    >
      {active ? <motion.span layoutId={layoutId} className="absolute inset-0 border-l-[3px] border-teal bg-mist" transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} /> : null}
      <Icon className={cn("relative size-[21px] shrink-0", active ? "text-teal-strong" : "text-ink")} strokeWidth={1.5} aria-hidden />
      {collapsed ? null : (
        <>
          <span className="relative flex-1">{item.label}</span>
          {item.future ? (
            <Badge tone="teal" className="relative h-5 px-1.5 text-[11px] font-normal">
              Future
            </Badge>
          ) : null}
        </>
      )}
    </Link>
  );
  return <li>{collapsed ? <Tooltip content={item.future ? `${item.label} · Future` : item.label} side="right">{link}</Tooltip> : link}</li>;
}

export function SidebarNav({ onNavigate, layoutId = "sidebar-active", collapsed }: { onNavigate?: () => void; layoutId?: string; collapsed?: boolean }) {
  const { can, loading } = usePermissions();
  const secondaryNav = loading || !canAccessSettings(can) ? [] : SECONDARY_NAV;

  return (
    <nav aria-label="Primary" className="flex flex-col">
      <ul className="flex flex-col gap-1">
        {PRIMARY_NAV.map((item) => (
          <NavLink key={item.href} item={item} layoutId={layoutId} onNavigate={onNavigate} collapsed={collapsed} />
        ))}
      </ul>
      {secondaryNav.length ? (
        <>
          <div className={cn("my-4 h-px bg-line", collapsed ? "mx-2" : "mx-4")} />
          <ul>
            {secondaryNav.map((item) => (
              <NavLink key={item.href} item={item} layoutId={layoutId} onNavigate={onNavigate} collapsed={collapsed} />
            ))}
          </ul>
        </>
      ) : null}
    </nav>
  );
}

/** The floating navigation panel. Collapses to an icon rail; the choice is remembered on this device. */
export function FloatingSidebar() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  return (
    <div className="border border-line/70 bg-white px-2 py-3 shadow-float">
      <SidebarNav collapsed={collapsed} />
      <div className={cn("mt-3 flex border-t border-line pt-2", collapsed ? "justify-center" : "justify-end")}>
        <Tooltip content={collapsed ? "Expand navigation" : "Collapse navigation"} side="right">
          <button type="button" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} className="inline-flex size-9 items-center justify-center text-slate transition-colors hover:bg-offwhite hover:text-navy">
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { cn } from "@/lib/utils";

export interface TabItem {
  label: string;
  href?: string;
  value?: string;
  count?: number;
}

/**
 * Underlined tab bar with a shared-layout teal indicator.
 * Route tabs pass `href`; in-page tabs pass `value` with `active`/`onChange`.
 */
export function AnimatedTabs({
  items,
  active,
  onChange,
  className,
  label,
  exact = true,
}: {
  items: TabItem[];
  active?: string;
  onChange?: (value: string) => void;
  className?: string;
  label: string;
  exact?: boolean;
}) {
  const pathname = usePathname();
  const layoutId = useId();
  const isActive = (item: TabItem) => {
    if (item.value !== undefined) return item.value === active;
    if (!item.href) return false;
    return exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <nav aria-label={label} className={cn("-mb-px overflow-x-auto", className)}>
      <ul className="flex min-w-max items-end gap-1" role={onChange ? "tablist" : undefined}>
        {items.map((item) => {
          const selected = isActive(item);
          const inner = (
            <>
              {item.label}
              {item.count !== undefined ? <span className="ml-1.5 text-xs text-slate tabular">{item.count}</span> : null}
              {selected ? (
                <motion.span layoutId={layoutId} className="absolute inset-x-2 -bottom-px h-[3px] bg-teal" transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} />
              ) : null}
            </>
          );
          const cls = cn(
            "relative flex h-12 items-center px-4 text-[15px] whitespace-nowrap transition-colors duration-150",
            selected ? "font-medium text-navy" : "text-slate hover:text-navy",
          );
          return (
            <li key={item.href ?? item.value} role={onChange ? "presentation" : undefined}>
              {item.href ? (
                <Link href={item.href} className={cls} aria-current={selected ? "page" : undefined}>
                  {inner}
                </Link>
              ) : (
                <button type="button" role="tab" aria-selected={selected} className={cls} onClick={() => item.value && onChange?.(item.value)}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

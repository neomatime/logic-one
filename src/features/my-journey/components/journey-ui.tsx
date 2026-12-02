"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowRight, BadgeCheck, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useId } from "react";
import { HeroBackground } from "@/components/layout/hero-background";
import { Badge } from "@/components/ui/display";
import { cn } from "@/lib/utils";
import type { Origin } from "../services/journey-model";

/* Tabs ------------------------------------------------------------------------------------ */

export interface JourneyTab {
  value: string;
  label: string;
  icon: LucideIcon;
}

/** Icon tabs with a soft teal active state and a sliding underline. */
export function JourneyTabs({ tabs, active, onChange }: { tabs: JourneyTab[]; active: string; onChange: (v: string) => void }) {
  const layoutId = useId();
  const reduce = useReducedMotion();
  return (
    <div role="tablist" aria-label="My Journey sections" className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map(({ value, label, icon: Icon }) => {
        const selected = value === active;
        return (
          <button
            key={value}
            type="button"
            role="tab"
            id={`journey-tab-${value}`}
            aria-selected={selected}
            aria-controls="journey-panel"
            onClick={() => onChange(value)}
            onKeyDown={(e) => {
              const i = tabs.findIndex((t) => t.value === value);
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const next = tabs[(i + d + tabs.length) % tabs.length]!;
              onChange(next.value);
              document.getElementById(`journey-tab-${next.value}`)?.focus();
            }}
            tabIndex={selected ? 0 : -1}
            className={cn(
              "relative flex shrink-0 items-center gap-2.5 px-4 py-3 text-[15px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal md:px-6",
              selected ? "bg-mist-soft font-medium text-teal-strong" : "text-graphite hover:bg-offwhite hover:text-navy",
            )}
          >
            <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden />
            {label}
            {selected ? <motion.span layoutId={layoutId} transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }} className="absolute inset-x-0 -bottom-px h-0.5 bg-teal" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/* Cards ------------------------------------------------------------------------------------ */

export function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center bg-mist text-teal-strong", className)}>
      <Icon className="size-5" strokeWidth={1.6} />
    </span>
  );
}

export function ViewAll({ href, onClick, children = "View all" }: { href?: string; onClick?: () => void; children?: React.ReactNode }) {
  const cls = "group inline-flex shrink-0 items-center gap-1 text-sm font-medium text-teal-strong hover:text-navy";
  const inner = <>{children} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></>;
  return href ? <Link href={href} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
}

export function JourneyCard({ title, icon, action, children, className, id }: { title: string; icon?: LucideIcon; action?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} id={id} className={cn("flex flex-col border border-line bg-white p-5", className)}>
      <div className="mb-4 flex items-center gap-3">
        {icon ? <IconTile icon={icon} className="size-9" /> : null}
        <h2 id={headingId} className="flex-1 text-lg leading-tight font-medium text-navy">{title}</h2>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

/** Intro panel for each tab, over the organisation's hero artwork. */
export function IntroCard({ icon, title, children, action }: { icon: LucideIcon; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="relative isolate overflow-hidden border border-line bg-white">
      {/* Artwork on the right only, fading into the card so text never sits on it. */}
      <div aria-hidden className="absolute inset-y-0 right-0 -z-10 hidden w-[42%] sm:block">
        <HeroBackground sizes="30vw" priority={false} className="opacity-90" defaultPosition="object-[78%_40%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/40 to-transparent" />
      </div>
      <div className="flex gap-4 p-6 md:p-7">
        <IconTile icon={icon} className="size-14 [&>svg]:size-7" />
        <div className="max-w-xl sm:max-w-[56%]">
          <h2 id={headingId} className="text-xl font-medium text-navy">{title}</h2>
          <div className="mt-1.5 text-[15px] leading-relaxed text-graphite">{children}</div>
          {action ? <div className="mt-4">{action}</div> : null}
        </div>
      </div>
    </section>
  );
}

/* Figures ---------------------------------------------------------------------------------- */

export function StatTiles({ items }: { items: { icon: LucideIcon; value: number | string; label: string }[] }) {
  return (
    <dl className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
      {items.map(({ icon: Icon, value, label }) => (
        <div key={label} className="flex flex-col items-center gap-1.5 px-2 py-2 text-center">
          <dt className="order-last text-xs text-slate">{label}</dt>
          <dd className="flex flex-col items-center gap-1.5 text-2xl font-medium text-navy tabular-nums">
            <IconTile icon={Icon} className="size-9" />
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Circular progress. The number is real text so screen readers and zoom read it. */
export function RingProgress({ percent, label, size = 120 }: { percent: number; label: string; size?: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const reduce = useReducedMotion();
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${percent}%`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-line" />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="9"
          className="stroke-teal"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - percent / 100) : c }}
          animate={{ strokeDashoffset: c * (1 - percent / 100) }}
          transition={{ duration: reduce ? 0 : 0.8, ease: "easeOut" }}
        />
      </svg>
      <span aria-hidden className="absolute inset-0 flex items-center justify-center text-[26px] font-medium text-navy tabular-nums">{percent}%</span>
    </div>
  );
}

const DONUT_COLOURS = ["#0b6e66", "#14a397", "#5fd0c4", "#a8e6df", "#cfd6dc"];

/** Category donut with a legend; the legend carries the numbers, so the chart is decorative. */
export function Donut({ segments, total }: { segments: { label: string; count: number; percent: number }[]; total: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative size-36 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={r} fill="none" strokeWidth="14" className="stroke-line" />
          {total
            ? segments.map((s, i) => {
                const len = (s.count / total) * c;
                const el = <circle key={s.label} cx="50" cy="50" r={r} fill="none" strokeWidth="14" stroke={DONUT_COLOURS[i]} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />;
                offset += len;
                return el;
              })
            : null}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-medium text-navy tabular-nums">{total}</span>
          <span className="text-xs text-slate">Total</span>
        </span>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {segments.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2.5">
            <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: DONUT_COLOURS[i] }} />
            <span className="flex-1 text-graphite">{s.label}</span>
            <span className="text-navy tabular-nums">{s.count} <span className="text-slate">({s.percent}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Distinguishes organisation-verified records from ones the employee recorded. */
export function OriginBadge({ origin, source }: { origin: Origin; source?: string }) {
  return origin === "verified" ? (
    <Badge tone="teal" title={source ? `Verified by ${source}` : "Verified by the organisation"}><BadgeCheck className="size-3" aria-hidden /> Verified</Badge>
  ) : (
    <Badge title="Recorded by you"><UserRound className="size-3" aria-hidden /> Self-recorded</Badge>
  );
}

export function Muted({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-slate">{children}</p>;
}

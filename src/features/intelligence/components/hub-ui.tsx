"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Briefcase, Cog, Layers, Minus, ShoppingCart, Truck, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { HeroBackground } from "@/components/layout/hero-background";
import { Badge } from "@/components/ui/display";
import { formatChange, formatValue, METRICS, monthLabel, type MetricSnapshot } from "@/lib/intelligence/metrics";
import { cn } from "@/lib/utils";
import type { ChartKind, IntelDomain, MetricKey, Sensitivity } from "@/types/intelligence";

export const DOMAIN_ICON: Record<IntelDomain | "executive", LucideIcon> = { finance: Wallet, people: Users, procurement: ShoppingCart, commercial: Briefcase, operations: Cog, logistics: Truck, executive: Layers };

/* Page head ----------------------------------------------------------------------------- */

/** Full-width page header over the organisation's hero artwork (same artwork as the rest of LOGIC ONE). */
export function HubHero({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden border border-line bg-offwhite">
      <div aria-hidden className="absolute inset-y-0 right-0 -z-10 w-full md:w-[62%]">
        <HeroBackground sizes="62vw" className="opacity-95" defaultPosition="object-[85%_45%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/70 to-transparent md:from-white md:via-white/30" />
      </div>
      <div aria-hidden className="absolute inset-y-0 left-0 -z-10 w-[40%] bg-white" />
      <div className="px-6 py-8 md:px-10 md:py-10">
        <span aria-hidden className="mb-5 block h-[5px] w-16 bg-teal" />
        <h1 className="text-3xl font-light tracking-[-0.02em] text-navy md:text-[42px] md:leading-[1.1]">{title}</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-slate md:text-[17px]">{description}</p>
        {children}
      </div>
    </section>
  );
}

/* Cards ------------------------------------------------------------------------------------ */

export function IconTile({ icon: Icon, tone = "teal", className }: { icon: LucideIcon; tone?: "teal" | "amber" | "red"; className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center", tone === "amber" ? "bg-amber-bg text-amber-fg" : tone === "red" ? "bg-danger-bg text-danger-fg" : "bg-mist text-teal-strong", className)}>
      <Icon className="size-5" strokeWidth={1.6} />
    </span>
  );
}

export function HubCard({ title, description, action, icon, children, className }: { title?: string; description?: string; action?: React.ReactNode; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={title ? id : undefined} className={cn("flex flex-col border border-line bg-white p-5", className)}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-start gap-3">
          {icon ? <IconTile icon={icon} className="size-9 [&>svg]:size-[18px]" /> : null}
          <div className="min-w-0 flex-1">
            <h2 id={id} className="text-lg leading-tight font-medium text-navy">{title}</h2>
            {description ? <p className="text-[13px] text-slate">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className="flex-1">{children}</div>
    </section>
  );
}

export function MoreLink({ href, onClick, children }: { href?: string; onClick?: () => void; children: React.ReactNode }) {
  const cls = "group inline-flex shrink-0 items-center gap-1 text-sm font-medium text-teal-strong hover:text-navy";
  const inner = <>{children} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></>;
  return href ? <Link href={href} className={cls}>{inner}</Link> : <button type="button" className={cls} onClick={onClick}>{inner}</button>;
}

export function SectionHead({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-xl font-medium text-navy">{title}</h2>
        {description ? <p className="text-sm text-slate">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ icon, value, label, tone, children }: { icon: LucideIcon; value: React.ReactNode; label: string; tone?: "teal" | "amber" | "red"; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 border border-line bg-white p-5">
      <IconTile icon={icon} tone={tone} className="size-14 [&>svg]:size-7" />
      <div className="min-w-0">
        <p className="text-[28px] leading-none font-medium text-navy tabular-nums">{value}</p>
        <p className="mt-1 text-sm text-slate">{label}</p>
        {children}
      </div>
    </div>
  );
}

/** Change badge: green when good news for this metric, amber when not. */
export function ChangeBadge({ snap }: { snap: MetricSnapshot }) {
  const Icon = snap.change === null || snap.change === 0 ? Minus : snap.change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <Badge tone={snap.good === null ? "neutral" : snap.good ? "teal" : "amber"} title={`Compared with ${monthLabel(snap.previousMonth, "long")}`}>
      <Icon className="size-3.5" aria-hidden />
      {formatChange(snap.key, snap.change)}
    </Badge>
  );
}

export function MetricCard({ snap, icon }: { snap: MetricSnapshot; icon: LucideIcon }) {
  const def = METRICS[snap.key];
  return (
    <div className="flex items-start gap-4 border border-line bg-white p-5">
      <IconTile icon={icon} className="size-12 [&>svg]:size-6" />
      <div className="min-w-0">
        <p className="text-sm text-navy">{def.label}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2">
          <span className="text-[28px] leading-none font-medium text-navy tabular-nums">{formatValue(snap.key, snap.current)}</span>
          <ChangeBadge snap={snap} />
        </p>
        <p className="mt-1.5 text-xs text-slate">vs. {formatValue(snap.key, snap.previous)} in {monthLabel(snap.previousMonth)} · {monthLabel(snap.month, "long")}</p>
      </div>
    </div>
  );
}

export function SensitivityBadge({ sensitivity }: { sensitivity: Sensitivity }) {
  if (sensitivity === "general") return null;
  return <Badge tone="info" title="Only people with access to this data can see it">{sensitivity === "finance" ? "Financial" : "Workforce"}</Badge>;
}

export function SimulatedBadge({ label = "Simulated data" }: { label?: string }) {
  return <Badge title="Figures stand in for a system that isn't connected yet">{label}</Badge>;
}

/* Charts ------------------------------------------------------------------------------------ */

const COLOURS = ["#00756f", "#8fa3b5", "#14a397", "#e0a526"];

const axisValue = (key: MetricKey) => (v: number) => {
  const unit = METRICS[key].unit;
  if (unit === "zar") return `R${Math.round(v / 1_000_000)}m`.replace("R0m", `R${Math.round(v / 1000)}k`);
  if (unit === "pct") return `${v}%`;
  return String(v);
};

/** Accessible trend chart: the figures are also listed in a hidden table for screen readers. */
export function TrendChart({ rows, metrics, kind = "line", height = 240 }: { rows: { month: string; [k: string]: number | string }[]; metrics: MetricKey[]; kind?: ChartKind; height?: number }) {
  const data: Record<string, string | number>[] = rows.map((r) => ({ ...r, label: monthLabel(String(r.month)) }));
  const tooltip = <Tooltip formatter={(v, name) => [formatValue(name as MetricKey, Number(v)), METRICS[name as MetricKey]?.label ?? String(name)]} labelFormatter={(l) => String(l)} contentStyle={{ borderRadius: 0, border: "1px solid var(--color-line)", background: "var(--color-white)", color: "var(--color-navy)", fontSize: 12 }} />;
  const common = (
    <>
      <CartesianGrid stroke="var(--color-line-soft)" vertical={false} />
      <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--color-slate)" }} axisLine={false} tickLine={false} />
      <YAxis tickFormatter={axisValue(metrics[0]!)} tick={{ fontSize: 12, fill: "var(--color-slate)" }} axisLine={false} tickLine={false} width={56} />
      {tooltip}
      {metrics.length > 1 ? <Legend formatter={(v) => <span className="text-xs text-graphite">{METRICS[v as MetricKey]?.label ?? v}</span>} iconType="circle" iconSize={8} /> : null}
    </>
  );
  return (
    <figure>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          {kind === "bar" ? (
            <BarChart data={data} accessibilityLayer={false}>{common}{metrics.map((m, i) => <Bar key={m} dataKey={m} fill={COLOURS[i]} radius={0} isAnimationActive={false} />)}</BarChart>
          ) : kind === "area" ? (
            <AreaChart data={data} accessibilityLayer={false}>{common}{metrics.map((m, i) => <Area key={m} dataKey={m} stroke={COLOURS[i]} fill={COLOURS[i]} fillOpacity={0.12} strokeWidth={2} type="monotone" isAnimationActive={false} />)}</AreaChart>
          ) : (
            <LineChart data={data} accessibilityLayer={false}>{common}{metrics.map((m, i) => <Line key={m} dataKey={m} stroke={COLOURS[i]} strokeWidth={2.5} dot={{ r: 3.5, fill: COLOURS[i] }} type="monotone" isAnimationActive={false} />)}</LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{metrics.map((m) => METRICS[m].label).join(" and ")} by month</caption>
        <thead><tr><th>Month</th>{metrics.map((m) => <th key={m}>{METRICS[m].label}</th>)}</tr></thead>
        <tbody>{data.map((r) => <tr key={String(r.month)}><td>{monthLabel(String(r.month), "long")}</td>{metrics.map((m) => <td key={m}>{formatValue(m, Number(r[m]))}</td>)}</tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Small decorative trend line for catalogue cards. */
export function Sparkline({ values, kind = "line" }: { values: number[]; kind?: "line" | "bar" }) {
  const clean = values.filter((v) => !Number.isNaN(v));
  if (clean.length < 2) return null;
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;
  const pts = clean.map((v, i) => [(i / (clean.length - 1)) * 100, 36 - ((v - min) / span) * 30] as const);
  return (
    <svg viewBox="0 0 100 40" className="h-10 w-28 shrink-0" aria-hidden preserveAspectRatio="none">
      {kind === "bar" ? (
        pts.map(([x, y], i) => <rect key={i} x={x - 3} y={y} width={6} height={40 - y} className="fill-teal/70" />)
      ) : (
        <>
          <polygon points={`0,40 ${pts.map(([x, y]) => `${x},${y}`).join(" ")} 100,40`} className="fill-teal/10" />
          <polyline points={pts.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" className="stroke-teal" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </>
      )}
    </svg>
  );
}

/* Tables ------------------------------------------------------------------------------------- */

export function Pagination({ page, pages, onPage, total, shown, noun }: { page: number; pages: number; onPage: (p: number) => void; total: number; shown: [number, number]; noun: string }) {
  if (!total) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate">
      <span>Showing {shown[0]}–{shown[1]} of {total} {noun}</span>
      {pages > 1 ? (
        <nav aria-label="Pages" className="flex gap-1">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <button key={p} type="button" aria-current={p === page ? "page" : undefined} onClick={() => onPage(p)} className={cn("size-8 border text-sm", p === page ? "border-teal bg-teal text-white" : "border-line text-graphite hover:border-teal")}>{p}</button>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

export function usePaged<T>(list: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(page, pages);
  return { rows: list.slice((p - 1) * size, p * size), pages, page: p, shown: [list.length ? (p - 1) * size + 1 : 0, Math.min(p * size, list.length)] as [number, number] };
}

export function relativeTime(iso: string, now = new Date()) {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

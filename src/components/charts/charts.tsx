"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";

/* Progress ring ---------------------------------------------------------- */

export function ProgressRing({
  value,
  size = 140,
  stroke = 12,
  label,
  sublabel,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: React.ReactNode;
  sublabel?: React.ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }} role="img" aria-label={`${Math.round(clamped)}%${typeof sublabel === "string" ? ` ${sublabel}` : ""}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-line-soft)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-teal)"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          initial={reduce ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped / 100) }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[28px] leading-none font-normal tracking-tight text-navy tabular">{label ?? `${Math.round(clamped)}%`}</span>
        {sublabel ? <span className="mt-1.5 max-w-[70%] text-xs leading-tight text-slate">{sublabel}</span> : null}
      </div>
    </div>
  );
}

/* Segment donut ---------------------------------------------------------- */

const SEGMENT_COLOURS = ["#00756f", "#00a7a0", "#2fc3d5", "#8fdcd6", "#c9ecea", "var(--color-line)"];

export function SegmentDonut({
  segments,
  centre,
  caption,
  size = 170,
}: {
  segments: { label: string; value: number }[];
  centre: string;
  caption: string;
  size?: number;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offsets = segments.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1]! + (segments[i - 1]!.value / total) * circumference], []);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${centre} ${caption}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-line-soft)" strokeWidth={stroke} />
        {segments.map((s, i) => {
          const length = (s.value / total) * circumference;
          const el = (
            <circle
              key={s.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={SEGMENT_COLOURS[i % SEGMENT_COLOURS.length]}
              strokeWidth={stroke}
              strokeDasharray={`${Math.max(0, length - 2)} ${circumference}`}
              strokeDashoffset={-(offsets[i] ?? 0)}
            />
          );
          return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[30px] leading-none text-navy tabular">{centre}</span>
        <span className="mt-1 text-sm text-slate">{caption}</span>
      </div>
    </div>
  );
}

export function SegmentLegend({ items, format = (v) => `${Math.round(v)}%` }: { items: { label: string; value: number }[]; format?: (v: number) => string }) {
  return (
    <ul className="flex flex-1 flex-col gap-3">
      {items.map((item, i) => (
        <li key={item.label} className="flex items-center gap-3 text-sm">
          <span className="size-3 shrink-0" style={{ background: SEGMENT_COLOURS[i % SEGMENT_COLOURS.length] }} aria-hidden />
          <span className="flex-1 text-graphite">{item.label}</span>
          <span className="font-medium text-navy tabular">{format(item.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/* Sparkline -------------------------------------------------------------- */

export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const id = useId();
  if (values.length < 2) return null;
  const w = 64;
  const h = 28;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - min) / span) * (h - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-teal)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--color-teal)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke="var(--color-teal)" strokeWidth="1.75" />
    </svg>
  );
}

/* Metric card ------------------------------------------------------------ */

export function MetricCard({
  icon: Icon,
  value,
  label,
  sublabel,
  delta,
  deltaLabel = "from last period",
  trend,
  footer,
  invertDelta,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  value: string;
  label: string;
  sublabel?: string;
  delta?: number;
  deltaLabel?: string;
  trend?: number[];
  footer?: React.ReactNode;
  invertDelta?: boolean;
}) {
  const positive = delta !== undefined && (invertDelta ? delta <= 0 : delta >= 0);
  return (
    <div className="flex min-h-[112px] gap-3.5 border border-line bg-white px-4 py-4 transition-colors duration-200 hover:border-[#d5dbe0]">
      <Icon className="mt-1 size-8 shrink-0 text-teal" strokeWidth={1.4} />
      <div className="min-w-0 flex-1">
        <p className="text-[26px] leading-none font-normal tracking-tight text-navy tabular">{value}</p>
        <p className="mt-1.5 text-[13px] leading-snug text-graphite">{label}</p>
        {sublabel ? <p className="text-xs text-slate">{sublabel}</p> : null}
        <div className="mt-2 flex items-end justify-between gap-2">
          {delta !== undefined ? (
            <p className="flex items-center gap-1 text-xs text-slate">
              {delta >= 0 ? <ArrowUp className={cn("size-3.5", positive ? "text-teal" : "text-danger-fg")} /> : <ArrowDown className={cn("size-3.5", positive ? "text-teal" : "text-danger-fg")} />}
              <span className="tabular">
                {delta >= 0 ? "+" : ""}
                {Math.round(delta)}%
              </span>{" "}
              {deltaLabel}
            </p>
          ) : (
            footer ?? <span />
          )}
          {trend ? <Sparkline values={trend} className="shrink-0" /> : null}
        </div>
      </div>
    </div>
  );
}

/* Trend chart ------------------------------------------------------------ */

export function TrendChart({ data, domain = [80, 100], label }: { data: { label: string; value: number }[]; domain?: [number, number]; label: string }) {
  const id = useId().replace(/:/g, "");
  const last = data[data.length - 1];
  return (
    <div className="h-[210px] w-full" role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value.toFixed(0)}%`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 28, right: 18, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#00a7a0" stopOpacity={0.28} />
              <stop offset="1" stopColor="#00a7a0" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-line-soft)" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--color-line)" }} tick={{ fontSize: 12, fill: "var(--color-graphite)" }} />
          <YAxis domain={domain} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--color-slate)" }} tickFormatter={(v: number) => `${v}%`} width={48} />
          <Tooltip
            cursor={{ stroke: "#d9f4f2" }}
            contentStyle={{ borderRadius: 0, border: "1px solid var(--color-line)", fontSize: 12, background: "var(--color-white)", color: "var(--color-graphite)" }}
            formatter={(v) => [`${Number(v).toFixed(1)}%`, label]}
          />
          <Area type="linear" dataKey="value" stroke="#00756f" strokeWidth={2} fill={`url(#${id})`} dot={{ r: 4, fill: "var(--color-white)", stroke: "#00756f", strokeWidth: 2 }} isAnimationActive={false} />
          {last ? (
            <ReferenceDot x={last.label} y={last.value} r={0} label={{ value: `${Math.round(last.value)}%`, position: "top", fill: "#00756f", fontSize: 13, fontWeight: 500, offset: 12 }} />
          ) : null}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ReportChart({ data }: { data: { label: string; performance: number; compliance: number }[] }) {
  return (
    <div className="h-[230px] w-full" role="img" aria-label={`Monthly average performance and compliance adherence. ${data.map((d) => `${d.label}: ${Math.round(d.performance)}% / ${Math.round(d.compliance)}%`).join("; ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line-soft)" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--color-line)" }} tick={{ fontSize: 11, fill: "var(--color-graphite)" }} />
          <YAxis domain={[70, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-slate)" }} tickFormatter={(v: number) => `${v}%`} width={46} />
          <Tooltip contentStyle={{ borderRadius: 0, border: "1px solid var(--color-line)", fontSize: 12, background: "var(--color-white)", color: "var(--color-graphite)" }} formatter={(v) => `${Number(v).toFixed(1)}%`} />
          <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="performance" name="Average Performance" fill="#8fdcd6" isAnimationActive={false} />
          <Line dataKey="compliance" name="Compliance Adherence" stroke="#00756f" strokeWidth={2} dot={{ r: 3.5, fill: "#00756f" }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/* Horizontal bar list ---------------------------------------------------- */

export function BarList({ items, icon }: { items: { label: string; value: number; icon?: React.ReactNode }[]; icon?: React.ReactNode }) {
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((item) => (
        <li key={item.label} className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_3rem] items-center gap-4 text-sm">
          <span className="flex min-w-0 items-center gap-3 text-graphite">
            {item.icon ?? icon}
            <span className="truncate">{item.label}</span>
          </span>
          <span className="h-2 bg-line-soft" aria-hidden>
            <span className="block h-full bg-teal transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, item.value))}%` }} />
          </span>
          <span className="text-right font-medium text-navy tabular">{Math.round(item.value)}%</span>
        </li>
      ))}
    </ul>
  );
}

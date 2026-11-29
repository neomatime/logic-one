import * as React from "react";
import { cn } from "@/lib/utils";

export type Tone = "teal" | "amber" | "danger" | "info" | "neutral" | "success";

const toneClass: Record<Tone, string> = {
  teal: "bg-mist text-teal-strong",
  success: "bg-mist text-teal-strong",
  amber: "bg-amber-bg text-amber-fg",
  danger: "bg-danger-bg text-danger-fg",
  info: "bg-info-bg text-info-fg",
  neutral: "bg-neutral-bg text-slate",
};

export function Badge({ tone = "neutral", className, children, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 px-2 text-xs font-medium whitespace-nowrap", toneClass[tone], className)} {...props}>
      {children}
    </span>
  );
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-skeleton bg-line-soft", className)} {...props} />;
}

export function ProgressBar({ value, className, label, tone = "teal" }: { value: number; className?: string; label?: string; tone?: "teal" | "navy" | "amber" }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
      className={cn("h-2 w-full overflow-hidden bg-line-soft", className)}
    >
      <div
        className={cn("h-full transition-[width] duration-500 ease-out", tone === "navy" ? "bg-navy" : tone === "amber" ? "bg-[#e0a526]" : "bg-teal")}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("border border-line bg-white", className)} {...props} />;
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const parts = name.split(" ");
  const text = `${parts[0]?.charAt(0) ?? ""}${parts[parts.length - 1]?.charAt(0) ?? ""}`.toUpperCase();
  return (
    <span aria-hidden className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-mist-soft text-xs font-medium text-ink", className)}>
      {text}
    </span>
  );
}

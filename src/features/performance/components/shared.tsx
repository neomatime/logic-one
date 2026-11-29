"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DevelopmentPlan, DevelopmentStage } from "@/types/domain";

const STAGES: { key: DevelopmentStage; label: string }[] = [
  { key: "define-goals", label: "Define Goals" },
  { key: "approve-plan", label: "Approve Plan" },
  { key: "in-progress", label: "In Progress" },
  { key: "complete-review", label: "Complete & Review" },
];

export const STAGE_ORDER = STAGES.map((s) => s.key);

/** The four-step development plan stepper from the approved design. */
export function PlanStepper({ plan, labels }: { plan: DevelopmentPlan; labels?: string[] }) {
  const current = STAGE_ORDER.indexOf(plan.stage);
  const done = plan.goals.filter((g) => g.done).length;
  return (
    <ol className="relative grid grid-cols-4" aria-label="Development plan progress">
      <span aria-hidden className="absolute top-[13px] right-[12.5%] left-[12.5%] h-0.5 bg-line" />
      <span aria-hidden className="absolute top-[13px] left-[12.5%] h-0.5 bg-teal transition-[width] duration-500" style={{ width: `${(Math.min(current, 3) / 4) * 100}%` }} />
      {STAGES.map((s, i) => {
        const complete = i < current || (i === 3 && plan.stage === "complete-review" && plan.status === "archived");
        const active = i === current;
        return (
          <li key={s.key} className="relative flex flex-col items-center text-center" aria-current={active ? "step" : undefined}>
            <span className={cn("relative flex size-7 items-center justify-center rounded-full border-2 bg-white", complete ? "border-teal bg-teal text-white" : active ? "border-teal" : "border-line")}>
              {complete ? <Check className="size-4" strokeWidth={3} /> : null}
            </span>
            <span className={cn("mt-2 text-[13px] leading-tight", active ? "font-medium text-navy" : "text-slate")}>
              {labels?.[i] ?? s.label}
              {active && s.key === "in-progress" ? <span className="block">({done} of {plan.goals.length})</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function KeyInsight({ icon: Icon, title, body }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; title: string; body: string }) {
  return (
    <li className="flex gap-4 py-3">
      <span className="flex size-11 shrink-0 items-center justify-center bg-mist">
        <Icon className="size-5 text-teal-strong" strokeWidth={1.6} />
      </span>
      <span>
        <span className="block text-[15px] font-medium text-navy">{title}</span>
        <span className="block text-[13px] text-slate">{body}</span>
      </span>
    </li>
  );
}

export function signed(n: number) {
  const r = Math.round(n);
  return `${r >= 0 ? "+" : ""}${r}%`;
}

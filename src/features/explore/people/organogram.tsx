"use client";

import Link from "next/link";
import { Fragment } from "react";
import { Reveal } from "@/components/explore/explore-ui";
import { cn } from "@/lib/utils";
import { OrgWordmark } from "@/components/explore/explore-layout";
import type { OrganisationConfig, OrgChartUnit, OrgStructure } from "@/types/explore";

/** Slash-separated uppercase caption, e.g. "GROUP DEPARTMENTS / SHARED ACROSS DIVISIONS". */
function Caption({ parts, className }: { parts: string[]; className?: string }) {
  return (
    <p className={cn("text-xs font-medium tracking-[0.16em] text-teal-strong uppercase", className)}>
      {parts.map((p, i) => (
        <Fragment key={p}>
          {i ? <span aria-hidden className="mx-2 text-steel">/</span> : null}
          {p}
        </Fragment>
      ))}
    </p>
  );
}

function Dots({ items, className }: { items: string[]; className?: string }) {
  return (
    <p className={cn("text-sm text-graphite", className)}>
      {items.map((it, i) => (
        <Fragment key={it}>
          {i ? <span aria-hidden className="mx-2 text-steel">•</span> : null}
          {it}
        </Fragment>
      ))}
    </p>
  );
}

function RoleBox({ unit, linkable, className }: { unit: OrgChartUnit; linkable: boolean; className?: string }) {
  const box = cn(
    "flex min-h-14 items-center justify-center border px-4 py-3 text-center text-[15px] font-medium tracking-wide uppercase transition-colors",
    unit.emphasis ? "border-navy bg-navy text-white" : "border-line bg-white text-navy",
    linkable && (unit.emphasis ? "hover:bg-navy/90" : "hover:border-steel"),
    className,
  );
  return linkable && unit.profileId ? (
    <Link href={`/explore/people/${unit.profileId}`} className={box} aria-label={`${unit.title}: view profile`}>{unit.title}</Link>
  ) : (
    <div className={box}>{unit.title}</div>
  );
}

/**
 * Organisational chart. Renders roles and structure from configuration only:
 * it never shows names, contact details or anything from Workspace records.
 * Role boxes link to a profile only when that profile is visible to the viewer.
 */
export function Organogram({ config, structure: s, visibleProfileIds }: { config: OrganisationConfig; structure: OrgStructure; visibleProfileIds: Set<string> }) {
  const can = (u: OrgChartUnit) => Boolean(u.profileId && visibleProfileIds.has(u.profileId));
  const n = s.executives.length;
  return (
    <section aria-labelledby="org-structure-title" className="border-y border-line bg-offwhite">
      <div className="mx-auto max-w-[1400px] px-6 py-14 md:px-10">
        <header className="mb-10 flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-center md:gap-8">
          <OrgWordmark config={config} className="h-7 md:h-8" />
          <span aria-hidden className="hidden h-16 w-px bg-line md:block" />
          <div>
            <h2 id="org-structure-title" className="text-3xl font-semibold tracking-[-0.01em] text-navy uppercase md:text-4xl">{s.title}</h2>
            <Caption className="mt-3" parts={s.principles} />
          </div>
        </header>

        {/* Governance, board, CEO and executive support */}
        <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr_1fr] lg:items-start">
          <Reveal className="order-2 border border-line bg-white p-5 lg:order-1">
            <p className="text-sm font-semibold tracking-wide text-navy uppercase">{s.governance.title}</p>
            <Dots className="mt-3" items={s.governance.items} />
          </Reveal>
          <div className="order-1 flex flex-col items-center lg:order-2">
            <div className="w-full max-w-sm border border-line bg-white px-4 py-2.5 text-center text-[15px] font-semibold tracking-wide text-navy uppercase">{s.board.title}</div>
            <span aria-hidden className="h-3 w-px bg-steel" />
            <p className="text-xs text-slate">{s.board.note}</p>
            <span aria-hidden className="h-3 w-px bg-steel" />
            <div className="flex w-full items-center justify-center gap-3">
              <RoleBox unit={s.chief} linkable={can(s.chief)} className="w-full max-w-md text-base" />
              {s.chief.badge ? <span className="hidden bg-[var(--color-teal)]/12 px-2.5 py-1 text-xs font-semibold tracking-wide text-teal-strong uppercase sm:inline">{s.chief.badge}</span> : null}
            </div>
          </div>
          <Reveal className="order-3 border border-line bg-white p-5">
            <p className="text-sm font-semibold tracking-wide text-navy uppercase">{s.support.title}</p>
            <Dots className="mt-3" items={s.support.items} />
          </Reveal>
        </div>

        {/* Group executives with connector tree (desktop) */}
        <div className="flex justify-center"><span aria-hidden className="hidden h-6 w-px bg-steel lg:block" /></div>
        <ul aria-label="Group executives" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:mt-0 lg:flex lg:gap-0">
          {s.executives.map((ex, i) => (
            <li key={ex.id} className={cn("relative lg:flex-1 lg:px-2 lg:pt-6", ex.emphasis && ex.profileId && "lg:flex-[1.6]")}>
              <span aria-hidden className={cn("absolute top-0 hidden border-t border-steel lg:block", i === 0 ? "left-1/2 right-0" : i === n - 1 ? "left-0 right-1/2" : "inset-x-0")} />
              <span aria-hidden className="absolute top-0 left-1/2 hidden h-6 w-px bg-steel lg:block" />
              <RoleBox unit={ex} linkable={can(ex)} />
            </li>
          ))}
        </ul>

        {/* Group corporate departments */}
        <Caption className="mt-12 mb-4" parts={s.departmentsCaption} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {s.departments.map((d, i) => (
            <li key={d.id} className="h-full">
              <Reveal delay={i * 0.03} className="h-full border border-line bg-white">
                <p className="flex items-center gap-2.5 border-b border-line px-4 py-3 text-sm font-semibold tracking-wide text-navy uppercase">
                  <span aria-hidden className="h-4 w-1 shrink-0 bg-navy" />{d.name}
                </p>
                <div className="px-4 py-3">
                  <p className="border-b border-line pb-2.5 text-sm font-medium text-teal-strong">{d.head}</p>
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-[13px] text-graphite marker:text-navy">{d.functions.map((f) => <li key={f}>{f}</li>)}</ul>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>

        {/* Industry divisions */}
        <Caption className="mt-12 mb-4" parts={s.divisionsCaption} />
        <ul className="grid gap-3 lg:grid-cols-3">
          {s.divisions.map((d) => (
            <li key={d.id} className={cn("border border-l-[6px] border-line bg-white p-5", d.stage === "active" ? "border-l-navy" : "border-l-[var(--color-teal)]/35")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-xl font-semibold text-navy">{d.name}</p>
                <span className={cn("px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase", d.stage === "active" ? "bg-navy text-white" : "bg-[var(--color-teal)]/12 text-teal-strong")}>{d.stageLabel}</span>
              </div>
              <p className="mt-1 text-[13px] text-slate">{d.description}</p>
              <p className="mt-3 bg-[var(--color-teal)]/10 px-3 py-2 text-[15px] font-semibold text-navy">{d.lead}</p>
              <Dots className="mt-3 font-medium text-teal-strong" items={d.offering} />
            </li>
          ))}
        </ul>

        {/* Commercial model */}
        <Caption className="mt-12 mb-4" parts={[s.commercialCaption]} />
        <ul className="grid gap-3 md:grid-cols-3">
          {s.commercialModel.map((m) => (
            <li key={m.id} className="border border-line bg-white p-5">
              <p className="text-base font-semibold tracking-wide text-navy uppercase">{m.title}</p>
              <Dots className="mt-2" items={m.points} />
            </li>
          ))}
        </ul>

        {/* Client operations pods */}
        <div className="mt-6 flex flex-col gap-3 bg-navy px-6 py-5 text-white md:flex-row md:items-center md:gap-6">
          <p className="shrink-0 text-base font-semibold tracking-wide uppercase md:border-r md:border-white/40 md:pr-6">{s.pods.title}</p>
          <Dots className="text-white/90 [&_span]:text-white/60" items={s.pods.points} />
        </div>

        <footer className="mt-6 text-[11px] font-medium tracking-[0.12em] text-slate uppercase">
          <span className="text-navy">Reporting:</span> <Caption className="inline text-[11px] tracking-[0.12em] text-slate" parts={s.reporting} />
        </footer>
      </div>
    </section>
  );
}

"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { Avatar, Reveal } from "@/components/explore/explore-ui";
import { cn } from "@/lib/utils";
import { OrgWordmark } from "@/components/explore/explore-layout";
import type { OrganisationConfig, OrgChartUnit, OrgStructure, PeopleProfile } from "@/types/explore";
import { PersonChip } from "./org-placement";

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

function RoleBox({ unit, holder, large, className }: { unit: OrgChartUnit; holder?: PeopleProfile; large?: boolean; className?: string }) {
  // Same layout whether or not the role is filled: photo slot, then title and name.
  const box = cn(
    "flex min-h-14 items-center gap-3 border px-4 py-3 text-left transition-colors",
    unit.emphasis ? "border-navy bg-navy text-white" : "border-line bg-white text-navy",
    holder && (unit.emphasis ? "hover:bg-navy/90" : "hover:border-steel"),
    className,
  );
  const body = (
    <>
      {holder ? (
        <Avatar name={holder.name} image={holder.photo} className={cn(large ? "size-16 text-base" : "size-12 text-sm", unit.emphasis && "ring-1 ring-white/30")} />
      ) : (
        <span aria-hidden className={cn("flex shrink-0 items-center justify-center border border-dashed", large ? "size-16" : "size-12", unit.emphasis ? "border-white/40 text-white/60" : "border-steel text-steel")}><UserRound className="size-5" strokeWidth={1.5} /></span>
      )}
      <span className="min-w-0">
        <span className={cn("block font-medium tracking-wide uppercase", large ? "text-base" : "text-[14px] leading-tight")}>{unit.title}</span>
        {holder ? <span className={cn("mt-1 block truncate text-[13px] normal-case", unit.emphasis ? "text-white/80" : "text-slate")}>{holder.name}</span> : null}
      </span>
    </>
  );
  return holder ? (
    <Link href={`/explore/people/${holder.id}`} className={box} aria-label={`${unit.title}, ${holder.name}: view profile`}>{body}</Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

function DepartmentTeam({ name, team }: { name: string; team: PeopleProfile[] }) {
  // Always render the row so every card keeps the same four sections.
  if (!team.length) return <div />;
  return (
    <div className="mx-4 border-t border-line pt-3 pb-4">
      <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">Team ({team.length})</p>
      <ul aria-label={`${name} team`} className="space-y-2">
        {team.map((p) => <li key={p.id}><PersonChip person={p} /></li>)}
      </ul>
    </div>
  );
}

/**
 * Organisational chart. Roles and structure come from configuration; names come only
 * from directory profiles the viewer may see (never Workspace records or contact details).
 * `people` must already be filtered to profiles visible to the viewer.
 */
export function Organogram({ config, structure: s, people }: { config: OrganisationConfig; structure: OrgStructure; people: PeopleProfile[] }) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const who = (id?: string | null) => (id ? byId.get(id) : undefined);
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
              <RoleBox unit={s.chief} holder={who(s.chief.profileId)} large className="w-full max-w-xl" />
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
              <RoleBox unit={ex} holder={who(ex.profileId)} className="h-full" />
            </li>
          ))}
        </ul>

        {/* Industry divisions: directly under the executives. A single division spans the full width. */}
        {s.divisions.length ? (
          <>
            <div className="flex justify-center"><span aria-hidden className="hidden h-6 w-px bg-steel lg:block" /></div>
            <Caption className="mt-6 mb-4 lg:mt-2" parts={s.divisionsCaption} />
            <ul aria-label="Industry divisions" className={cn("grid gap-3", s.divisions.length === 2 && "lg:grid-cols-2", s.divisions.length >= 3 && "lg:grid-cols-3")}>
              {s.divisions.map((d) => {
                const wide = s.divisions.length === 1;
                return (
                  <li key={d.id} className={cn("border border-l-[6px] border-line bg-white p-5", d.stage === "active" ? "border-l-navy" : "border-l-[var(--color-teal)]/35", wide && "lg:flex lg:items-center lg:gap-8 lg:px-7 lg:py-6")}>
                    <div className={cn(wide && "lg:w-[30%] lg:shrink-0")}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <p className={cn("font-semibold text-navy", wide ? "text-2xl" : "text-xl")}>{d.name}</p>
                        {!wide ? <span className={cn("px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase", d.stage === "active" ? "bg-navy text-white" : "bg-[var(--color-teal)]/12 text-teal-strong")}>{d.stageLabel}</span> : null}
                      </div>
                      {d.description ? <p className="mt-1 text-[13px] text-slate">{d.description}</p> : null}
                    </div>
                    <div className={cn("mt-3 bg-[var(--color-teal)]/10 px-3 py-2", wide && "lg:mt-0 lg:flex-1 lg:px-5 lg:py-3")}>
                      <p className={cn("font-semibold text-navy", wide ? "text-base lg:text-lg" : "text-[15px]")}>{d.lead}</p>
                      {who(d.leadProfileId) ? <PersonChip className="mt-2" person={who(d.leadProfileId)!} showTitle={false} size="md" /> : null}
                    </div>
                    <div className={cn(wide && "mt-3 flex flex-wrap items-center gap-4 lg:mt-0 lg:shrink-0")}>
                      <Dots className={cn("font-medium text-teal-strong", !wide && "mt-3")} items={d.offering} />
                      {wide ? <span className={cn("px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase", d.stage === "active" ? "bg-navy text-white" : "bg-[var(--color-teal)]/12 text-teal-strong")}>{d.stageLabel}</span> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}

        {/* Group corporate departments */}
        <Caption className="mt-12 mb-4" parts={s.departmentsCaption} />
        {/*
          Cards share row tracks (CSS subgrid): heading, head, functions and team each start
          at the same height in every card, whatever the length of the text in each.
        */}
        <ul className="grid gap-x-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {s.departments.map((d, i) => (
            <Reveal as="li" key={d.id} delay={i * 0.03} className="row-span-4 mb-3 grid grid-rows-subgrid gap-0 border border-line bg-white">
              <p className="flex items-center gap-2.5 border-b border-line px-4 py-3 text-sm font-semibold tracking-wide text-navy uppercase">
                <span aria-hidden className="h-4 w-1 shrink-0 bg-navy" />{d.name}
              </p>
              <div className="mx-4 flex flex-col justify-between gap-2.5 border-b border-line py-3">
                <p className="text-sm font-medium text-teal-strong">{d.head}</p>
                {who(d.headProfileId) ? <PersonChip person={who(d.headProfileId)!} showTitle={false} size="md" /> : null}
              </div>
              <ul className="list-disc space-y-1 py-3 pr-4 pl-8 text-[13px] text-graphite marker:text-navy">{d.functions.map((f) => <li key={f}>{f}</li>)}</ul>
              <DepartmentTeam name={d.name} team={(d.memberProfileIds ?? []).map(who).filter((p): p is PeopleProfile => Boolean(p))} />
            </Reveal>
          ))}
        </ul>

        {/* Commercial model */}
        {s.commercialCaption ? <Caption className="mt-12 mb-4" parts={[s.commercialCaption]} /> : null}
        <ul className={cn("grid gap-3 md:grid-cols-3", !s.commercialCaption && "mt-12")}>
          {s.commercialModel.map((m) => (
            <li key={m.id} className="border border-line bg-white p-5">
              <p className="text-base font-semibold tracking-wide text-navy uppercase">{m.title}</p>
              <Dots className="mt-2" items={m.points} />
            </li>
          ))}
        </ul>

        {/* Client operations pods */}
        {s.pods.title || s.pods.points.length ? (
          <div className="mt-6 flex flex-col gap-3 bg-navy px-6 py-5 text-white md:flex-row md:items-center md:gap-6">
            <p className="shrink-0 text-base font-semibold tracking-wide uppercase md:border-r md:border-white/40 md:pr-6">{s.pods.title}</p>
            <Dots className="text-white/90 [&_span]:text-white/60" items={s.pods.points} />
          </div>
        ) : null}

        {s.reporting.length ? (
          <footer className="mt-6 text-[11px] font-medium tracking-[0.12em] text-slate uppercase">
            <span className="text-navy">Reporting:</span> <Caption className="inline text-[11px] tracking-[0.12em] text-slate" parts={s.reporting} />
          </footer>
        ) : null}
      </div>
    </section>
  );
}

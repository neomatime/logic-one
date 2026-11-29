"use client";

import { ChevronDown, UserRound } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import { Avatar, Reveal } from "@/components/explore/explore-ui";
import { cn } from "@/lib/utils";
import { OrgWordmark } from "@/components/explore/explore-layout";
import type { OrganisationConfig, OrgChartUnit, OrgStructure, PeopleProfile } from "@/types/explore";
import { headRoleId, rolePath } from "./org-roles";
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
    "flex min-h-14 min-w-0 items-center gap-3 border px-4 py-3 text-left transition-colors",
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
        {holder ? <span className={cn("mt-1 block text-[13px] leading-snug break-words normal-case", unit.emphasis ? "text-white/80" : "text-slate")}>{holder.name}</span> : null}
      </span>
    </>
  );
  return holder ? (
    <Link href={`/explore/people/${holder.id}`} className={box} aria-label={`${unit.title}, ${holder.name}: view profile`}>{body}</Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

/**
 * One department: heading, head, functions and team on four shared grid rows. On phones the
 * functions and team fold away behind a toggle so the chart stays scannable.
 */
function DepartmentCard({ department: d, head, team, index }: { department: OrgStructure["departments"][number]; head?: PeopleProfile; team: PeopleProfile[]; index: number }) {
  const [open, setOpen] = useState(false);
  const panelId = `dept-${d.id}`;
  return (
    <Reveal as="li" delay={index * 0.03} className="row-span-4 mb-3 grid grid-rows-subgrid gap-0 border border-line bg-white">
      <p className="flex items-center gap-2.5 border-b border-line px-4 py-3 text-sm font-semibold tracking-wide text-navy uppercase">
        <span aria-hidden className="h-4 w-1 shrink-0 bg-navy" />{d.name}
      </p>
      <div className={cn("mx-4 flex flex-col justify-between gap-2.5 py-3", open ? "border-b border-line" : "max-sm:border-b-0 sm:border-b sm:border-line")}>
        <Link href={rolePath(headRoleId(d))} className="text-sm font-medium text-teal-strong hover:text-navy hover:underline">{d.head}</Link>
        {head ? <PersonChip person={head} showTitle={false} size="md" /> : null}
        <button
          type="button"
          className="flex items-center justify-between border-t border-line pt-2.5 text-left text-xs font-medium text-teal-strong sm:hidden"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Hide positions and team" : `Positions and team${team.length ? ` (${team.length})` : ""}`}
          <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      <ul id={panelId} aria-label={`${d.name} positions`} className={cn("list-disc space-y-1 py-3 pr-4 pl-8 text-[13px] text-graphite marker:text-navy", !open && "max-sm:hidden")}>
        {(d.positions ?? []).map((p) => <li key={p.id}><Link href={rolePath(p.id)} className="hover:text-teal-strong hover:underline">{p.title}</Link></li>)}
      </ul>
      <div className={cn(!open && "max-sm:hidden")}><DepartmentTeam name={d.name} team={team} /></div>
    </Reveal>
  );
}

function DepartmentTeam({ name, team }: { name: string; team: PeopleProfile[] }) {
  if (!team.length) return null;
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
          <Reveal className="hidden border border-line bg-white p-5 lg:order-1 lg:block">
            <p className="text-sm font-semibold tracking-wide text-navy uppercase">{s.governance.title}</p>
            <Dots className="mt-3" items={s.governance.items} />
          </Reveal>
          <div className="flex flex-col items-center lg:order-2">
            <div className="w-full max-w-sm border border-line bg-white px-4 py-2.5 text-center text-[15px] font-semibold tracking-wide text-navy uppercase">{s.board.title}</div>
            <span aria-hidden className="h-3 w-px bg-steel" />
            <p className="text-xs text-slate">{s.board.note}</p>
            <span aria-hidden className="h-3 w-px bg-steel" />
            <div className="flex w-full items-center justify-center gap-3">
              <RoleBox unit={s.chief} holder={who(s.chief.profileId)} large className="w-full max-w-xl" />
              {s.chief.badge ? <span className="hidden bg-[var(--color-teal)]/12 px-2.5 py-1 text-xs font-semibold tracking-wide text-teal-strong uppercase sm:inline">{s.chief.badge}</span> : null}
            </div>
          </div>
          <Reveal className="hidden border border-line bg-white p-5 lg:order-3 lg:block">
            <p className="text-sm font-semibold tracking-wide text-navy uppercase">{s.support.title}</p>
            <Dots className="mt-3" items={s.support.items} />
          </Reveal>
        </div>

        {/* Group executives with connector tree (desktop) */}
        <div className="flex justify-center"><span aria-hidden className="hidden h-6 w-px bg-steel lg:block" /></div>
        <p className="mt-6 mb-3 text-[11px] font-semibold tracking-[0.16em] text-slate uppercase lg:hidden">Reporting to the {s.chief.title.replace(/^Group\s+/i, "")}</p>
        <ul aria-label="Group executives" className="ml-2 space-y-2 border-l border-steel pl-5 sm:ml-0 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0 sm:border-0 sm:pl-0 md:grid-cols-3 lg:flex lg:gap-0">
          {s.executives.map((ex, i) => (
            <li key={ex.id} className="relative min-w-0 lg:flex-1 lg:basis-0 lg:px-2 lg:pt-6">
              <span aria-hidden className="absolute top-1/2 -left-5 h-px w-5 bg-steel sm:hidden" />
              <span aria-hidden className={cn("absolute top-0 hidden border-t border-steel lg:block", i === 0 ? "left-1/2 right-0" : i === n - 1 ? "left-0 right-1/2" : "inset-x-0")} />
              <span aria-hidden className="absolute top-0 left-1/2 hidden h-6 w-px bg-steel lg:block" />
              <RoleBox unit={ex} holder={who(ex.profileId)} className="h-full" />
            </li>
          ))}
        </ul>

        {/* Governance and support after the executives on smaller screens (beside the CEO on desktop). */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:hidden">
          <div className="border border-line bg-white p-4">
            <p className="text-[13px] font-semibold tracking-wide text-navy uppercase">{s.governance.title}</p>
            <Dots className="mt-2 text-[13px]" items={s.governance.items} />
          </div>
          <div className="border border-line bg-white p-4">
            <p className="text-[13px] font-semibold tracking-wide text-navy uppercase">{s.support.title}</p>
            <Dots className="mt-2 text-[13px]" items={s.support.items} />
          </div>
        </div>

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
            <DepartmentCard key={d.id} index={i} department={d} head={who(d.headProfileId)} team={[...new Set([...(d.positions ?? []).map((p) => p.holderProfileId), ...(d.memberProfileIds ?? [])])].map((id) => (id ? who(id) : undefined)).filter((p): p is PeopleProfile => Boolean(p))} />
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

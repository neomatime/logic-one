"use client";

import { Archive, ArchiveRestore, Award, BadgeCheck, Briefcase, CircleCheck, ExternalLink, FolderOpen, GraduationCap, Layers, Plus, Star, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ExploreImage } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { EmploymentRecord, PortfolioEntry } from "@/types/domain";
import { portfolioGlance, qualifications, roleProgression, type JourneySources, type Qualification } from "../services/journey-model";
import { EvidenceList, PortfolioDialog } from "./journey-dialogs";
import { IconTile, IntroCard, JourneyCard, Muted, OriginBadge, StatTiles, ViewAll } from "./journey-ui";
import { ItemActions } from "./item-actions";
import { AreaRow } from "./roadmap-tab";

const seedOf = (id: string) => [...id].reduce((n, c) => n + c.charCodeAt(0), 0);

function HiveBadge() {
  return <Badge tone="info" title="Reference to a HiVE project. The HiVE connection is simulated in this prototype.">HiVE (simulated)</Badge>;
}

function ProjectDetails({ entry, onOpenChange, onEdit }: { entry: PortfolioEntry; onOpenChange: (o: boolean) => void; onEdit: () => void }) {
  const archive = useAppMutation({ mutationFn: () => repositories.journey.savePortfolioEntry({ ...entry, archived: !entry.archived }), invalidate: ["journey"], success: entry.archived ? "Restored to your portfolio" : "Archived", onSuccess: () => onOpenChange(false) });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={entry.title} description={`${entry.kind === "project" ? "Project" : "Contribution"} · ${entry.category} · ${formatDate(entry.date)}`} />
        <DialogBody className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2">{entry.source === "hive" ? <HiveBadge /> : null}<OriginBadge origin="self" />{entry.archived ? <Badge>Archived</Badge> : null}</div>
          <p className="text-graphite">{entry.description}</p>
          <dl className="grid gap-3 sm:grid-cols-2">
            {entry.role ? <div><dt className="text-xs text-slate">My role</dt><dd className="text-navy">{entry.role}</dd></div> : null}
            {entry.outcome ? <div><dt className="text-xs text-slate">Outcome</dt><dd className="text-navy">{entry.outcome}</dd></div> : null}
            {entry.link ? <div className="sm:col-span-2"><dt className="text-xs text-slate">Reference</dt><dd><a href={entry.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-teal-strong hover:underline">{entry.link}<ExternalLink className="size-3.5" aria-hidden /></a></dd></div> : null}
          </dl>
          <div><p className="mb-2 text-xs text-slate">Supporting evidence</p>{entry.evidence.length ? <EvidenceList files={entry.evidence} /> : <Muted>No files attached.</Muted>}</div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" pending={archive.isPending} onClick={() => archive.mutate(undefined)}>{entry.archived ? <><ArchiveRestore /> Restore</> : <><Archive /> Archive</>}</Button>
          <Button variant="secondary" onClick={onEdit}>Edit</Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Projects({ entries, onAdd }: { entries: PortfolioEntry[]; onAdd: () => void }) {
  const [viewing, setViewing] = useState<PortfolioEntry | null>(null);
  const [editing, setEditing] = useState<PortfolioEntry | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.journey.deletePortfolioEntry(id), invalidate: ["journey"], success: "Removed from your portfolio" });
  const projects = entries.filter((p) => p.kind === "project" && p.archived === showArchived).sort((a, b) => b.date.localeCompare(a.date));
  const archivedCount = entries.filter((p) => p.kind === "project" && p.archived).length;
  return (
    <JourneyCard title="Featured projects" icon={Layers} action={archivedCount || showArchived ? <button type="button" className="text-sm text-teal-strong hover:text-navy" onClick={() => setShowArchived((v) => !v)}>{showArchived ? "Show current" : `Archived (${archivedCount})`}</button> : <Button size="sm" variant="ghost" onClick={onAdd}><Plus /> Add</Button>}>
      {projects.length ? (
        <ul className="divide-y divide-line">
          {projects.map((p) => (
            <li key={p.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
              <button type="button" onClick={() => setViewing(p)} className="block h-14 w-20 shrink-0 overflow-hidden border border-line" aria-label={`View ${p.title}`}>
                <ExploreImage image={{ kind: "demo", seed: seedOf(p.id), alt: "" }} className="size-full" />
              </button>
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => setViewing(p)} className="text-left text-sm font-medium text-navy hover:text-teal-strong">{p.title}</button>
                <p className="line-clamp-1 text-xs text-slate">{p.role ? `${p.role}: ` : ""}{p.description}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5"><Badge tone="teal">{p.category}</Badge><span className="text-xs text-slate">{formatDate(p.date, "yyyy")}</span>{p.source === "hive" ? <HiveBadge /> : null}</p>
              </div>
              <ItemActions label={p.title} deleteWhat="this project" onEdit={() => setEditing(p)} onDelete={() => remove.mutateAsync(p.id)} />
            </li>
          ))}
        </ul>
      ) : <Muted>{showArchived ? "No archived projects." : "Add the projects you're proud of, with your role and the outcome."}</Muted>}
      {viewing ? <ProjectDetails entry={viewing} onOpenChange={(o) => !o && setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} /> : null}
      {editing ? <PortfolioDialog kind={editing.kind} entry={editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </JourneyCard>
  );
}

function Contributions({ entries, onAdd }: { entries: PortfolioEntry[]; onAdd: () => void }) {
  const [viewing, setViewing] = useState<PortfolioEntry | null>(null);
  const [editing, setEditing] = useState<PortfolioEntry | null>(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.journey.deletePortfolioEntry(id), invalidate: ["journey"], success: "Removed from your portfolio" });
  const list = entries.filter((p) => p.kind === "contribution" && !p.archived).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <JourneyCard title="My contributions" icon={Zap} action={<Button size="sm" variant="ghost" onClick={onAdd}><Plus /> Add</Button>}>
      {list.length ? (
        <ul className="space-y-3">
          {list.map((c) => (
            <li key={c.id} className="flex items-start gap-3">
              <CircleCheck className="mt-0.5 size-[18px] shrink-0 text-teal" aria-hidden />
              <button type="button" onClick={() => setViewing(c)} className="min-w-0 flex-1 text-left text-sm text-navy hover:text-teal-strong">
                {c.title}
                <span className="block text-xs text-slate">{c.category}{c.outcome ? ` · ${c.outcome}` : ""}</span>
              </button>
              <ItemActions label={c.title} deleteWhat="this contribution" onEdit={() => setEditing(c)} onDelete={() => remove.mutateAsync(c.id)} />
            </li>
          ))}
        </ul>
      ) : <Muted>Record improvements, innovations, mentoring and other contributions.</Muted>}
      {viewing ? <ProjectDetails entry={viewing} onOpenChange={(o) => !o && setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} /> : null}
      {editing ? <PortfolioDialog kind="contribution" entry={editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </JourneyCard>
  );
}

export function QualificationCard({ q }: { q: Qualification }) {
  const body = (
    <>
      <IconTile icon={q.kind === "programme" ? GraduationCap : Award} className="size-9" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-navy">{q.title}</span>
        <span className="block text-xs text-slate">{q.issuer} · {formatDate(q.date, "yyyy")}{q.expiresAt ? ` · expires ${formatDate(q.expiresAt, "MMM yyyy")}` : ""}</span>
        <span className="mt-1 block"><OriginBadge origin={q.origin} source={q.source} /></span>
      </span>
    </>
  );
  return q.href ? <Link href={q.href} className="flex h-full gap-3 border border-line p-3 transition-colors hover:border-teal hover:bg-mist-soft">{body}</Link> : <div className="flex h-full gap-3 border border-line p-3">{body}</div>;
}

export function WorkExperience({ records }: { records: EmploymentRecord[] }) {
  return records.length ? (
    <ol>
      {records.map((r, i) => (
        <li key={r.id} className="relative flex gap-3 pb-4 last:pb-0">
          {i < records.length - 1 ? <span aria-hidden className="absolute top-5 bottom-0 left-[9px] w-px bg-line" /> : null}
          <span className={`relative mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${!r.endDate ? "bg-teal text-white" : "border-2 border-line bg-white"}`}>{!r.endDate ? <BadgeCheck className="size-3" aria-hidden /> : null}</span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-navy">{r.title}</p>
            <p className="text-xs text-slate">{r.organisation ?? "HIMARK"} · {r.department} · {formatDate(r.startDate, "MMM yyyy")} – {r.endDate ? formatDate(r.endDate, "MMM yyyy") : "Present"}</p>
            {r.description ? <p className="text-xs text-graphite">{r.description}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  ) : <Muted>Your role history appears here once HR records it.</Muted>;
}

export function PortfolioTab({ sources, goTab }: { sources: JourneySources; goTab: (t: string) => void }) {
  const [adding, setAdding] = useState<PortfolioEntry["kind"] | null>(null);
  const glance = portfolioGlance(sources);
  const quals = qualifications(sources);
  const roles = roleProgression(sources.employment, sources.userId);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <IntroCard
          icon={Briefcase}
          title="My professional portfolio"
          action={
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="secondary"><Plus /> Add to portfolio</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onSelect={() => setAdding("project")}><Layers /> Project</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setAdding("contribution")}><Zap /> Contribution</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          }
        >
          <p>The projects, contributions, skills and experience that show your impact and growth.</p>
        </IntroCard>
        <JourneyCard title="Portfolio at a glance">
          <StatTiles items={[{ icon: Layers, value: glance.projects, label: "Projects" }, { icon: Star, value: glance.contributions, label: "Key contributions" }, { icon: Award, value: glance.certifications, label: "Certifications" }, { icon: FolderOpen, value: glance.skills, label: "Skills" }]} />
        </JourneyCard>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Projects entries={sources.portfolio} onAdd={() => setAdding("project")} />
        <Contributions entries={sources.portfolio} onAdd={() => setAdding("contribution")} />
        <JourneyCard title="Skills & expertise" icon={Layers} action={<ViewAll onClick={() => goTab("roadmap")}>Manage</ViewAll>}>
          {sources.areas.length ? <ul className="divide-y divide-line">{sources.areas.map((a) => <AreaRow key={a.id} area={a} />)}</ul> : <Muted>Add development areas in Career Roadmap to show your skills here.</Muted>}
          <p className="mt-3 text-xs text-slate">Levels: 1 Awareness · 2 Foundation · 3 Practitioner · 4 Advanced · 5 Expert.</p>
        </JourneyCard>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <JourneyCard title="Certifications & qualifications" icon={GraduationCap} action={<ViewAll href="/learning/certifications" />}>
          {quals.length ? <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{quals.slice(0, 6).map((q) => <li key={q.id}><QualificationCard q={q} /></li>)}</ul> : <Muted>Certificates and completed courses from Learning appear here automatically.</Muted>}
        </JourneyCard>
        <JourneyCard title="Work experience" icon={Briefcase} action={<ViewAll onClick={() => goTab("timeline")}>Timeline</ViewAll>}>
          <WorkExperience records={roles} />
          <p className="mt-3 text-xs text-slate">From HR records. Ask the People team to correct anything.</p>
        </JourneyCard>
      </div>
      {adding ? <PortfolioDialog kind={adding} onOpenChange={(o) => !o && setAdding(null)} /> : null}
    </div>
  );
}

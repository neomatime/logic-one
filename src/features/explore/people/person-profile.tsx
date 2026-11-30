"use client";

import { ArrowLeft, ArrowRight, BarChart3, Building2, ChevronLeft, ChevronRight, ExternalLink, Headphones, Landmark, Layers, Mail, MapPin, MessageSquare, Monitor, Navigation, Network, Pencil, Phone, Trophy, Users, Wallet, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { EmptyState } from "@/components/common/states";
import { Avatar, Container, EmployeeGate, Eyebrow, ExploreImage, Portrait } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/display";
import { sectionVisible } from "@/lib/organisation-config";
import { cn } from "@/lib/utils";
import type { ImageRef, OrganisationConfig, PeopleProfile, SupportKind } from "@/types/explore";
import { useAwards, useExploreAccess, useExploreConfig, useExplorePeople, useExploreVacancies } from "../hooks";
import { rolePath } from "./org-roles";
import { firstName, openRolesFor, osmDirectionsUrl, osmEmbedUrl, roleSummary, teamOf, teamsChatUrl } from "./profile-context";
import { MyProfileDialog, PersonDialog } from "./profile-dialogs";

const TEAM_PREVIEW = 8;
const SUPPORT_ICON: Record<SupportKind, typeof Users> = { hr: Users, it: Monitor, finance: Wallet, facilities: Building2 };

/* ----------------------------------------------------------------- shared bits */

function Panel({ title, icon: Icon, children, className, labelledBy }: { title: string; icon: typeof Users; children: React.ReactNode; className?: string; labelledBy?: string }) {
  const id = labelledBy ?? `panel-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={cn("border border-line bg-white p-5", className)}>
      <h2 id={id} className="mb-4 flex items-center gap-3 text-lg font-light text-navy">
        <span aria-hidden className="flex size-9 items-center justify-center bg-mist text-teal-strong"><Icon className="size-[18px]" strokeWidth={1.6} /></span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <Eyebrow>{children}</Eyebrow>
      {action}
    </div>
  );
}

function Fact({ icon: Icon, label, children }: { icon: typeof Users; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-teal-strong" strokeWidth={1.5} />
      <div className="min-w-0">
        <p className="text-xs text-slate">{label}</p>
        <div className="truncate text-[15px] text-navy">{children}</div>
      </div>
    </div>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-slate">{children}</p>;
}

/* --------------------------------------------------------------------- gallery */

function ImageViewer({ images, index, onClose }: { images: ImageRef[]; index: number; onClose: () => void }) {
  const [i, setI] = useState(index);
  const reduce = useReducedMotion();
  const go = (d: number) => setI((x) => (x + d + images.length) % images.length);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const current = images[i]!;
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90" />
        <DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-0 z-50 flex flex-col focus:outline-none">
          <div className="flex items-center justify-between px-5 py-4 text-[#fff]">
            <DialogPrimitive.Title className="text-sm text-[#fff]/85">{current.alt} · {i + 1} of {images.length}</DialogPrimitive.Title>
            <DialogPrimitive.Close className="p-2 text-[#fff]/80 hover:text-[#fff]" aria-label="Close photographs"><X className="size-5" /></DialogPrimitive.Close>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 md:px-16">
            <AnimatePresence mode="wait">
              <motion.div key={i} className="h-full max-h-full w-full max-w-5xl" initial={reduce ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={reduce ? undefined : { opacity: 0 }} transition={{ duration: 0.2 }}>
                <ExploreImage image={current} className="size-full object-contain" />
              </motion.div>
            </AnimatePresence>
            {images.length > 1 ? (
              <>
                <button type="button" onClick={() => go(-1)} aria-label="Previous photograph" className="absolute top-1/2 left-2 -translate-y-1/2 bg-[#fff]/10 p-3 text-[#fff] hover:bg-[#fff]/20 md:left-4"><ChevronLeft className="size-5" /></button>
                <button type="button" onClick={() => go(1)} aria-label="Next photograph" className="absolute top-1/2 right-2 -translate-y-1/2 bg-[#fff]/10 p-3 text-[#fff] hover:bg-[#fff]/20 md:right-4"><ChevronRight className="size-5" /></button>
              </>
            ) : null}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function PhotoGallery({ person }: { person: PeopleProfile }) {
  const [open, setOpen] = useState<number | null>(null);
  const images: ImageRef[] = (person.gallery ?? []).map((img, i) => ({ ...img, alt: img.alt || `${person.name}, photograph ${i + 1}` }));
  const thumbs = images.slice(1, 4);
  const hidden = images.length - 4;
  const tile = "group relative block overflow-hidden border border-line focus-visible:outline-2 focus-visible:outline-teal";
  return (
    <section aria-label="Photographs" className={cn("grid gap-2", thumbs.length ? "grid-cols-[1fr_96px] sm:grid-cols-[1fr_120px]" : "grid-cols-1")}>
      <button type="button" className={cn(tile, "aspect-[4/3] xl:aspect-auto xl:min-h-80")} onClick={() => setOpen(0)} aria-label={`Open photograph 1 of ${images.length}`}>
        <ExploreImage image={images[0]!} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      </button>
      {thumbs.length ? (
        <div className="grid grid-rows-3 gap-2">
          {thumbs.map((img, i) => {
            const n = i + 1;
            const more = i === thumbs.length - 1 && hidden > 0;
            return (
              <button key={n} type="button" className={tile} onClick={() => setOpen(n)} aria-label={more ? `Open photograph ${n + 1}; ${hidden} more` : `Open photograph ${n + 1} of ${images.length}`}>
                <ExploreImage image={img} className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]" />
                {more ? <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-lg font-light text-[#fff]">+{hidden}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
      {open !== null ? <ImageViewer images={images} index={open} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}

/* ---------------------------------------------------------------------- page */

export function PersonDetail({ profileId }: { profileId: string }) {
  const config = useExploreConfig();
  const people = useExplorePeople();
  const awards = useAwards();
  const vacancies = useExploreVacancies();
  const { signedIn, canContent, userId } = useExploreAccess();
  const [editing, setEditing] = useState<"admin" | "self" | null>(null);
  const [showAllTeam, setShowAllTeam] = useState(false);
  const c = config.data;

  if (!c || people.isPending) {
    return (
      <Container className="py-12" role="status" aria-label="Loading">
        <Skeleton className="h-4 w-28" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6"><Skeleton className="h-56" /><Skeleton className="h-72" /><Skeleton className="h-40" /></div>
          <div className="space-y-6"><Skeleton className="h-36" /><Skeleton className="h-48" /><Skeleton className="h-64" /></div>
        </div>
      </Container>
    );
  }
  if (!sectionVisible(c, "people", signedIn)) return <EmployeeGate title="Our People" />;
  const p = profileId === "me" ? people.data?.find((x) => x.userId && x.userId === userId) : people.data?.find((x) => x.id === profileId);
  if (!p) {
    return (
      <Container className="py-20">
        <EmptyState
          title={profileId === "me" ? (signedIn ? "You do not have a profile yet" : "Sign in to see your profile") : "Profile not available"}
          description={profileId === "me" ? "Ask the People team to create your directory profile." : "This profile does not exist or is not visible to you."}
          action={<Button asChild variant="secondary"><Link href="/explore/people">Back to Our People</Link></Button>}
        />
      </Container>
    );
  }

  const isMe = !!userId && p.userId === userId;
  const s = c.structure && !c.structure.hidden ? c.structure : null;
  const visible = new Map((people.data ?? []).filter((x) => x.status === "published").map((x) => [x.id, x]));
  const team = teamOf(s, p, visible);
  const role = roleSummary(s, p);
  const office = (c.offices ?? []).find((o) => o.id === p.officeId) ?? null;
  const wins = (awards.data ?? []).filter((a) => a.stage === "announced" && a.winnerProfileId === p.id);
  const openRoles = openRolesFor(vacancies.data ?? [], [team.department?.name, p.department]);
  const members = showAllTeam ? team.members : team.members.slice(0, TEAM_PREVIEW);
  const first = firstName(p.name);
  const contributions = p.contributions ?? [];
  const support = c.supportContacts ?? [];

  return (
    <Container className="py-10 md:py-12">
      <Link href="/explore/people" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" /> Our People</Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ------------------------------------------------------------ main */}
        <div className="min-w-0 space-y-10">
          <section aria-label="Profile summary" className="border border-line bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-6 sm:flex-row">
              <div className="w-36 shrink-0 sm:w-44"><Portrait name={p.name} image={p.photo} /></div>
              <div className="min-w-0 flex-1">
                <h1 className="text-3xl leading-tight font-light tracking-[-0.01em] text-navy md:text-[34px]">{p.name}</h1>
                <p className="mt-1 text-lg text-slate">{p.title}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  {signedIn && p.workEmail ? <a href={`mailto:${p.workEmail}`} className="inline-flex items-center gap-2 text-graphite hover:text-teal-strong"><Mail className="size-4 text-slate" aria-hidden />{p.workEmail}</a> : null}
                  {signedIn && p.extension ? <span className="inline-flex items-center gap-2 text-graphite"><Phone className="size-4 text-slate" aria-hidden />Ext. {p.extension}</span> : null}
                  {p.status === "published" ? <Badge tone="teal"><span aria-hidden className="size-1.5 rounded-full bg-current" /> Active</Badge> : <Badge>{p.status === "draft" ? "Draft profile" : "Archived profile"}</Badge>}
                </div>
                <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                  <Fact icon={Building2} label="Department">{p.department}</Fact>
                  <Fact icon={Users} label="Team">{team.department ? team.name : <span className="text-slate">Not in a listed team</span>}</Fact>
                  <Fact icon={Layers} label="Division">{p.division}</Fact>
                  <Fact icon={MapPin} label="Office">{office ? office.name : <span className="text-slate">Not assigned</span>}</Fact>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {signedIn && p.workEmail ? (
                    <Button asChild size="sm"><a href={teamsChatUrl(p.workEmail)} target="_blank" rel="noopener noreferrer" aria-label={`Message ${first} in Microsoft Teams (opens in a new tab)`}><MessageSquare /> Message</a></Button>
                  ) : null}
                  {team.members.length ? <Button asChild size="sm" variant="secondary"><a href="#team-members"><Users /> View team</a></Button> : null}
                  {s ? <Button asChild size="sm" variant="secondary"><Link href="/explore/people#org-structure-title"><Network /> View org chart</Link></Button> : null}
                  {p.linkedInUrl ? <Button asChild size="sm" variant="secondary"><a href={p.linkedInUrl} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} on LinkedIn (opens in a new tab)`}>LinkedIn <ExternalLink /></a></Button> : null}
                </div>
              </div>
            </div>
            {isMe || canContent ? (
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                <span className="text-xs text-slate">Visible to {p.visibleToPublic ? "the public and employees" : "employees only"}. Contact details are only shown to signed-in colleagues.</span>
                <span className="flex-1" />
                {isMe ? <Button size="sm" variant="ghost" onClick={() => setEditing("self")}><Pencil /> Edit my profile</Button> : null}
                {canContent ? <Button size="sm" variant="ghost" onClick={() => setEditing("admin")}><Pencil /> Edit (admin)</Button> : null}
              </div>
            ) : null}
          </section>

          <div className={cn("grid gap-6", p.gallery?.length && "xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]")}>
            {p.gallery?.length ? <PhotoGallery person={p} /> : null}
            <section aria-labelledby="role-overview" className="border border-line bg-white p-5 sm:p-6">
              <Eyebrow>Role overview</Eyebrow>
              <h2 id="role-overview" className="text-2xl leading-snug font-light text-navy">What {first} does at {c.shortName}</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-graphite">{p.bio}</p>
              {role.overview ? <p className="mt-3 text-[15px] leading-relaxed text-graphite">{role.overview}</p> : null}
              <div className="mt-5 space-y-5">
                <div>
                  <p className="mb-2 flex items-center justify-between gap-2 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">
                    Key responsibilities
                    {role.roleId ? <Link href={rolePath(role.roleId)} className="text-xs font-medium tracking-normal text-teal-strong normal-case hover:underline">View role</Link> : null}
                  </p>
                  {role.responsibilities.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-graphite marker:text-teal">{role.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul> : <Muted>No responsibilities have been added yet.</Muted>}
                </div>
                <div>
                  <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">Areas of expertise</p>
                  {p.expertise.length ? <ul className="flex flex-wrap gap-2">{p.expertise.map((x) => <li key={x}><Badge tone="teal">{x}</Badge></li>)}</ul> : <Muted>No areas of expertise listed.</Muted>}
                </div>
                <div>
                  <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">Contributions</p>
                  {wins.length || contributions.length ? (
                    <ul className="space-y-1.5 text-sm text-graphite">
                      {wins.map((a) => <li key={a.id}><Link href={`/explore/awards/${a.id}`} className="inline-flex items-center gap-2 text-navy hover:text-teal-strong"><Trophy className="size-4 text-teal" aria-hidden />{a.title}</Link></li>)}
                      {contributions.map((x) => <li key={x} className="flex gap-2"><span aria-hidden className="mt-2 size-1 shrink-0 bg-teal" />{x}</li>)}
                    </ul>
                  ) : <Muted>No contributions recorded yet.</Muted>}
                </div>
              </div>
            </section>
          </div>

          <section aria-labelledby="team-organisation-title">
            <SectionLabel><span id="team-organisation-title">Team &amp; organisation</span></SectionLabel>
            <div className="grid gap-6 border border-line bg-white p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div className="flex gap-4">
                <span aria-hidden className="flex size-12 shrink-0 items-center justify-center bg-mist text-teal-strong"><Layers className="size-6" strokeWidth={1.5} /></span>
                <div>
                  <h2 className="text-xl font-light text-navy">{team.name}</h2>
                  {team.description ? <p className="mt-1 text-sm leading-relaxed text-slate">{team.description}</p> : <p className="mt-1 text-sm text-slate">{team.department ? "No team description yet." : "Part of the group leadership."}</p>}
                </div>
              </div>
              <dl className="grid grid-cols-[7.5rem_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-slate">Division</dt><dd className="text-navy">{p.division}</dd>
                <dt className="text-slate">Department</dt><dd className="text-navy">{p.department}</dd>
                <dt className="text-slate">Team</dt><dd className="text-navy">{team.department ? team.name : "—"}</dd>
                <dt className="text-slate">Manager</dt><dd>{team.manager ? <Link href={`/explore/people/${team.manager.id}`} className="text-navy hover:text-teal-strong hover:underline">{team.manager.name}</Link> : <span className="text-slate">Not listed</span>}</dd>
                <dt className="text-slate">Office</dt><dd className="text-navy">{office?.name ?? <span className="text-slate">Not assigned</span>}</dd>
                <dt className="text-slate">Reports to</dt>
                <dd>{team.reportsToRole ? (team.reportsToRoleId ? <Link href={rolePath(team.reportsToRoleId)} className="text-navy hover:text-teal-strong hover:underline">{team.reportsToRole}</Link> : <span className="text-navy">{team.reportsToRole}</span>) : <span className="text-slate">{team.department ? "Not listed" : "Board of Directors"}</span>}</dd>
              </dl>
            </div>
          </section>

          <section aria-labelledby="team-members-title" id="team-members" className="scroll-mt-24">
            <SectionLabel action={s ? <Link href="/explore/people#org-structure-title" className="inline-flex items-center gap-1 text-sm text-teal-strong hover:underline">Organisation chart <ArrowRight className="size-4" aria-hidden /></Link> : null}>
              <span id="team-members-title">{team.department ? `Team members (${team.name})` : "Direct reports"}</span>
            </SectionLabel>
            {team.members.length ? (
              <div className="border border-line bg-white">
                <table aria-labelledby="team-members-title" className="w-full text-sm">
                  <thead className="hidden bg-offwhite text-left text-xs text-slate md:table-header-group">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">Team role</th>
                      {signedIn ? <th scope="col" className="px-4 py-2.5 font-medium">Extension</th> : null}
                      {signedIn ? <th scope="col" className="px-4 py-2.5 font-medium">Email</th> : null}
                      <th scope="col" className="px-4 py-2.5 font-medium">Job title</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {members.map(({ profile: m, teamRole }) => (
                      <tr key={m.id} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 md:table-row md:p-0", m.id === p.id && "bg-mist-soft")}>
                        <td className="w-full md:w-auto md:px-4 md:py-2.5">
                          <Link href={`/explore/people/${m.id}`} className="flex items-center gap-3 text-navy hover:text-teal-strong">
                            <Avatar name={m.name} image={m.photo} className="size-8 text-[10px]" />
                            <span className="font-medium">{m.name}</span>
                          </Link>
                        </td>
                        <td className="text-slate md:px-4 md:py-2.5">{teamRole}</td>
                        {signedIn ? <td className="text-graphite tabular-nums md:px-4 md:py-2.5">{m.extension ?? <span className="text-slate">—</span>}</td> : null}
                        {signedIn ? <td className="min-w-0 md:px-4 md:py-2.5">{m.workEmail ? <a href={`mailto:${m.workEmail}`} className="break-all text-graphite hover:text-teal-strong">{m.workEmail}</a> : <span className="text-slate">—</span>}</td> : null}
                        <td className="text-graphite md:px-4 md:py-2.5">{m.title}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {team.members.length > TEAM_PREVIEW ? (
                  <div className="border-t border-line px-4 py-2.5"><Button variant="link" size="sm" onClick={() => setShowAllTeam((v) => !v)}>{showAllTeam ? "Show fewer" : `View full team (${team.members.length})`}</Button></div>
                ) : null}
              </div>
            ) : <div className="border border-line bg-white p-5"><Muted>{team.department ? "No other team members are listed." : "Not part of a listed team."}</Muted></div>}
          </section>
        </div>

        {/* ------------------------------------------------------------ aside */}
        <aside aria-label="About this person's workplace" className="min-w-0 space-y-6">
          <Panel title="Manager" icon={Users}>
            {team.manager ? (
              <div className="flex items-start gap-4">
                <Link href={`/explore/people/${team.manager.id}`} className="shrink-0"><Avatar name={team.manager.name} image={team.manager.photo} className="size-16 text-base" /></Link>
                <div className="min-w-0">
                  <Link href={`/explore/people/${team.manager.id}`} className="text-[15px] font-medium text-navy hover:text-teal-strong hover:underline">{team.manager.name}</Link>
                  <p className="text-sm text-slate">{team.manager.title}</p>
                  {signedIn && (team.manager.workEmail || team.manager.extension) ? (
                    <div className="mt-2 space-y-1 text-sm">
                      {team.manager.workEmail ? <a href={`mailto:${team.manager.workEmail}`} className="flex items-center gap-2 break-all text-graphite hover:text-teal-strong"><Mail className="size-4 shrink-0 text-slate" aria-hidden />{team.manager.workEmail}</a> : null}
                      {team.manager.extension ? <p className="flex items-center gap-2 text-graphite"><Phone className="size-4 text-slate" aria-hidden />Ext. {team.manager.extension}</p> : null}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : <Muted>{team.department ? "No manager is listed." : "Reports to the Board of Directors."}</Muted>}
          </Panel>

          {signedIn && support.length ? (
            <Panel title="Support contacts" icon={Headphones}>
              <ul className="divide-y divide-line">
                {support.map((sc) => {
                  const Icon = SUPPORT_ICON[sc.kind];
                  return (
                    <li key={sc.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-teal-strong" strokeWidth={1.5} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-navy">{sc.label}</p>
                        <p className="text-xs text-slate">{sc.description}</p>
                        <a href={`mailto:${sc.email}`} className="mt-1 inline-flex items-center gap-1.5 text-sm break-all text-graphite hover:text-teal-strong"><Mail className="size-3.5 shrink-0 text-slate" aria-hidden />{sc.email}</a>
                        {sc.extension ? <p className="text-xs text-slate">Ext. {sc.extension}</p> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          <OfficePanel config={c} officeId={p.officeId ?? null} />

          <Panel title="Team overview" icon={BarChart3}>
            <dl className="grid grid-cols-2 gap-px bg-line">
              <div className="bg-white p-3"><dt className="text-xs text-slate">Team members</dt><dd className="text-2xl font-light text-navy tabular-nums">{team.members.length}</dd></div>
              <div className="bg-white p-3">
                <dt className="text-xs text-slate">Open roles</dt>
                <dd className="text-2xl font-light text-navy tabular-nums">{openRoles.length ? <Link href="/explore/careers" className="hover:text-teal-strong hover:underline">{openRoles.length}</Link> : 0}</dd>
              </div>
              <div className="bg-white p-3"><dt className="text-xs text-slate">Office</dt><dd className="text-sm text-navy">{office?.name ?? "Not assigned"}</dd></div>
              <div className="bg-white p-3"><dt className="text-xs text-slate">Department</dt><dd className="text-sm text-navy">{p.department}</dd></div>
            </dl>
          </Panel>
        </aside>
      </div>

      {editing === "self" ? <MyProfileDialog person={p} onOpenChange={(o) => !o && setEditing(null)} /> : null}
      {editing === "admin" ? <PersonDialog config={c} person={p} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </Container>
  );
}

function OfficePanel({ config, officeId }: { config: OrganisationConfig; officeId: string | null }) {
  const office = (config.offices ?? []).find((o) => o.id === officeId) ?? null;
  const hasPin = office?.latitude != null && office?.longitude != null;
  return (
    <Panel title="Office location" icon={Landmark}>
      {office ? (
        <div className="space-y-4">
          <div>
            <p className="text-[15px] font-medium text-navy">{office.name}</p>
            {office.addressLines.length ? <address className="text-sm text-graphite not-italic">{office.addressLines.map((l) => <span key={l} className="block">{l}</span>)}</address> : null}
          </div>
          {hasPin ? (
            <>
              <iframe
                title={`Map of ${office.name}`}
                src={osmEmbedUrl(office.latitude!, office.longitude!)}
                className="h-56 w-full border border-line bg-offwhite"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              <Button asChild size="sm" variant="secondary" className="w-full">
                <a href={osmDirectionsUrl(office.latitude!, office.longitude!)} target="_blank" rel="noopener noreferrer" aria-label={`Get directions to ${office.name} (opens OpenStreetMap in a new tab)`}><Navigation /> Get directions</a>
              </Button>
            </>
          ) : <Muted>No map location has been configured for this office.</Muted>}
        </div>
      ) : <Muted>No office is assigned.</Muted>}
    </Panel>
  );
}

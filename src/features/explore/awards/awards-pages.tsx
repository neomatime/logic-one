"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Award as AwardIcon, CheckCircle2, Lock, Pencil, Plus, Quote, Trophy, Vote } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { EmptyState } from "@/components/common/states";
import { Avatar, Container, EmployeeGate, Eyebrow, ExploreImage, ImagePicker, PageIntro } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge, Skeleton } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { sectionLabel, sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { Award, AwardNomination, AwardStage, PeopleProfile } from "@/types/explore";
import { PersonChip } from "../people/org-placement";
import { useAwardBallot, useAwardNominations, useAwards, useAwardTally, useExploreAccess, useExploreConfig, useExplorePeople, useMyAwardVote } from "../hooks";

/* -------------------------------------------------------------- shared */

const STAGES: { stage: AwardStage; label: string }[] = [
  { stage: "draft", label: "Draft" },
  { stage: "nominations", label: "Nominations open" },
  { stage: "voting", label: "Voting open" },
  { stage: "announced", label: "Winner announced" },
];

const STAGE_TONE: Record<AwardStage, "neutral" | "info" | "teal" | "amber"> = { draft: "neutral", nominations: "info", voting: "teal", announced: "amber", archived: "neutral" };
const STAGE_LABEL: Record<AwardStage, string> = { draft: "Draft", nominations: "Nominations open", voting: "Voting open", announced: "Winner announced", archived: "Archived" };

/** Stage changes offered to administrators (mirrors the repository rules). */
const STAGE_ACTIONS: Record<AwardStage, { to: AwardStage; label: string }[]> = {
  draft: [{ to: "nominations", label: "Open nominations" }, { to: "archived", label: "Archive" }],
  nominations: [{ to: "voting", label: "Close nominations and open voting" }, { to: "draft", label: "Back to draft" }, { to: "archived", label: "Archive" }],
  voting: [{ to: "nominations", label: "Reopen nominations" }, { to: "archived", label: "Archive" }],
  announced: [{ to: "archived", label: "Archive" }],
  archived: [{ to: "draft", label: "Restore to draft" }],
};

function StageBadge({ stage }: { stage: AwardStage }) {
  return <Badge tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Badge>;
}

function usePeopleMap() {
  const people = useExplorePeople();
  return new Map((people.data ?? []).filter((p) => p.status === "published").map((p) => [p.id, p]));
}

function deadline(a: Award) {
  if (a.stage === "nominations" && a.nominationsClose) return `Nominations close ${formatDate(a.nominationsClose)}`;
  if (a.stage === "voting" && a.votingCloses) return `Voting closes ${formatDate(a.votingCloses)}`;
  if (a.stage === "announced" && a.announcedAt) return `Announced ${formatDate(a.announcedAt)}`;
  return null;
}

/* --------------------------------------------------------------- admin form */

const awardSchema = z.object({
  title: z.string().trim().min(3, "Enter the award name"),
  category: z.string().trim().min(2, "Enter a category"),
  description: z.string().trim().min(20, "Describe the award"),
  criteria: z.string(),
  nominationsClose: z.string(),
  votingCloses: z.string(),
  audience: z.enum(["public", "employees"]),
  image: z.object({ kind: z.enum(["demo", "upload", "brand"]), seed: z.number().optional(), blobId: z.string().nullable().optional(), alt: z.string() }),
});
type AwardForm = z.infer<typeof awardSchema>;

const toDate = (v?: string | null) => (v ? formatDate(v, "yyyy-MM-dd") : "");
const fromDate = (v: string) => (v ? new Date(`${v}T17:00:00`).toISOString() : null);

function AwardDialog({ award, onOpenChange }: { award?: Award; onOpenChange: (o: boolean) => void }) {
  const form = useForm<AwardForm>({
    resolver: zodResolver(awardSchema),
    defaultValues: award
      ? { title: award.title, category: award.category, description: award.description, criteria: award.criteria.join("\n"), nominationsClose: toDate(award.nominationsClose), votingCloses: toDate(award.votingCloses), audience: award.audience, image: award.image }
      : { title: "", category: "", description: "", criteria: "", nominationsClose: "", votingCloses: "", audience: "public", image: { kind: "demo", seed: 701, alt: "Award artwork" } },
  });
  const save = useAppMutation({
    mutationFn: (v: AwardForm) =>
      repositories.awards.saveAward({
        id: award?.id,
        title: v.title,
        category: v.category,
        description: v.description,
        criteria: v.criteria.split("\n").map((l) => l.replace(/^[-•]\s*/, "").trim()).filter(Boolean),
        image: { ...v.image, alt: v.image.alt || `${v.title} artwork` },
        stage: award?.stage ?? "draft",
        nominationsClose: fromDate(v.nominationsClose),
        votingCloses: fromDate(v.votingCloses),
        audience: v.audience,
        order: award?.order ?? 99,
      }),
    invalidate: ["explore"],
    success: award ? "Award saved" : "Award created as a draft",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(94dvh,860px)]">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={award ? "Edit award" : "New award"} description="New awards start as drafts. Open nominations when you are ready." />
          <DialogBody className="grid gap-5 md:grid-cols-[1fr_280px]">
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                <FormField label="Award name" htmlFor="aw-title" error={e.title?.message}><Input id="aw-title" {...form.register("title")} /></FormField>
                <FormField label="Category" htmlFor="aw-cat" error={e.category?.message}><Input id="aw-cat" placeholder="e.g. Delivery" {...form.register("category")} /></FormField>
              </div>
              <FormField label="Description" htmlFor="aw-desc" error={e.description?.message}><Textarea id="aw-desc" rows={3} {...form.register("description")} /></FormField>
              <FormField label="What we look for (one per line)" htmlFor="aw-criteria"><Textarea id="aw-criteria" rows={4} {...form.register("criteria")} /></FormField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Nominations close" htmlFor="aw-nom-close"><Input id="aw-nom-close" type="date" {...form.register("nominationsClose")} /></FormField>
                <FormField label="Voting closes" htmlFor="aw-vote-close"><Input id="aw-vote-close" type="date" {...form.register("votingCloses")} /></FormField>
              </div>
            </div>
            <div className="space-y-4">
              <Controller control={form.control} name="image" render={({ field }) => <ImagePicker value={field.value} onChange={field.onChange} label="Award image" />} />
              <FormField label="Who can see the winner" htmlFor="aw-aud"><Select id="aw-aud" {...form.register("audience")}><option value="public">Everyone (public)</option><option value="employees">Employees only</option></Select></FormField>
              <p className="text-xs text-slate">Nominating and voting always need a signed-in employee.</p>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save award</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------------------------------------------- listing */

function AwardCard({ award: a, winner }: { award: Award; winner?: PeopleProfile }) {
  return (
    <li className="group h-full">
      <Link href={`/explore/awards/${a.id}`} className="flex h-full flex-col border border-line bg-white transition-colors hover:border-steel">
        <ExploreImage image={a.image} className="aspect-[16/9] w-full" />
        <div className="flex flex-1 flex-col p-5">
          <div className="flex flex-wrap items-center gap-2"><StageBadge stage={a.stage} />{a.audience === "employees" ? <Badge tone="info"><Lock className="size-3" /> Employees only</Badge> : null}</div>
          <p className="mt-3 text-xs tracking-[0.14em] text-slate uppercase">{a.category}</p>
          <p className="mt-1 text-lg leading-snug text-navy group-hover:text-teal-strong">{a.title}</p>
          <p className="mt-2 line-clamp-2 text-sm text-slate">{a.description}</p>
          <div className="mt-auto pt-4">
            {winner ? (
              <span className="flex items-center gap-3 border-t border-line pt-4">
                <Avatar name={winner.name} image={winner.photo} className="size-10 text-xs" />
                <span><span className="block text-[11px] font-semibold tracking-[0.14em] text-teal-strong uppercase">Winner</span><span className="block text-sm text-navy">{winner.name}</span></span>
              </span>
            ) : deadline(a) ? (
              <p className="border-t border-line pt-4 text-sm text-slate">{deadline(a)}</p>
            ) : null}
          </div>
        </div>
      </Link>
    </li>
  );
}

function AwardGroup({ title, awards, people, empty }: { title: string; awards: Award[]; people: Map<string, PeopleProfile>; empty?: string }) {
  if (!awards.length && !empty) return null;
  return (
    <section aria-label={title} className="py-8">
      <Eyebrow>{title}</Eyebrow>
      {awards.length ? (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{awards.map((a) => <AwardCard key={a.id} award={a} winner={a.winnerProfileId ? people.get(a.winnerProfileId) : undefined} />)}</ul>
      ) : (
        <p className="text-sm text-slate">{empty}</p>
      )}
    </section>
  );
}

export function AwardsPage() {
  const config = useExploreConfig();
  const list = useAwards();
  const people = usePeopleMap();
  const { signedIn, canAwards } = useExploreAccess();
  const [editing, setEditing] = useState(false);
  const c = config.data;
  if (!c) return <Container className="py-16"><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "awards", signedIn)) return <EmployeeGate title={sectionLabel(c, "awards")} />;
  const all = [...(list.data ?? [])].sort((a, b) => a.order - b.order);
  const by = (s: AwardStage) => all.filter((a) => a.stage === s);
  const winners = by("announced").sort((a, b) => (b.announcedAt ?? "").localeCompare(a.announcedAt ?? ""));

  return (
    <>
      <PageIntro eyebrow="Awards" title={sectionLabel(c, "awards")} description="Celebrating the people who make a difference. Nominate a colleague, vote for this year's winners and see who has been recognised.">
        {canAwards ? <Button className="mt-6" onClick={() => setEditing(true)}><Plus /> New award</Button> : null}
      </PageIntro>
      <Container className="pb-10">
        {!signedIn ? <p className="flex items-center gap-2 border border-line bg-offwhite px-4 py-3 text-sm text-slate"><Lock className="size-4 shrink-0" aria-hidden /> <span><Link href="/" className="text-teal-strong underline">Sign in as an employee</Link> to nominate colleagues and vote.</span></p> : null}
        {list.isPending ? (
          <div className="grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-80" />)}</div>
        ) : all.length === 0 ? (
          <EmptyState icon={Trophy} title="No awards yet" description={canAwards ? "Create your first award to start collecting nominations." : "Awards will appear here when they open."} />
        ) : (
          <>
            <AwardGroup title="Voting open" awards={by("voting")} people={people} />
            <AwardGroup title="Nominations open" awards={by("nominations")} people={people} />
            <AwardGroup title="Winners" awards={winners} people={people} />
            {canAwards ? <AwardGroup title="Drafts (administrators only)" awards={by("draft")} people={people} /> : null}
            {canAwards ? <AwardGroup title="Archived (administrators only)" awards={by("archived")} people={people} /> : null}
          </>
        )}
      </Container>
      {editing ? <AwardDialog onOpenChange={setEditing} /> : null}
    </>
  );
}

/* ------------------------------------------------------------------ detail */

function StageTimeline({ stage }: { stage: AwardStage }) {
  const current = STAGES.findIndex((s) => s.stage === stage);
  return (
    <ol aria-label="Award progress" className="grid grid-cols-4 border border-line">
      {STAGES.map((s, i) => {
        const done = stage !== "archived" && i < current;
        const active = i === current;
        return (
          <li key={s.stage} aria-current={active ? "step" : undefined} className={cn("border-l border-line px-3 py-3 first:border-l-0", active ? "bg-navy text-white" : done ? "bg-mist text-teal-strong" : "bg-white text-slate")}>
            <span className="block text-[11px] font-semibold tracking-[0.12em] uppercase">Step {i + 1}</span>
            <span className="mt-0.5 block text-sm leading-tight">{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

const nominationSchema = z.object({
  nomineeProfileId: z.string().min(1, "Choose a colleague"),
  reason: z.string().trim().min(30, "Tell us why in at least 30 characters"),
});

function NominateDialog({ award, people, selfProfileId, onOpenChange }: { award: Award; people: PeopleProfile[]; selfProfileId?: string; onOpenChange: (o: boolean) => void }) {
  const [done, setDone] = useState(false);
  const form = useForm<z.infer<typeof nominationSchema>>({ resolver: zodResolver(nominationSchema), defaultValues: { nomineeProfileId: "", reason: "" } });
  const nominate = useAppMutation({ mutationFn: (v: z.infer<typeof nominationSchema>) => repositories.awards.nominate(award.id, v), invalidate: ["explore"], onSuccess: () => setDone(true) });
  const e = form.formState.errors;
  const options = people.filter((p) => p.id !== selfProfileId).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        {done ? (
          <>
            <DialogHeader title="Nomination received" />
            <DialogBody className="space-y-3 text-center">
              <CheckCircle2 className="mx-auto size-10 text-teal" strokeWidth={1.4} />
              <p className="text-sm text-graphite">Thank you. The awards team reviews every nomination before voting opens.</p>
              <p className="text-xs text-slate">Your name is not shown to voters.</p>
            </DialogBody>
            <DialogFooter><Button onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
          </>
        ) : (
          <form onSubmit={form.handleSubmit((v) => nominate.mutate(v))} noValidate>
            <DialogHeader title={`Nominate for ${award.title}`} description="You can't nominate yourself. Nominations are reviewed before they reach the ballot." />
            <DialogBody className="space-y-4">
              <FormField label="Colleague" htmlFor="nm-person" error={e.nomineeProfileId?.message}>
                <Select id="nm-person" {...form.register("nomineeProfileId")}><option value="">Choose a colleague</option>{options.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.title}</option>)}</Select>
              </FormField>
              <FormField label="Why do they deserve this award?" htmlFor="nm-reason" error={e.reason?.message} hint="Shown to voters without your name.">
                <Textarea id="nm-reason" rows={5} {...form.register("reason")} />
              </FormField>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" pending={nominate.isPending}>Submit nomination</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

const NOMINATION_TONE = { pending: "amber", approved: "teal", declined: "neutral" } as const;
const NOMINATION_LABEL = { pending: "Awaiting review", approved: "Approved", declined: "Not shortlisted" } as const;

function MyNominations({ nominations, people }: { nominations: AwardNomination[]; people: Map<string, PeopleProfile> }) {
  if (!nominations.length) return null;
  return (
    <section aria-label="Your nominations" className="mt-8">
      <p className="mb-3 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">Your nominations</p>
      <ul className="divide-y divide-line border-y border-line">
        {nominations.map((n) => {
          const p = people.get(n.nomineeProfileId);
          return (
            <li key={n.id} className="flex flex-wrap items-center gap-3 py-3">
              {p ? <PersonChip person={p} className="flex-1" /> : <span className="flex-1 text-sm text-slate">A colleague</span>}
              <Badge tone={NOMINATION_TONE[n.status]}>{NOMINATION_LABEL[n.status]}</Badge>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Ballot({ award, people, selfProfileId }: { award: Award; people: Map<string, PeopleProfile>; selfProfileId?: string }) {
  const ballot = useAwardBallot(award.id, true);
  const myVote = useMyAwardVote(award.id, true);
  const [choice, setChoice] = useState<string | null>(null);
  const cast = useAppMutation({ mutationFn: (id: string) => repositories.awards.castVote(award.id, id), invalidate: ["explore"], success: "Your vote has been recorded", onSuccess: () => setChoice(null) });
  if (ballot.isPending || myVote.isPending) return <Skeleton className="h-64" />;
  const entries = (ballot.data ?? []).filter((b) => people.has(b.nomineeProfileId));
  const current = myVote.data;
  const selected = choice ?? current ?? null;
  return (
    <section aria-label="Ballot">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-light text-navy">Cast your vote</h2>
          <p className="mt-1 text-sm text-slate">Choose one nominee. Your vote is private and you can change it until voting closes.</p>
        </div>
        {current ? <Badge tone="teal"><CheckCircle2 className="size-3.5" /> You have voted</Badge> : null}
      </div>
      <fieldset className="mt-5">
        <legend className="sr-only">Nominees</legend>
        <ul className="grid gap-3 md:grid-cols-2">
          {entries.map((b) => {
            const p = people.get(b.nomineeProfileId)!;
            const self = p.id === selfProfileId;
            const checked = selected === p.id;
            return (
              <li key={p.id}>
                <label className={cn("flex h-full cursor-pointer flex-col border bg-white p-4 transition-colors", checked ? "border-navy ring-1 ring-navy" : "border-line hover:border-steel", self && "cursor-not-allowed opacity-70")}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="nominee" aria-label={`Vote for ${p.name}`} className="size-4 accent-[var(--color-teal)]" value={p.id} checked={checked} disabled={self} onChange={() => setChoice(p.id)} />
                    <Avatar name={p.name} image={p.photo} className="size-12 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium text-navy">{p.name}</span>
                      <span className="block text-xs text-slate">{p.title}</span>
                    </span>
                    {current === p.id ? <Badge tone="teal">Your vote</Badge> : null}
                  </span>
                  {self ? <span className="mt-3 text-xs text-slate">You can&apos;t vote for yourself.</span> : null}
                  <span className="mt-3 space-y-2 border-t border-line pt-3">
                    {b.reasons.slice(0, 2).map((r, i) => (
                      <span key={i} className="flex gap-2 text-sm leading-relaxed text-graphite"><Quote className="mt-1 size-3.5 shrink-0 text-teal" aria-hidden />{r}</span>
                    ))}
                    {b.reasons.length > 2 ? <span className="block text-xs text-slate">+{b.reasons.length - 2} more nomination{b.reasons.length - 2 === 1 ? "" : "s"}</span> : null}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button disabled={!selected || selected === current} pending={cast.isPending} onClick={() => selected && cast.mutate(selected)}><Vote /> {current ? "Change my vote" : "Cast my vote"}</Button>
        <p className="text-xs text-slate">Demo voting: recorded in this browser only. One vote per employee per award.</p>
      </div>
    </section>
  );
}

function WinnerPanel({ award, winner }: { award: Award; winner?: PeopleProfile }) {
  return (
    <section aria-label="Winner" className="border border-line bg-navy text-white">
      <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
        {winner ? <Avatar name={winner.name} image={winner.photo} className="size-28 text-2xl ring-1 ring-white/30" /> : <span className="flex size-28 items-center justify-center bg-white/10"><Trophy className="size-10" strokeWidth={1.3} /></span>}
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-white/70 uppercase">Winner · {award.title}</p>
          <p className="mt-2 text-3xl font-light">{winner?.name ?? "Winner announced"}</p>
          {winner ? <p className="text-white/75">{winner.title}</p> : null}
          {award.winnerCitation ? <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-white/90">{award.winnerCitation}</p> : null}
          {winner ? <Link href={`/explore/people/${winner.id}`} className="mt-4 inline-block text-sm text-white underline underline-offset-4">View profile</Link> : null}
        </div>
      </div>
    </section>
  );
}

function AnnounceDialog({ award, nominee, onOpenChange }: { award: Award; nominee: PeopleProfile; onOpenChange: (o: boolean) => void }) {
  const [citation, setCitation] = useState("");
  const announce = useAppMutation({ mutationFn: () => repositories.awards.announceWinner(award.id, nominee.id, citation), invalidate: ["explore"], success: `${nominee.name} announced as the winner`, onSuccess: () => onOpenChange(false) });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title={`Announce ${nominee.name} as the winner?`} description="This closes voting and shows the winner on the Awards page and on their profile." />
        <DialogBody className="space-y-4">
          <PersonChip person={nominee} size="md" />
          <FormField label="Citation (optional)" htmlFor="an-citation" hint="One or two sentences shown with the winner.">
            <Textarea id="an-citation" rows={3} value={citation} onChange={(e) => setCitation(e.target.value)} />
          </FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button pending={announce.isPending} onClick={() => announce.mutate()}><Trophy /> Announce winner</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Administrator tools: stage changes, nomination review and anonymous vote totals. */
function ManageAward({ award, people, onEdit }: { award: Award; people: Map<string, PeopleProfile>; onEdit: () => void }) {
  const nominations = useAwardNominations(award.id);
  const tally = useAwardTally(award.id, award.stage === "voting" || award.stage === "announced");
  const [announcing, setAnnouncing] = useState<PeopleProfile | null>(null);
  const stage = useAppMutation({ mutationFn: (to: AwardStage) => repositories.awards.setAwardStage(award.id, to), invalidate: ["explore"], success: "Award updated" });
  const review = useAppMutation({ mutationFn: ({ id, status }: { id: string; status: "approved" | "declined" }) => repositories.awards.reviewNomination(id, status), invalidate: ["explore"], success: "Nomination updated" });
  const list = [...(nominations.data ?? [])].sort((a, b) => a.status.localeCompare(b.status) || b.createdAt.localeCompare(a.createdAt));
  const pending = list.filter((n) => n.status === "pending").length;
  const reviewable = award.stage === "nominations" || award.stage === "voting" || award.stage === "draft";
  const total = (tally.data ?? []).reduce((s, t) => s + t.votes, 0);

  return (
    <section aria-label="Manage award" className="mt-12 border border-line bg-offwhite">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-teal-strong uppercase">Administrators</p>
          <h2 className="text-xl text-navy">Manage this award</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={onEdit}><Pencil /> Edit details</Button>
          {STAGE_ACTIONS[award.stage].map((a) => (
            <Button key={a.to} size="sm" variant={a.to === "archived" || a.to === "draft" ? "ghost" : a.to === "nominations" && award.stage === "voting" ? "secondary" : "primary"} pending={stage.isPending && stage.variables === a.to} onClick={() => stage.mutate(a.to)}>{a.label}</Button>
          ))}
        </div>
      </header>

      <div className="grid gap-px bg-line lg:grid-cols-2">
        <div className="bg-white p-5">
          <p className="mb-3 text-sm font-medium text-navy">Nominations <span className="font-normal text-slate">({list.length}{pending ? `, ${pending} awaiting review` : ""})</span></p>
          {nominations.isPending ? <Skeleton className="h-32" /> : list.length === 0 ? (
            <p className="text-sm text-slate">No nominations yet.</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {list.map((n) => {
                const p = people.get(n.nomineeProfileId);
                return (
                  <li key={n.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {p ? <PersonChip person={p} className="flex-1" /> : <span className="flex-1 text-sm text-slate">Profile not available</span>}
                      <Badge tone={NOMINATION_TONE[n.status]}>{NOMINATION_LABEL[n.status]}</Badge>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-graphite">{n.reason}</p>
                    {reviewable ? (
                      <div className="mt-2 flex gap-2">
                        {n.status !== "approved" ? <Button size="sm" variant="secondary" onClick={() => review.mutate({ id: n.id, status: "approved" })}>Approve</Button> : null}
                        {n.status !== "declined" ? <Button size="sm" variant="ghost" onClick={() => review.mutate({ id: n.id, status: "declined" })}>Decline</Button> : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="bg-white p-5">
          <p className="mb-3 text-sm font-medium text-navy">Votes <span className="font-normal text-slate">(anonymous totals{total ? `, ${total} cast` : ""})</span></p>
          {award.stage !== "voting" && award.stage !== "announced" ? (
            <p className="text-sm text-slate">Totals appear once voting opens.</p>
          ) : tally.isPending ? <Skeleton className="h-32" /> : (
            <ul className="space-y-3">
              {(tally.data ?? []).map((t) => {
                const p = people.get(t.nomineeProfileId);
                const share = total ? Math.round((t.votes / total) * 100) : 0;
                return (
                  <li key={t.nomineeProfileId} className="border border-line p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {p ? <PersonChip person={p} className="flex-1" /> : <span className="flex-1 text-sm text-slate">Nominee</span>}
                      <span className="text-sm text-navy tabular-nums">{t.votes} vote{t.votes === 1 ? "" : "s"}</span>
                      {award.stage === "voting" && p ? <Button size="sm" onClick={() => setAnnouncing(p)}><Trophy /> Announce</Button> : null}
                      {award.winnerProfileId === t.nomineeProfileId ? <Badge tone="amber">Winner</Badge> : null}
                    </div>
                    <div className="mt-2 h-1.5 bg-line-soft" aria-hidden><div className="h-full bg-teal" style={{ width: `${share}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-xs text-slate">Totals are visible to award administrators only. Individual votes are never shown.</p>
        </div>
      </div>
      {announcing ? <AnnounceDialog award={award} nominee={announcing} onOpenChange={(o) => !o && setAnnouncing(null)} /> : null}
    </section>
  );
}

export function AwardDetail({ awardId }: { awardId: string }) {
  const config = useExploreConfig();
  const list = useAwards();
  const peopleQuery = useExplorePeople();
  const people = usePeopleMap();
  const { signedIn, canAwards, userId } = useExploreAccess();
  const nominations = useAwardNominations(awardId);
  const [nominating, setNominating] = useState(false);
  const [editing, setEditing] = useState(false);
  const c = config.data;
  if (!c || list.isPending || peopleQuery.isPending) return <Container className="space-y-4 py-16" role="status" aria-label="Loading"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-80" /></Container>;
  if (!sectionVisible(c, "awards", signedIn)) return <EmployeeGate title={sectionLabel(c, "awards")} />;
  const a = list.data?.find((x) => x.id === awardId);
  if (!a) return <Container className="py-20"><EmptyState icon={AwardIcon} title="Award not available" description="This award does not exist or is not open yet." action={<Button asChild variant="secondary"><Link href="/explore/awards">All awards</Link></Button>} /></Container>;
  const selfProfileId = [...people.values()].find((p) => p.userId && p.userId === userId)?.id;
  const winner = a.winnerProfileId ? people.get(a.winnerProfileId) : undefined;
  const mine = (nominations.data ?? []).filter((n) => n.nominatorUserId === userId);

  return (
    <Container className="py-14">
      <Link href="/explore/awards" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" /> All awards</Link>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2"><StageBadge stage={a.stage} /><span className="text-xs tracking-[0.14em] text-slate uppercase">{a.category}</span></div>
          <h1 className="mt-3 text-4xl leading-[1.1] font-light tracking-[-0.02em] text-navy md:text-5xl">{a.title}</h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-graphite">{a.description}</p>
          {a.criteria.length ? (
            <div className="mt-6">
              <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">What we look for</p>
              <ul className="list-disc space-y-1 pl-5 text-[15px] text-graphite marker:text-teal">{a.criteria.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ) : null}
          {deadline(a) ? <p className="mt-6 text-sm text-slate">{deadline(a)}</p> : null}
        </div>
        <ExploreImage image={a.image} priority className="aspect-[4/3] w-full border border-line" />
      </div>

      {a.stage !== "archived" ? <div className="mt-10"><StageTimeline stage={a.stage} /></div> : <p className="mt-10 bg-offwhite p-3 text-sm text-slate">This award is archived.</p>}

      <div className="mt-10">
        {a.stage === "nominations" ? (
          !signedIn ? (
            <p className="flex items-center gap-2 border border-line bg-offwhite p-4 text-sm text-slate"><Lock className="size-4" aria-hidden /> <span><Link href="/" className="text-teal-strong underline">Sign in as an employee</Link> to nominate a colleague.</span></p>
          ) : (
            <section aria-label="Nomination portal" className="border border-line bg-white p-6">
              <p className="text-[11px] font-semibold tracking-[0.14em] text-teal-strong uppercase">Nomination portal</p>
              <h2 className="mt-1 text-2xl font-light text-navy">Nominate a colleague</h2>
              <p className="mt-1 text-sm text-slate">Tell us who deserves this award and why. You can&apos;t nominate yourself, and every nomination is reviewed before voting opens.</p>
              <Button className="mt-5" onClick={() => setNominating(true)}><Plus /> Nominate a colleague</Button>
              <MyNominations nominations={mine} people={people} />
            </section>
          )
        ) : null}

        {a.stage === "voting" ? (
          signedIn ? <Ballot award={a} people={people} selfProfileId={selfProfileId} /> : (
            <p className="flex items-center gap-2 border border-line bg-offwhite p-4 text-sm text-slate"><Lock className="size-4" aria-hidden /> <span><Link href="/" className="text-teal-strong underline">Sign in as an employee</Link> to vote.</span></p>
          )
        ) : null}

        {a.stage === "announced" ? <WinnerPanel award={a} winner={winner} /> : null}
      </div>

      {canAwards ? <ManageAward award={a} people={people} onEdit={() => setEditing(true)} /> : null}
      {nominating ? <NominateDialog award={a} people={[...people.values()].filter((p) => p.visibleToEmployees)} selfProfileId={selfProfileId} onOpenChange={setNominating} /> : null}
      {editing ? <AwardDialog award={a} onOpenChange={setEditing} /> : null}
    </Container>
  );
}

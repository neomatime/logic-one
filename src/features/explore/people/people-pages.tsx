"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ExternalLink, Lock, Pencil, Plus, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, NoResults } from "@/components/common/states";
import { AdminControls, Container, EmployeeGate, Eyebrow, ImagePicker, PageIntro, Portrait } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge, Skeleton } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation } from "@/hooks/use-data";
import { isValidLinkedInInput, LINKEDIN_ERROR, LINKEDIN_HINT, normaliseLinkedInUrl } from "@/lib/linkedin";
import { sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import type { ImageRef, OrganisationConfig, PeopleProfile } from "@/types/explore";
import { Organogram } from "./organogram";
import { PersonChip, placementOf } from "./org-placement";
import { useAwards, useExploreAccess, useExploreConfig, useExplorePeople } from "../hooks";

const personSchema = z.object({
  name: z.string().trim().min(2, "Enter a name"),
  title: z.string().trim().min(2, "Enter a job title"),
  department: z.string().min(1, "Choose a department"),
  division: z.string().min(1, "Choose a division"),
  expertise: z.string(),
  linkedInUrl: z.string().refine(isValidLinkedInInput, LINKEDIN_ERROR),
  bio: z.string().trim().min(20, "Write a short biography (20+ characters)"),
  isLeader: z.boolean(),
  visibleToEmployees: z.boolean(),
  visibleToPublic: z.boolean(),
  status: z.enum(["draft", "published", "archived"]),
  order: z.coerce.number<string | number>().int().min(1).max(999),
});
type PersonForm = z.input<typeof personSchema>;

function PersonDialog({ config, person, onOpenChange }: { config: OrganisationConfig; person?: PeopleProfile; onOpenChange: (o: boolean) => void }) {
  const [photo, setPhoto] = useState<ImageRef>(person?.photo ?? { kind: "demo", seed: 37, alt: "Profile photograph" });
  const form = useForm<PersonForm, unknown, z.output<typeof personSchema>>({
    resolver: zodResolver(personSchema),
    defaultValues: person
      ? { name: person.name, title: person.title, department: person.department, division: person.division, expertise: person.expertise.join(", "), linkedInUrl: person.linkedInUrl ?? "", bio: person.bio, isLeader: person.isLeader, visibleToEmployees: person.visibleToEmployees, visibleToPublic: person.visibleToPublic, status: person.status, order: person.order }
      : { name: "", title: "", department: "", division: "", expertise: "", linkedInUrl: "", bio: "", isLeader: false, visibleToEmployees: true, visibleToPublic: false, status: "draft", order: 50 },
  });
  const save = useAppMutation({
    mutationFn: (v: z.output<typeof personSchema>) =>
      repositories.explore.savePerson({ ...v, id: person?.id, userId: person?.userId ?? null, expertise: v.expertise.split(",").map((x) => x.trim()).filter(Boolean), linkedInUrl: normaliseLinkedInUrl(v.linkedInUrl), photo: { ...photo, alt: `Photograph of ${v.name}` } }),
    invalidate: ["explore"],
    success: person ? "Profile saved" : "Profile created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={person ? "Edit profile" : "Add profile"} description="Only approved, professional information. Never add private HR records, ratings or personal contact details." />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" htmlFor="pf-name" error={e.name?.message}><Input id="pf-name" {...form.register("name")} /></FormField>
            <FormField label="Job title" htmlFor="pf-title" error={e.title?.message}><Input id="pf-title" {...form.register("title")} /></FormField>
            <FormField label="Department" htmlFor="pf-dept" error={e.department?.message}><Select id="pf-dept" {...form.register("department")}><option value="">Choose</option>{config.departments.map((d) => <option key={d}>{d}</option>)}</Select></FormField>
            <FormField label="Division" htmlFor="pf-div" error={e.division?.message}><Select id="pf-div" {...form.register("division")}><option value="">Choose</option>{config.divisions.map((d) => <option key={d.id}>{d.name}</option>)}</Select></FormField>
            <FormField className="sm:col-span-2" label="Areas of expertise" htmlFor="pf-exp" hint="Separate with commas"><Input id="pf-exp" {...form.register("expertise")} /></FormField>
            <FormField className="sm:col-span-2" label="LinkedIn profile (optional)" htmlFor="pf-linkedin" error={e.linkedInUrl?.message} hint={LINKEDIN_HINT}><Input id="pf-linkedin" inputMode="url" placeholder="linkedin.com/in/" autoComplete="off" {...form.register("linkedInUrl")} /></FormField>
            <FormField className="sm:col-span-2" label="Professional biography" htmlFor="pf-bio" error={e.bio?.message}><Textarea id="pf-bio" rows={4} {...form.register("bio")} /></FormField>
            <div className="sm:col-span-2"><ImagePicker label="Profile photograph" value={photo} onChange={setPhoto} /></div>
            <div className="space-y-2 text-sm sm:col-span-2">
              <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("isLeader")} /> Leadership profile</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("visibleToEmployees")} /> Visible to employees</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("visibleToPublic")} /> Visible to the public</label>
            </div>
            <FormField label="Status" htmlFor="pf-status"><Select id="pf-status" {...form.register("status")}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Select></FormField>
            <FormField label="Display order" htmlFor="pf-order" error={e.order?.message}><Input id="pf-order" type="number" {...form.register("order")} /></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save profile</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MyProfileDialog({ person, onOpenChange }: { person: PeopleProfile; onOpenChange: (o: boolean) => void }) {
  const [bio, setBio] = useState(person.bio);
  const [expertise, setExpertise] = useState(person.expertise.join(", "));
  const [publicVisible, setPublicVisible] = useState(person.visibleToPublic);
  const [linkedIn, setLinkedIn] = useState(person.linkedInUrl ?? "");
  const linkedInValid = isValidLinkedInInput(linkedIn);
  const save = useAppMutation({
    mutationFn: () => repositories.explore.updateMyProfile({ bio: bio.trim(), expertise: expertise.split(",").map((x) => x.trim()).filter(Boolean), visibleToPublic: publicVisible, linkedInUrl: normaliseLinkedInUrl(linkedIn) }),
    invalidate: ["explore"],
    success: "Your profile was updated",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Edit my profile" description="Your name, title and department come from HR records." />
        <DialogBody className="space-y-4">
          <FormField label="Professional biography" htmlFor="my-bio"><Textarea id="my-bio" rows={5} value={bio} onChange={(e) => setBio(e.target.value)} /></FormField>
          <FormField label="Areas of expertise" htmlFor="my-exp" hint="Separate with commas"><Input id="my-exp" value={expertise} onChange={(e) => setExpertise(e.target.value)} /></FormField>
          <FormField label="LinkedIn profile (optional)" htmlFor="my-linkedin" hint={LINKEDIN_HINT} error={linkedInValid ? undefined : LINKEDIN_ERROR}><Input id="my-linkedin" inputMode="url" placeholder="linkedin.com/in/" autoComplete="off" value={linkedIn} onChange={(e) => setLinkedIn(e.target.value)} /></FormField>
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={publicVisible} onCheckedChange={(v) => setPublicVisible(v === true)} className="mt-0.5" /> Show my profile on the public website (colleagues can always see it)</label>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={bio.trim().length < 10 || !linkedInValid} pending={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PersonCard({ p, admin, onEdit }: { p: PeopleProfile; admin: boolean; onEdit: () => void }) {
  const status = useAppMutation({ mutationFn: (s: PeopleProfile["status"]) => repositories.explore.setPersonStatus(p.id, s), invalidate: ["explore"], success: "Profile updated" });
  return (
    <li className="group">
      <Link href={`/explore/people/${p.id}`} className="block">
        <Portrait name={p.name} image={p.photo} className="transition-opacity duration-200 group-hover:opacity-90" />
        <p className="mt-3 text-[15px] text-navy group-hover:text-teal-strong">{p.name}</p>
        <p className="text-sm text-slate">{p.title}</p>
        <p className="text-xs text-slate">{p.department}</p>
      </Link>
      {admin ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <AdminControls status={p.status} label={p.name} onEdit={onEdit} onStatus={(s) => status.mutate(s as PeopleProfile["status"])} />
          {!p.visibleToPublic ? <Badge tone="info"><Lock className="size-3" /> Employees only</Badge> : null}
        </div>
      ) : null}
    </li>
  );
}

export function PeopleDirectory() {
  const config = useExploreConfig();
  const people = useExplorePeople();
  const { signedIn, canContent } = useExploreAccess();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [division, setDivision] = useState("");
  const [status, setStatus] = useState("published");
  const [editing, setEditing] = useState<{ person?: PeopleProfile } | null>(null);
  const c = config.data;
  if (!c) return <Container className="py-16"><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "people", signedIn)) return <EmployeeGate title="Our People" />;

  const all = people.data ?? [];
  const rows = all.filter(
    (p) =>
      (!canContent || !status || p.status === status) &&
      (!department || p.department === department) &&
      (!division || p.division === division) &&
      (!query || `${p.name} ${p.title} ${p.expertise.join(" ")}`.toLowerCase().includes(query.toLowerCase())),
  );
  const leaders = rows.filter((p) => p.isLeader).sort((a, b) => a.order - b.order);
  const others = rows.filter((p) => !p.isLeader).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

  return (
    <>
      <PageIntro eyebrow="Our people" title={`The people of ${c.shortName}`} description="Consultants, engineers, designers and specialists who share a commitment to doing excellent work.">
        {canContent ? <Button className="mt-6" onClick={() => setEditing({})}><Plus /> Add profile</Button> : null}
      </PageIntro>
      {c.structure && !c.structure.hidden ? <Organogram config={c} structure={c.structure} people={all.filter((p) => p.status === "published")} /> : null}
      <Container>
        <div className="mt-14"><Eyebrow>Directory</Eyebrow></div>
        <div className="flex flex-col gap-3 border-y border-line py-4 md:flex-row">
          <SearchField className="md:w-80" value={query} onChange={setQuery} label="Search people" placeholder="Search by name, role or expertise..." />
          <Select aria-label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="md:w-52"><option value="">All departments</option>{c.departments.map((d) => <option key={d}>{d}</option>)}</Select>
          <Select aria-label="Division" value={division} onChange={(e) => setDivision(e.target.value)} className="md:w-56"><option value="">All divisions</option>{c.divisions.map((d) => <option key={d.id}>{d.name}</option>)}</Select>
          {canContent ? <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="md:w-40"><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></Select> : null}
        </div>

        {people.isPending ? (
          <div className="grid gap-6 py-10 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Loading">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>
        ) : rows.length === 0 ? (
          all.length ? <NoResults className="py-16" onReset={() => { setQuery(""); setDepartment(""); setDivision(""); }} /> : <EmptyState icon={Users} title="No profiles yet" />
        ) : (
          <>
            {leaders.length ? (
              <section aria-label="Leadership" className="py-12">
                <Eyebrow>Leadership</Eyebrow>
                <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{leaders.map((p) => <PersonCard key={p.id} p={p} admin={canContent} onEdit={() => setEditing({ person: p })} />)}</ul>
              </section>
            ) : null}
            {others.length ? (
              <section aria-label="Team" className="border-t border-line py-12">
                <Eyebrow>Our team</Eyebrow>
                <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{others.map((p) => <PersonCard key={p.id} p={p} admin={canContent} onEdit={() => setEditing({ person: p })} />)}</ul>
              </section>
            ) : null}
          </>
        )}
      </Container>
      {editing ? <PersonDialog config={c} person={editing.person} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </>
  );
}

export function PersonDetail({ profileId }: { profileId: string }) {
  const config = useExploreConfig();
  const people = useExplorePeople();
  const awards = useAwards();
  const { signedIn, canContent, userId } = useExploreAccess();
  const [editing, setEditing] = useState<"admin" | "self" | null>(null);
  const c = config.data;
  if (!c || people.isPending) return <Container className="grid gap-10 py-16 md:grid-cols-[320px_1fr]" role="status" aria-label="Loading"><Skeleton className="aspect-[4/5]" /><Skeleton className="h-64" /></Container>;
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
  // Placement comes from the organogram; only profiles visible to this viewer are shown.
  const visible = new Map((people.data ?? []).filter((x) => x.status === "published").map((x) => [x.id, x]));
  const placement = c.structure && !c.structure.hidden ? placementOf(c.structure, p.id) : null;
  const manager = placement?.reportsToId ? visible.get(placement.reportsToId) : undefined;
  const team = (placement?.teamIds ?? []).map((id) => visible.get(id)).filter((x): x is PeopleProfile => Boolean(x));
  return (
    <Container className="py-14">
      <Link href="/explore/people" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" /> Our People</Link>
      <div className="mt-8 grid gap-12 md:grid-cols-[320px_1fr]">
        <Portrait name={p.name} image={p.photo} />
        <div>
          <Eyebrow>{p.isLeader ? "Leadership" : p.department}</Eyebrow>
          <h1 className="text-4xl font-light tracking-[-0.02em] text-navy">{p.name}</h1>
          <p className="mt-2 text-lg text-slate">{p.title}</p>
          <dl className="mt-6 grid max-w-md grid-cols-[8rem_1fr] gap-y-2 text-sm">
            <dt className="text-slate">Department</dt><dd className="text-graphite">{p.department}</dd>
            <dt className="text-slate">Division</dt><dd className="text-graphite">{p.division}</dd>
          </dl>
          {p.linkedInUrl ? (
            <Button asChild variant="secondary" size="sm" className="mt-5">
              <a href={p.linkedInUrl} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} on LinkedIn (opens in a new tab)`}>LinkedIn profile <ExternalLink /></a>
            </Button>
          ) : null}
          {placement ? (
            <section aria-label="In the organisation" className="mt-8 max-w-2xl border border-line">
              <div className="grid gap-px bg-line sm:grid-cols-2">
                <div className="bg-white p-4">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">Role in the organisation</p>
                  {placement.roleId ? <Link href={`/explore/people/roles/${placement.roleId}`} className="mt-1.5 block text-[15px] text-navy hover:text-teal-strong hover:underline">{placement.role}</Link> : <p className="mt-1.5 text-[15px] text-navy">{placement.role === "Team member" ? p.title : placement.role}</p>}
                  <p className="text-sm text-slate">{placement.unit}</p>
                </div>
                <div className="bg-white p-4">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">Reports to</p>
                  {manager ? <PersonChip className="mt-2" person={manager} /> : <p className="mt-1.5 text-sm text-slate">{placement.unit === "Group" ? "Board of Directors" : "Group executive"}</p>}
                </div>
              </div>
              {team.length ? (
                <div className="border-t border-line bg-white p-4">
                  <p className="mb-3 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">{placement.teamLabel} ({team.length})</p>
                  <ul aria-label={placement.teamLabel} className="grid gap-3 sm:grid-cols-2">{team.map((t) => <li key={t.id}><PersonChip person={t} /></li>)}</ul>
                </div>
              ) : null}
              <div className="border-t border-line bg-offwhite px-4 py-2.5"><Link href="/explore/people#org-structure-title" className="text-sm text-teal-strong hover:underline">View the organisation structure</Link></div>
            </section>
          ) : null}
          <p className="mt-8 max-w-2xl text-[17px] leading-relaxed text-graphite">{p.bio}</p>
          {(() => {
            const won = (awards.data ?? []).filter((a) => a.stage === "announced" && a.winnerProfileId === p.id);
            return won.length ? (
              <section aria-label="Awards" className="mt-8">
                <p className="mb-2 text-xs font-medium tracking-[0.2em] text-slate uppercase">Awards</p>
                <ul className="flex flex-wrap gap-2">
                  {won.map((a) => (
                    <li key={a.id}>
                      <Link href={`/explore/awards/${a.id}`} className="inline-flex items-center gap-2 border border-line bg-white px-3 py-2 text-sm text-navy hover:border-steel">
                        <Trophy className="size-4 text-teal" aria-hidden /> {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null;
          })()}
          {p.expertise.length ? (
            <div className="mt-8">
              <p className="mb-2 text-xs font-medium tracking-[0.2em] text-slate uppercase">Expertise</p>
              <ul className="flex flex-wrap gap-2">{p.expertise.map((x) => <li key={x}><Badge tone="teal">{x}</Badge></li>)}</ul>
            </div>
          ) : null}
          {isMe || canContent ? (
            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
              <span className="text-xs text-slate">Visible to {p.visibleToPublic ? "the public and employees" : "employees only"}.</span>
              {isMe ? <Button size="sm" variant="secondary" onClick={() => setEditing("self")}><Pencil /> Edit my profile</Button> : null}
              {canContent ? <Button size="sm" variant="secondary" onClick={() => setEditing("admin")}><Pencil /> Edit (admin)</Button> : null}
            </div>
          ) : null}
        </div>
      </div>
      {editing === "self" ? <MyProfileDialog person={p} onOpenChange={(o) => !o && setEditing(null)} /> : null}
      {editing === "admin" ? <PersonDialog config={c} person={p} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </Container>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Briefcase, CalendarDays, CheckCircle2, ExternalLink, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, NoResults } from "@/components/common/states";
import { AdminControls, AudienceBadge, Container, EmployeeGate, Eyebrow, PageIntro } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge, Skeleton } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { dueStatus, formatDate } from "@/lib/dates";
import { sectionLabel, sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import type { OrganisationConfig, Vacancy } from "@/types/explore";
import { useExploreAccess, useExploreConfig, useExploreVacancies } from "../hooks";

const TYPES: Vacancy["employmentType"][] = ["Permanent", "Fixed-term contract", "Internship", "Graduate programme"];
const ARRANGEMENTS: Vacancy["workingArrangement"][] = ["On-site", "Hybrid", "Remote"];

const vacancySchema = z.object({
  title: z.string().trim().min(3, "Enter the role title"),
  department: z.string().min(1, "Choose a department"),
  division: z.string().min(1, "Choose a division"),
  location: z.string().min(1, "Choose a location"),
  employmentType: z.enum(["Permanent", "Fixed-term contract", "Internship", "Graduate programme"]),
  workingArrangement: z.enum(["On-site", "Hybrid", "Remote"]),
  deadline: z.string().min(1, "Set an application deadline"),
  summary: z.string().trim().min(20, "Write a short summary"),
  responsibilities: z.string().trim().min(5, "List at least one responsibility"),
  requirements: z.string().trim().min(5, "List at least one requirement"),
  applyUrl: z.string().refine((v) => !v || /^https:\/\//.test(v), "Use an https:// link"),
  audience: z.enum(["public", "employees"]),
  status: z.enum(["draft", "published", "closed", "archived"]),
});
type VacancyForm = z.infer<typeof vacancySchema>;

const lines = (text: string) => text.split("\n").map((l) => l.replace(/^[-•]\s*/, "").trim()).filter(Boolean);

function VacancyDialog({ config, vacancy, onOpenChange }: { config: OrganisationConfig; vacancy?: Vacancy; onOpenChange: (o: boolean) => void }) {
  const form = useForm<VacancyForm>({
    resolver: zodResolver(vacancySchema),
    defaultValues: vacancy
      ? { title: vacancy.title, department: vacancy.department, division: vacancy.division, location: vacancy.location, employmentType: vacancy.employmentType, workingArrangement: vacancy.workingArrangement, deadline: formatDate(vacancy.deadline, "yyyy-MM-dd"), summary: vacancy.summary, responsibilities: vacancy.responsibilities.join("\n"), requirements: vacancy.requirements.join("\n"), applyUrl: vacancy.applyUrl ?? "", audience: vacancy.audience, status: vacancy.status }
      : { title: "", department: "", division: "", location: "", employmentType: "Permanent", workingArrangement: "Hybrid", deadline: "", summary: "", responsibilities: "", requirements: "", applyUrl: "", audience: "public", status: "draft" },
  });
  const save = useAppMutation({
    mutationFn: (v: VacancyForm) =>
      repositories.explore.saveVacancy({ ...v, id: vacancy?.id, deadline: new Date(`${v.deadline}T17:00:00`).toISOString(), responsibilities: lines(v.responsibilities), requirements: lines(v.requirements), applyUrl: v.applyUrl || null, publishedAt: v.status === "published" ? (vacancy?.publishedAt ?? new Date().toISOString()) : (vacancy?.publishedAt ?? null) }),
    invalidate: ["explore"],
    success: vacancy ? "Vacancy saved" : "Vacancy created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(94dvh,900px)]">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={vacancy ? "Edit vacancy" : "New vacancy"} />
          <DialogBody className="grid gap-4 sm:grid-cols-3">
            <FormField className="sm:col-span-3" label="Role title" htmlFor="vc-title" error={e.title?.message}><Input id="vc-title" {...form.register("title")} /></FormField>
            <FormField label="Department" htmlFor="vc-dept" error={e.department?.message}><Select id="vc-dept" {...form.register("department")}><option value="">Choose</option>{config.departments.map((d) => <option key={d}>{d}</option>)}</Select></FormField>
            <FormField label="Division" htmlFor="vc-div" error={e.division?.message}><Select id="vc-div" {...form.register("division")}><option value="">Choose</option>{config.divisions.map((d) => <option key={d.id}>{d.name}</option>)}</Select></FormField>
            <FormField label="Location" htmlFor="vc-loc" error={e.location?.message}><Select id="vc-loc" {...form.register("location")}><option value="">Choose</option>{config.locations.map((l) => <option key={l}>{l}</option>)}</Select></FormField>
            <FormField label="Employment type" htmlFor="vc-type"><Select id="vc-type" {...form.register("employmentType")}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select></FormField>
            <FormField label="Working arrangement" htmlFor="vc-arr"><Select id="vc-arr" {...form.register("workingArrangement")}>{ARRANGEMENTS.map((t) => <option key={t}>{t}</option>)}</Select></FormField>
            <FormField label="Application deadline" htmlFor="vc-deadline" error={e.deadline?.message}><Input id="vc-deadline" type="date" {...form.register("deadline")} /></FormField>
            <FormField className="sm:col-span-3" label="Summary" htmlFor="vc-summary" error={e.summary?.message}><Textarea id="vc-summary" rows={2} {...form.register("summary")} /></FormField>
            <FormField className="sm:col-span-3 lg:col-span-1" label="Responsibilities (one per line)" htmlFor="vc-resp" error={e.responsibilities?.message}><Textarea id="vc-resp" rows={5} {...form.register("responsibilities")} /></FormField>
            <FormField className="sm:col-span-3 lg:col-span-2" label="Requirements (one per line)" htmlFor="vc-req" error={e.requirements?.message}><Textarea id="vc-req" rows={5} {...form.register("requirements")} /></FormField>
            <FormField className="sm:col-span-3" label="External application link (optional)" htmlFor="vc-url" error={e.applyUrl?.message} hint="Leave empty to use the demo application form."><Input id="vc-url" placeholder="https://" {...form.register("applyUrl")} /></FormField>
            <FormField label="Audience" htmlFor="vc-aud"><Select id="vc-aud" {...form.register("audience")}><option value="public">Public</option><option value="employees">Internal (employees only)</option></Select></FormField>
            <FormField label="Status" htmlFor="vc-status"><Select id="vc-status" {...form.register("status")}><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option><option value="archived">Archived</option></Select></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save vacancy</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CareersPage() {
  const config = useExploreConfig();
  const vacancies = useExploreVacancies();
  const { signedIn, canCareers } = useExploreAccess();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [location, setLocation] = useState("");
  const [type, setType] = useState("");
  const [arrangement, setArrangement] = useState("");
  const [status, setStatus] = useState(canCareers ? "" : "published");
  const [editing, setEditing] = useState<{ vacancy?: Vacancy } | null>(null);
  const c = config.data;
  if (!c) return <Container className="py-16"><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "careers", signedIn)) return <EmployeeGate title={sectionLabel(c, "careers")} />;
  const all = vacancies.data ?? [];
  const rows = all
    .filter((v) => (!status || v.status === status) && (!canCareers || status || v.status !== "archived"))
    .filter((v) => (!department || v.department === department) && (!location || v.location === location) && (!type || v.employmentType === type) && (!arrangement || v.workingArrangement === arrangement) && (!query || `${v.title} ${v.summary}`.toLowerCase().includes(query.toLowerCase())))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const reset = () => { setQuery(""); setDepartment(""); setLocation(""); setType(""); setArrangement(""); };

  return (
    <>
      <PageIntro eyebrow="Careers" title={sectionLabel(c, "careers")} description={`Do the best work of your career with people who care about craft. ${c.shortName} hires for curiosity, ownership and partnership.`}>
        {canCareers ? <Button className="mt-6" onClick={() => setEditing({})}><Plus /> New vacancy</Button> : null}
      </PageIntro>
      <Container>
        <div className="grid gap-3 border-y border-line py-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <SearchField className="sm:col-span-2 lg:col-span-1" value={query} onChange={setQuery} label="Search vacancies" placeholder="Search roles..." />
          <Select aria-label="Department" value={department} onChange={(e) => setDepartment(e.target.value)}><option value="">All departments</option>{c.departments.map((d) => <option key={d}>{d}</option>)}</Select>
          <Select aria-label="Location" value={location} onChange={(e) => setLocation(e.target.value)}><option value="">All locations</option>{c.locations.map((l) => <option key={l}>{l}</option>)}</Select>
          <Select aria-label="Employment type" value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select>
          <Select aria-label="Working arrangement" value={arrangement} onChange={(e) => setArrangement(e.target.value)}><option value="">Any arrangement</option>{ARRANGEMENTS.map((t) => <option key={t}>{t}</option>)}</Select>
        </div>
        {canCareers ? (
          <div className="flex items-center gap-3 py-3 text-sm">
            <span className="text-slate">Admin view:</span>
            <Select aria-label="Vacancy status" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Active (not archived)</option><option value="published">Published</option><option value="draft">Draft</option><option value="closed">Closed</option><option value="archived">Archived</option></Select>
          </div>
        ) : null}
        <section aria-label="Vacancies" className="py-6">
          {vacancies.isPending ? (
            <div className="space-y-3" role="status" aria-label="Loading">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
          ) : rows.length === 0 ? (
            all.length ? <NoResults onReset={reset} /> : <EmptyState icon={Briefcase} title="No open roles right now" description="New opportunities are posted here first." />
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {rows.map((v) => (
                <VacancyRow key={v.id} vacancy={v} admin={canCareers} onEdit={() => setEditing({ vacancy: v })} />
              ))}
            </ul>
          )}
        </section>
      </Container>
      {editing ? <VacancyDialog config={c} vacancy={editing.vacancy} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </>
  );
}

function VacancyRow({ vacancy: v, admin, onEdit }: { vacancy: Vacancy; admin: boolean; onEdit: () => void }) {
  const status = useAppMutation({ mutationFn: (s: Vacancy["status"]) => repositories.explore.setVacancyStatus(v.id, s), invalidate: ["explore"], success: "Vacancy updated" });
  const due = dueStatus(v.deadline);
  return (
    <li className="flex flex-col gap-3 py-5 md:flex-row md:items-center">
      <Link href={`/explore/careers/${v.id}`} className="group flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:items-center md:gap-6">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-lg text-navy group-hover:text-teal-strong">{v.title} <AudienceBadge audience={v.audience} /></span>
          <span className="block text-sm text-slate">{v.department} · {v.division}</span>
        </span>
        <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate">
          <span className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{v.location}</span>
          <span>{v.workingArrangement}</span>
          <Badge>{v.employmentType}</Badge>
          <span className={due.tone === "overdue" ? "text-danger-fg" : undefined}>{due.tone === "overdue" ? "Closed for applications" : `Apply by ${formatDate(v.deadline)}`}</span>
        </span>
        <ArrowRight className="hidden size-5 text-teal md:block" aria-hidden />
      </Link>
      {admin ? <AdminControls status={v.status} closable label={v.title} onEdit={onEdit} onStatus={(s) => status.mutate(s)} /> : null}
    </li>
  );
}

const applicationSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name"),
  email: z.email("Enter a valid email address"),
  motivation: z.string().trim().min(30, "Tell us briefly why this role (30+ characters)"),
});

function ApplyDialog({ vacancy, onOpenChange }: { vacancy: Vacancy; onOpenChange: (o: boolean) => void }) {
  const [done, setDone] = useState(false);
  const form = useForm<z.infer<typeof applicationSchema>>({ resolver: zodResolver(applicationSchema), defaultValues: { name: "", email: "", motivation: "" } });
  const apply = useAppMutation({ mutationFn: (v: z.infer<typeof applicationSchema>) => repositories.explore.applyToVacancy(vacancy.id, v), invalidate: ["explore"], onSuccess: () => setDone(true) });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        {done ? (
          <>
            <DialogHeader title="Application received" />
            <DialogBody className="space-y-3 text-center">
              <CheckCircle2 className="mx-auto size-10 text-teal" strokeWidth={1.4} />
              <p className="text-sm text-graphite">Thank you for applying for {vacancy.title}.</p>
              <p className="text-xs text-slate">Demo application: stored only in this browser. No email has been sent and no applicant tracking system is connected yet.</p>
            </DialogBody>
            <DialogFooter><Button onClick={() => onOpenChange(false)}>Close</Button></DialogFooter>
          </>
        ) : (
          <form onSubmit={form.handleSubmit((v) => apply.mutate(v))} noValidate>
            <DialogHeader title={`Apply: ${vacancy.title}`} description="Demo application form. Do not enter real personal information." />
            <DialogBody className="space-y-4">
              <FormField label="Full name" htmlFor="ap-name" error={e.name?.message}><Input id="ap-name" autoComplete="off" {...form.register("name")} /></FormField>
              <FormField label="Email" htmlFor="ap-email" error={e.email?.message}><Input id="ap-email" type="email" autoComplete="off" {...form.register("email")} /></FormField>
              <FormField label="Why this role?" htmlFor="ap-motivation" error={e.motivation?.message}><Textarea id="ap-motivation" rows={5} {...form.register("motivation")} /></FormField>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" pending={apply.isPending}>Submit application</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function VacancyDetail({ jobId }: { jobId: string }) {
  const config = useExploreConfig();
  const vacancies = useExploreVacancies();
  const { signedIn, canCareers } = useExploreAccess();
  const [applying, setApplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const c = config.data;
  if (!c || vacancies.isPending) return <Container className="space-y-4 py-16" role="status" aria-label="Loading"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "careers", signedIn)) return <EmployeeGate title={sectionLabel(c, "careers")} />;
  const v = vacancies.data?.find((x) => x.id === jobId);
  if (!v) return <Container className="py-20"><EmptyState title="Vacancy not available" description="This role has closed or is not visible to you." action={<Button asChild variant="secondary"><Link href="/explore/careers">All vacancies</Link></Button>} /></Container>;
  const open = v.status === "published" && new Date(v.deadline) >= new Date();
  const externalUrl = v.applyUrl || c.careers.externalApplyUrl;
  return (
    <Container className="py-14">
      <Link href="/explore/careers" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" /> All vacancies</Link>
      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_320px]">
        <article>
          <Eyebrow>{v.department}</Eyebrow>
          <h1 className="flex flex-wrap items-center gap-3 text-4xl font-light tracking-[-0.02em] text-navy">{v.title} <AudienceBadge audience={v.audience} /></h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-graphite">{v.summary}</p>
          <h2 className="mt-10 text-xl font-light text-navy">Responsibilities</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] text-graphite">{v.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul>
          <h2 className="mt-8 text-xl font-light text-navy">Requirements</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] text-graphite">{v.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
        </article>
        <aside className="h-fit border border-line p-6 lg:sticky lg:top-24">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-slate">Location</dt><dd className="flex items-center gap-1.5 text-navy"><MapPin className="size-4" aria-hidden />{v.location}</dd></div>
            <div><dt className="text-slate">Working arrangement</dt><dd className="text-navy">{v.workingArrangement}</dd></div>
            <div><dt className="text-slate">Employment type</dt><dd className="text-navy">{v.employmentType}</dd></div>
            <div><dt className="text-slate">Division</dt><dd className="text-navy">{v.division}</dd></div>
            <div><dt className="text-slate">Apply by</dt><dd className="flex items-center gap-1.5 text-navy"><CalendarDays className="size-4" aria-hidden />{formatDate(v.deadline)}</dd></div>
          </dl>
          {open ? (
            externalUrl ? (
              <Button asChild className="mt-6 w-full"><a href={externalUrl} target="_blank" rel="noreferrer noopener">Apply <ExternalLink /></a></Button>
            ) : (
              <Button className="mt-6 w-full" onClick={() => setApplying(true)}>Apply</Button>
            )
          ) : (
            <p className="mt-6 bg-offwhite p-3 text-sm text-slate">Applications for this role are closed.</p>
          )}
          {canCareers ? <Button variant="secondary" className="mt-3 w-full" onClick={() => setEditing(true)}>Edit vacancy</Button> : null}
        </aside>
      </div>
      {applying ? <ApplyDialog vacancy={v} onOpenChange={setApplying} /> : null}
      {editing ? <VacancyDialog config={c} vacancy={v} onOpenChange={setEditing} /> : null}
    </Container>
  );
}

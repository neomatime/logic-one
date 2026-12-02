"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FileText, Lock, Paperclip, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { formatBytes } from "@/lib/utils";
import type { AchievementCategory, DevelopmentArea, EvidenceFile, JourneyItem, JourneyItemType, JourneyProfile, JourneySharing, PortfolioEntry, User, WorkAchievement } from "@/types/domain";
import { CATEGORY_LABEL, CATEGORY_ORDER, SKILL_BASIS_LABEL, SKILL_LEVELS } from "../services/journey-model";

const j = repositories.journey;
const toInput = (iso?: string | null) => (iso ? formatDate(iso, "yyyy-MM-dd") : "");
const fromInput = (v: string) => new Date(`${v}T12:00:00`).toISOString();
const dateField = z.string().min(1, "Choose a date");

function Shell({ title, description, onOpenChange, children, onSubmit, pending, submitLabel = "Save", size }: { title: string; description?: string; onOpenChange: (o: boolean) => void; children: React.ReactNode; onSubmit: () => void; pending: boolean; submitLabel?: string; size?: "md" | "lg" }) {
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size={size}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="contents"
        >
          <DialogHeader title={title} description={description} />
          <DialogBody className="space-y-4">{children}</DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={pending}>{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Vision ------------------------------------------------------------------------------------ */

export function VisionDialog({ profile, onOpenChange }: { profile: JourneyProfile; onOpenChange: (o: boolean) => void }) {
  const form = useForm({ resolver: zodResolver(z.object({ vision: z.string().trim().min(20, "Write at least a sentence or two").max(600, "Keep it under 600 characters") })), defaultValues: { vision: profile.vision } });
  const save = useAppMutation({ mutationFn: (v: { vision: string }) => j.updateProfile({ vision: v.vision.trim() }), invalidate: ["journey"], success: "Career vision saved", onSuccess: () => onOpenChange(false) });
  return (
    <Shell title={profile.vision ? "Update your career vision" : "Write your career vision"} description="Where you want your career to go, in your own words. Private unless you choose to share it." onOpenChange={onOpenChange} onSubmit={form.handleSubmit((v) => save.mutate(v))} pending={save.isPending}>
      <FormField label="My career vision" htmlFor="jv-vision" error={form.formState.errors.vision?.message}>
        <Textarea id="jv-vision" rows={5} {...form.register("vision")} />
      </FormField>
    </Shell>
  );
}

/* Roadmap ----------------------------------------------------------------------------------- */

const roadmapSchema = z.object({
  roadmapSummary: z.string().trim().max(400, "Keep it under 400 characters"),
  roleTitle: z.string().trim().max(80),
  roleDepartment: z.string().trim().max(60),
  roleDate: z.string(),
  mentorUserId: z.string(),
});

export function RoadmapDialog({ profile, users, onOpenChange, focus }: { profile: JourneyProfile; users: User[]; onOpenChange: (o: boolean) => void; focus?: "role" }) {
  const form = useForm<z.infer<typeof roadmapSchema>>({
    resolver: zodResolver(roadmapSchema),
    defaultValues: { roadmapSummary: profile.roadmapSummary, roleTitle: profile.nextRole?.title ?? "", roleDepartment: profile.nextRole?.department ?? "", roleDate: toInput(profile.nextRole?.targetDate), mentorUserId: profile.mentorUserId ?? "" },
  });
  const save = useAppMutation({
    mutationFn: (v: z.infer<typeof roadmapSchema>) =>
      j.updateProfile({
        roadmapSummary: v.roadmapSummary.trim(),
        nextRole: v.roleTitle.trim() ? { title: v.roleTitle.trim(), department: v.roleDepartment.trim() || null, targetDate: v.roleDate ? fromInput(v.roleDate) : null } : null,
        mentorUserId: v.mentorUserId || null,
      }),
    invalidate: ["journey"],
    success: "Career roadmap saved",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Shell title={focus === "role" ? "Edit my next role" : "Update my roadmap"} description="Your plan, your aspiration. A target role is not a promise of promotion." onOpenChange={onOpenChange} onSubmit={form.handleSubmit((v) => save.mutate(v))} pending={save.isPending}>
      {focus !== "role" ? (
        <FormField label="Roadmap summary" htmlFor="jr-summary" error={e.roadmapSummary?.message}><Textarea id="jr-summary" rows={3} {...form.register("roadmapSummary")} /></FormField>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Next role I'm working towards" htmlFor="jr-role" hint="Leave empty if you haven't chosen one" className="sm:col-span-2"><Input id="jr-role" {...form.register("roleTitle")} /></FormField>
        <FormField label="Department (optional)" htmlFor="jr-dept"><Input id="jr-dept" {...form.register("roleDepartment")} /></FormField>
        <FormField label="Target date (optional)" htmlFor="jr-date"><Input id="jr-date" type="date" {...form.register("roleDate")} /></FormField>
      </div>
      {focus !== "role" ? (
        <FormField label="Mentor (optional)" htmlFor="jr-mentor" hint="A colleague who supports your development">
          <Select id="jr-mentor" {...form.register("mentorUserId")}>
            <option value="">No mentor</option>
            {users.filter((u) => u.id !== profile.userId && u.status === "active").map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName} — {u.jobTitle}</option>)}
          </Select>
        </FormField>
      ) : null}
    </Shell>
  );
}

/* Sharing ----------------------------------------------------------------------------------- */

const SHARE_ROWS: { key: keyof JourneySharing; label: string; hint: string }[] = [
  { key: "vision", label: "My career vision", hint: "Your vision statement" },
  { key: "roadmap", label: "My career roadmap", hint: "Next role, milestones and development areas" },
  { key: "portfolio", label: "My portfolio", hint: "Projects and contributions" },
  { key: "achievements", label: "Achievements I recorded", hint: "Organisation records such as KPIs and awards follow normal permissions" },
];

export function SharingDialog({ profile, managerName, onOpenChange }: { profile: JourneyProfile; managerName: string | null; onOpenChange: (o: boolean) => void }) {
  const [sharing, setSharing] = useState<JourneySharing>(profile.sharing);
  const save = useAppMutation({ mutationFn: () => j.updateProfile({ sharing }), invalidate: ["journey"], success: "Sharing updated", onSuccess: () => onOpenChange(false) });
  return (
    <Shell title="What my manager can see" description={managerName ? `Choose what ${managerName} can see. Everything else stays private to you.` : "You don't have a manager on record, so nothing is shared."} onOpenChange={onOpenChange} onSubmit={() => save.mutate(undefined)} pending={save.isPending}>
      <ul className="divide-y divide-line border border-line">
        {SHARE_ROWS.map((r) => (
          <li key={r.key}>
            <label className="flex cursor-pointer items-start gap-3 p-3">
              <Checkbox checked={sharing[r.key]} disabled={!managerName} onCheckedChange={(v) => setSharing((s) => ({ ...s, [r.key]: v === true }))} className="mt-0.5" aria-label={`Share ${r.label.toLowerCase()}`} />
              <span><span className="block text-sm text-navy">{r.label}</span><span className="block text-xs text-slate">{r.hint}</span></span>
            </label>
          </li>
        ))}
      </ul>
      <p className="flex items-start gap-2 text-xs text-slate"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />My Journey never becomes a performance score. Sharing helps your manager support your growth.</p>
    </Shell>
  );
}

/* Milestones, focus and personal milestones ------------------------------------------------------ */

const ITEM_COPY: Record<JourneyItemType, { add: string; edit: string; description: string; date: string }> = {
  milestone: { add: "Add a roadmap milestone", edit: "Edit milestone", description: "A step on the way to your career goal.", date: "Target date" },
  focus: { add: "Add a development priority", edit: "Edit development priority", description: "Something you're focusing on for your growth right now — not an operational task.", date: "Target date" },
  personal: { add: "Add a milestone", edit: "Edit milestone", description: "A professional moment worth remembering on your timeline.", date: "Date" },
};

const itemSchema = z.object({ title: z.string().trim().min(3, "Give it a title").max(140), description: z.string().trim().max(400), targetDate: dateField, status: z.enum(["planned", "in-progress", "completed"]) });

export function ItemDialog({ type, item, onOpenChange }: { type: JourneyItemType; item?: JourneyItem; onOpenChange: (o: boolean) => void }) {
  const copy = ITEM_COPY[type];
  const form = useForm<z.infer<typeof itemSchema>>({
    resolver: zodResolver(itemSchema),
    defaultValues: { title: item?.title ?? "", description: item?.description ?? "", targetDate: toInput(item?.targetDate) || (type === "personal" ? toInput(new Date().toISOString()) : ""), status: item?.status ?? (type === "personal" ? "completed" : "planned") },
  });
  const save = useAppMutation({
    mutationFn: (v: z.infer<typeof itemSchema>) => j.saveItem({ id: item?.id, type, title: v.title.trim(), description: v.description.trim() || null, targetDate: fromInput(v.targetDate), status: v.status, completedAt: v.status === "completed" ? (item?.completedAt ?? (type === "personal" ? fromInput(v.targetDate) : null)) : null }),
    invalidate: ["journey"],
    success: item ? "Saved" : "Added",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Shell title={item ? copy.edit : copy.add} description={copy.description} onOpenChange={onOpenChange} onSubmit={form.handleSubmit((v) => save.mutate(v))} pending={save.isPending}>
      <FormField label="Title" htmlFor="ji-title" error={e.title?.message}><Input id="ji-title" {...form.register("title")} /></FormField>
      <FormField label="Details (optional)" htmlFor="ji-desc" error={e.description?.message}><Textarea id="ji-desc" rows={3} {...form.register("description")} /></FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={copy.date} htmlFor="ji-date" error={e.targetDate?.message}><Input id="ji-date" type="date" {...form.register("targetDate")} /></FormField>
        {type !== "personal" ? (
          <FormField label="Status" htmlFor="ji-status">
            <Select id="ji-status" {...form.register("status")}><option value="planned">Planned</option><option value="in-progress">In progress</option><option value="completed">Completed</option></Select>
          </FormField>
        ) : null}
      </div>
    </Shell>
  );
}

/* Development areas ------------------------------------------------------------------------- */

const areaSchema = z.object({ skill: z.string().trim().min(2, "Name the skill").max(80), currentLevel: z.string(), targetLevel: z.string(), evidence: z.string().trim().max(300) });

export function AreaDialog({ area, onOpenChange }: { area?: DevelopmentArea; onOpenChange: (o: boolean) => void }) {
  const form = useForm<z.infer<typeof areaSchema>>({
    resolver: zodResolver(areaSchema.refine((v) => Number(v.targetLevel) >= Number(v.currentLevel), { path: ["targetLevel"], message: "Aim at or above your current level" })),
    defaultValues: { skill: area?.skill ?? "", currentLevel: String(area?.currentLevel ?? 2), targetLevel: String(area?.targetLevel ?? 4), evidence: area?.evidence ?? "" },
  });
  const save = useAppMutation({
    mutationFn: (v: z.infer<typeof areaSchema>) => j.saveArea({ id: area?.id, skill: v.skill.trim(), currentLevel: Number(v.currentLevel) as DevelopmentArea["currentLevel"], targetLevel: Number(v.targetLevel) as DevelopmentArea["targetLevel"], basis: area?.basis ?? "self-assessed", evidence: v.evidence.trim() || null }),
    invalidate: ["journey"],
    success: area ? "Development area updated" : "Development area added",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  const levels = Object.entries(SKILL_LEVELS).map(([n, l]) => <option key={n} value={n}>{n} — {l.label}</option>);
  return (
    <Shell title={area ? "Update development area" : "Add a development area"} description="Levels use a five-step scale, from Awareness to Expert. Changing your current level marks it as self-assessed until it is confirmed again." onOpenChange={onOpenChange} onSubmit={form.handleSubmit((v) => save.mutate(v))} pending={save.isPending}>
      <FormField label="Skill" htmlFor="da-skill" error={e.skill?.message}><Input id="da-skill" {...form.register("skill")} /></FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Current level" htmlFor="da-current"><Select id="da-current" {...form.register("currentLevel")}>{levels}</Select></FormField>
        <FormField label="Target level" htmlFor="da-target" error={e.targetLevel?.message}><Select id="da-target" {...form.register("targetLevel")}>{levels}</Select></FormField>
      </div>
      <FormField label="Evidence (optional)" htmlFor="da-evidence" hint="What shows your current level, e.g. a course, a certificate or a project"><Input id="da-evidence" {...form.register("evidence")} /></FormField>
      {area ? <p className="text-xs text-slate">Assessment basis: {SKILL_BASIS_LABEL[area.basis]}</p> : null}
    </Shell>
  );
}

/* Portfolio --------------------------------------------------------------------------------- */

const portfolioSchema = z.object({
  title: z.string().trim().min(3, "Give it a title").max(140),
  description: z.string().trim().min(10, "Describe it briefly").max(600),
  role: z.string().trim().max(80),
  category: z.string().trim().min(2, "Choose a category").max(40),
  date: dateField,
  outcome: z.string().trim().max(300),
  link: z.string().trim().refine((v) => !v || /^https:\/\/\S+$/.test(v), "Links must start with https://"),
  source: z.enum(["self", "hive"]),
});

export const PROJECT_CATEGORIES = ["Delivery", "Process improvement", "Systems", "Strategy", "Client", "Other"];
export const CONTRIBUTION_CATEGORIES = ["Process improvement", "Innovation", "Mentorship", "Knowledge sharing", "Business outcome", "Other"];

export function EvidenceList({ files, onRemove }: { files: EvidenceFile[]; onRemove?: (id: string) => void }) {
  if (!files.length) return null;
  return (
    <ul className="space-y-1.5">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-2 border border-line px-3 py-2 text-sm">
          <FileText className="size-4 shrink-0 text-teal-strong" aria-hidden />
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left text-navy hover:text-teal-strong hover:underline"
            onClick={async () => {
              const blob = await repositories.explore.getImage(f.blobId);
              if (blob) window.open(URL.createObjectURL(blob), "_blank", "noopener");
            }}
          >
            {f.name}
          </button>
          <span className="text-xs text-slate">{formatBytes(f.sizeBytes)}</span>
          {onRemove ? <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${f.name}`} onClick={() => onRemove(f.id)}><Trash2 /></Button> : null}
        </li>
      ))}
    </ul>
  );
}

export function PortfolioDialog({ kind, entry, onOpenChange }: { kind: PortfolioEntry["kind"]; entry?: PortfolioEntry; onOpenChange: (o: boolean) => void }) {
  const [evidence, setEvidence] = useState<EvidenceFile[]>(entry?.evidence ?? []);
  const input = useRef<HTMLInputElement>(null);
  const categories = kind === "project" ? PROJECT_CATEGORIES : CONTRIBUTION_CATEGORIES;
  const form = useForm<z.infer<typeof portfolioSchema>>({
    resolver: zodResolver(portfolioSchema),
    defaultValues: { title: entry?.title ?? "", description: entry?.description ?? "", role: entry?.role ?? "", category: entry?.category ?? categories[0]!, date: toInput(entry?.date ?? new Date().toISOString()), outcome: entry?.outcome ?? "", link: entry?.link ?? "", source: entry?.source ?? "self" },
  });
  const upload = useAppMutation({ mutationFn: (file: File) => j.uploadEvidence(file), invalidate: [], onSuccess: (f) => setEvidence((list) => [...list, f]) });
  const save = useAppMutation({
    mutationFn: (v: z.infer<typeof portfolioSchema>) =>
      j.savePortfolioEntry({ id: entry?.id, kind, title: v.title.trim(), description: v.description.trim(), role: kind === "project" ? v.role.trim() || null : null, category: v.category, date: fromInput(v.date), outcome: v.outcome.trim() || null, link: v.link.trim() || null, evidence, source: kind === "project" ? v.source : "self", archived: entry?.archived ?? false }),
    invalidate: ["journey"],
    success: entry ? "Portfolio updated" : "Added to your portfolio",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  const noun = kind === "project" ? "project" : "contribution";
  return (
    <Shell size="lg" title={entry ? `Edit ${noun}` : `Add a ${noun}`} description={kind === "project" ? "A project you contributed to and what you did on it." : "A contribution beyond your day-to-day role, such as an improvement, an innovation or mentoring."} onOpenChange={onOpenChange} onSubmit={form.handleSubmit((v) => save.mutate(v))} pending={save.isPending || upload.isPending}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Title" htmlFor="pf-title" error={e.title?.message} className="sm:col-span-2"><Input id="pf-title" {...form.register("title")} /></FormField>
        <FormField label="Description" htmlFor="pf-desc" error={e.description?.message} className="sm:col-span-2"><Textarea id="pf-desc" rows={3} {...form.register("description")} /></FormField>
        {kind === "project" ? <FormField label="My role" htmlFor="pf-role"><Input id="pf-role" {...form.register("role")} /></FormField> : null}
        <FormField label="Category" htmlFor="pf-cat"><Select id="pf-cat" {...form.register("category")}>{categories.map((c) => <option key={c}>{c}</option>)}</Select></FormField>
        <FormField label={kind === "project" ? "Completion date" : "Date"} htmlFor="pf-date" error={e.date?.message}><Input id="pf-date" type="date" {...form.register("date")} /></FormField>
        <FormField label="Measurable outcome (optional)" htmlFor="pf-outcome" className="sm:col-span-2"><Input id="pf-outcome" placeholder="e.g. Handover time fell from 40 to 26 minutes" {...form.register("outcome")} /></FormField>
        <FormField label="Reference link (optional)" htmlFor="pf-link" error={e.link?.message}><Input id="pf-link" inputMode="url" placeholder="https://" {...form.register("link")} /></FormField>
        {kind === "project" ? (
          <FormField label="Where the project lives" htmlFor="pf-source" hint="HiVE is simulated until it is connected">
            <Select id="pf-source" {...form.register("source")}><option value="self">Recorded here</option><option value="hive">Reference to a HiVE project</option></Select>
          </FormField>
        ) : null}
      </div>
      <div>
        <p className="mb-2 text-sm text-navy">Supporting evidence (optional)</p>
        <EvidenceList files={evidence} onRemove={(id) => setEvidence((list) => list.filter((f) => f.id !== id))} />
        <input ref={input} type="file" className="sr-only" aria-label="Upload supporting evidence" accept="application/pdf,image/*,.docx,.xlsx,.doc,.xls,.txt" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) upload.mutate(f); ev.target.value = ""; }} />
        <Button type="button" size="sm" variant="secondary" className="mt-2" pending={upload.isPending} onClick={() => input.current?.click()}><Upload /> Upload a file</Button>
        <p className="mt-1 text-xs text-slate">PDF, image, Word, Excel or text, up to 10 MB. Only you can see it unless you share your portfolio.</p>
      </div>
    </Shell>
  );
}

/* Achievements ------------------------------------------------------------------------------ */

const achievementSchema = z.object({
  date: dateField,
  title: z.string().trim().min(5, "Name the achievement").max(160),
  description: z.string().trim().min(10, "Describe what you did"),
  impact: z.string().trim().min(10, "Describe the impact or outcome"),
  category: z.enum(["performance", "projects", "people", "learning", "other"]),
});

/** Self-recorded achievements live in the same records KPIs use as evidence (no duplicates). */
export function AchievementDialog({ achievement, onOpenChange }: { achievement?: WorkAchievement; onOpenChange: (o: boolean) => void }) {
  const form = useForm<z.infer<typeof achievementSchema>>({
    resolver: zodResolver(achievementSchema),
    defaultValues: achievement
      ? { date: toInput(achievement.date), title: achievement.title, description: achievement.description, impact: achievement.impact, category: achievement.category ?? "other" }
      : { date: toInput(new Date().toISOString()), title: "", description: "", impact: "", category: "projects" },
  });
  const save = useAppMutation({
    mutationFn: (v: z.infer<typeof achievementSchema>) => {
      const input = { ...v, category: v.category as AchievementCategory, date: fromInput(v.date) };
      return achievement ? repositories.work.updateAchievement(achievement.id, input) : repositories.work.createAchievement(input);
    },
    invalidate: ["work"],
    success: achievement ? "Achievement updated" : "Achievement recorded",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Shell title={achievement ? "Edit achievement" : "Add an achievement"} description="Recorded by you. You can link it to a KPI objective from Work & evidence in KPIs." onOpenChange={onOpenChange} onSubmit={form.handleSubmit((v) => save.mutate(v))} pending={save.isPending}>
      <FormField label="Achievement" htmlFor="ac-title" error={e.title?.message}><Input id="ac-title" {...form.register("title")} /></FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Date" htmlFor="ac-date" error={e.date?.message}><Input id="ac-date" type="date" {...form.register("date")} /></FormField>
        <FormField label="Category" htmlFor="ac-cat"><Select id="ac-cat" {...form.register("category")}>{CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select></FormField>
      </div>
      <FormField label="What you did" htmlFor="ac-desc" error={e.description?.message}><Textarea id="ac-desc" rows={3} {...form.register("description")} /></FormField>
      <FormField label="Impact or outcome" htmlFor="ac-impact" error={e.impact?.message}><Textarea id="ac-impact" rows={2} {...form.register("impact")} /></FormField>
      <p className="flex items-center gap-1.5 text-xs text-slate"><Paperclip className="size-3.5" aria-hidden />Attach evidence from Work &amp; evidence in KPIs.</p>
    </Shell>
  );
}

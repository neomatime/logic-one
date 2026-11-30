"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ImagePicker } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation } from "@/hooks/use-data";
import { isValidLinkedInInput, LINKEDIN_ERROR, LINKEDIN_HINT, normaliseLinkedInUrl } from "@/lib/linkedin";
import { repositories } from "@/lib/repositories";
import type { ImageRef, OrganisationConfig, PeopleProfile } from "@/types/explore";

const MAX_GALLERY = 8;
const lines = (text: string) => text.split("\n").map((l) => l.replace(/^[-•]\s*/, "").trim()).filter(Boolean);

const personSchema = z.object({
  name: z.string().trim().min(2, "Enter a name"),
  title: z.string().trim().min(2, "Enter a job title"),
  department: z.string().min(1, "Choose a department"),
  division: z.string().min(1, "Choose a division"),
  officeId: z.string(),
  workEmail: z.string().trim().refine((v) => !v || z.email().safeParse(v).success, "Enter a valid work email"),
  extension: z.string().trim().refine((v) => !v || /^[0-9 +()-]{2,20}$/.test(v), "Use digits only, e.g. 2227"),
  expertise: z.string(),
  linkedInUrl: z.string().refine(isValidLinkedInInput, LINKEDIN_ERROR),
  bio: z.string().trim().min(20, "Write a short biography (20+ characters)"),
  roleOverview: z.string(),
  responsibilities: z.string(),
  contributions: z.string(),
  isLeader: z.boolean(),
  visibleToEmployees: z.boolean(),
  visibleToPublic: z.boolean(),
  status: z.enum(["draft", "published", "archived"]),
  order: z.coerce.number<string | number>().int().min(1).max(999),
});
type PersonForm = z.input<typeof personSchema>;

/** Admin profile editor (explore.content). Only approved, professional information. */
export function PersonDialog({ config, person, onOpenChange }: { config: OrganisationConfig; person?: PeopleProfile; onOpenChange: (o: boolean) => void }) {
  const [photo, setPhoto] = useState<ImageRef>(person?.photo ?? { kind: "demo", seed: 37, alt: "Profile photograph" });
  const [gallery, setGallery] = useState<ImageRef[]>(person?.gallery ?? []);
  const offices = config.offices ?? [];
  const form = useForm<PersonForm, unknown, z.output<typeof personSchema>>({
    resolver: zodResolver(personSchema),
    defaultValues: person
      ? {
          name: person.name,
          title: person.title,
          department: person.department,
          division: person.division,
          officeId: person.officeId ?? "",
          workEmail: person.workEmail ?? "",
          extension: person.extension ?? "",
          expertise: person.expertise.join(", "),
          linkedInUrl: person.linkedInUrl ?? "",
          bio: person.bio,
          roleOverview: person.roleOverview ?? "",
          responsibilities: (person.responsibilities ?? []).join("\n"),
          contributions: (person.contributions ?? []).join("\n"),
          isLeader: person.isLeader,
          visibleToEmployees: person.visibleToEmployees,
          visibleToPublic: person.visibleToPublic,
          status: person.status,
          order: person.order,
        }
      : { name: "", title: "", department: "", division: "", officeId: offices[0]?.id ?? "", workEmail: "", extension: "", expertise: "", linkedInUrl: "", bio: "", roleOverview: "", responsibilities: "", contributions: "", isLeader: false, visibleToEmployees: true, visibleToPublic: false, status: "draft", order: 50 },
  });
  const save = useAppMutation({
    mutationFn: (v: z.output<typeof personSchema>) =>
      repositories.explore.savePerson({
        ...v,
        id: person?.id,
        userId: person?.userId ?? null,
        officeId: v.officeId || null,
        workEmail: v.workEmail.toLowerCase() || null,
        extension: v.extension || null,
        expertise: v.expertise.split(",").map((x) => x.trim()).filter(Boolean),
        linkedInUrl: normaliseLinkedInUrl(v.linkedInUrl),
        roleOverview: v.roleOverview.trim() || null,
        responsibilities: lines(v.responsibilities),
        contributions: lines(v.contributions),
        photo: { ...photo, alt: `Photograph of ${v.name}` },
        gallery: gallery.map((g, i) => ({ ...g, alt: `${v.name}, photograph ${i + 2}` })),
      }),
    invalidate: ["explore"],
    success: person ? "Profile saved" : "Profile created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(94dvh,920px)]">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={person ? "Edit profile" : "Add profile"} description="Only approved, professional information. Never add private HR records, ratings or personal contact details." />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" htmlFor="pf-name" error={e.name?.message}><Input id="pf-name" {...form.register("name")} /></FormField>
            <FormField label="Job title" htmlFor="pf-title" error={e.title?.message}><Input id="pf-title" {...form.register("title")} /></FormField>
            <FormField label="Department" htmlFor="pf-dept" error={e.department?.message}><Select id="pf-dept" {...form.register("department")}><option value="">Choose</option>{config.departments.map((d) => <option key={d}>{d}</option>)}</Select></FormField>
            <FormField label="Division" htmlFor="pf-div" error={e.division?.message}><Select id="pf-div" {...form.register("division")}><option value="">Choose</option>{config.divisions.map((d) => <option key={d.id}>{d.name}</option>)}</Select></FormField>
            <FormField label="Work email" htmlFor="pf-email" error={e.workEmail?.message} hint="Shown to signed-in colleagues only"><Input id="pf-email" type="email" autoComplete="off" {...form.register("workEmail")} /></FormField>
            <FormField label="Telephone extension (optional)" htmlFor="pf-ext" error={e.extension?.message} hint="Shown to signed-in colleagues only"><Input id="pf-ext" inputMode="tel" autoComplete="off" {...form.register("extension")} /></FormField>
            <FormField label="Office" htmlFor="pf-office"><Select id="pf-office" {...form.register("officeId")}><option value="">No office assigned</option>{offices.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></FormField>
            <FormField label="Areas of expertise" htmlFor="pf-exp" hint="Separate with commas"><Input id="pf-exp" {...form.register("expertise")} /></FormField>
            <FormField className="sm:col-span-2" label="LinkedIn profile (optional)" htmlFor="pf-linkedin" error={e.linkedInUrl?.message} hint={LINKEDIN_HINT}><Input id="pf-linkedin" inputMode="url" placeholder="linkedin.com/in/" autoComplete="off" {...form.register("linkedInUrl")} /></FormField>
            <FormField className="sm:col-span-2" label="Professional biography" htmlFor="pf-bio" error={e.bio?.message}><Textarea id="pf-bio" rows={3} {...form.register("bio")} /></FormField>
            <FormField className="sm:col-span-2" label="Role overview (optional)" htmlFor="pf-role" hint="What this person does. Leave empty to use the purpose of the role they hold."><Textarea id="pf-role" rows={2} {...form.register("roleOverview")} /></FormField>
            <FormField label="Key responsibilities (one per line)" htmlFor="pf-resp" hint="Leave empty to use the role's responsibilities"><Textarea id="pf-resp" rows={4} {...form.register("responsibilities")} /></FormField>
            <FormField label="Contributions (one per line)" htmlFor="pf-contrib" hint="Award wins are added automatically"><Textarea id="pf-contrib" rows={4} {...form.register("contributions")} /></FormField>
            <div className="sm:col-span-2"><ImagePicker label="Profile photograph" value={photo} onChange={setPhoto} /></div>
            <fieldset className="space-y-3 sm:col-span-2">
              <legend className="text-sm font-medium text-navy">Photo gallery <span className="font-normal text-slate">({gallery.length} of {MAX_GALLERY})</span></legend>
              {gallery.map((g, i) => (
                <div key={i} className="flex items-start gap-2 border border-line p-3">
                  <div className="flex-1"><ImagePicker label={`Photograph ${i + 2}`} value={g} onChange={(img) => setGallery((list) => list.map((x, j) => (j === i ? img : x)))} /></div>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove photograph ${i + 2}`} onClick={() => setGallery((list) => list.filter((_, j) => j !== i))}><Trash2 /></Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="link" disabled={gallery.length >= MAX_GALLERY} onClick={() => setGallery((list) => [...list, { kind: "demo", seed: 40 + list.length * 13, alt: "Gallery photograph" }])}><Plus /> Add photograph</Button>
            </fieldset>
            <div className="space-y-2 text-sm sm:col-span-2">
              <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("isLeader")} /> Leadership profile</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("visibleToEmployees")} /> Visible to employees</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("visibleToPublic")} /> Visible to the public (contact details are never public)</label>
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

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** What employees may edit on their own profile. */
export function MyProfileDialog({ person, onOpenChange }: { person: PeopleProfile; onOpenChange: (o: boolean) => void }) {
  const [bio, setBio] = useState(person.bio);
  const [expertise, setExpertise] = useState(person.expertise.join(", "));
  const [publicVisible, setPublicVisible] = useState(person.visibleToPublic);
  const [linkedIn, setLinkedIn] = useState(person.linkedInUrl ?? "");
  const [month, setMonth] = useState(person.birthday ? String(person.birthday.month) : "");
  const [day, setDay] = useState(person.birthday ? String(person.birthday.day) : "");
  const [shareBirthday, setShareBirthday] = useState(!!person.shareBirthday);
  const linkedInValid = isValidLinkedInInput(linkedIn);
  const daysInMonth = month ? new Date(2024, Number(month), 0).getDate() : 31;
  const birthday = month && day && Number(day) <= daysInMonth ? { month: Number(month), day: Number(day) } : null;
  const birthdayIncomplete = !!(month || day) && !birthday;
  const save = useAppMutation({
    mutationFn: () => repositories.explore.updateMyProfile({ bio: bio.trim(), expertise: expertise.split(",").map((x) => x.trim()).filter(Boolean), visibleToPublic: publicVisible, linkedInUrl: normaliseLinkedInUrl(linkedIn), birthday, shareBirthday: !!birthday && shareBirthday }),
    invalidate: ["explore"],
    success: "Your profile was updated",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Edit my profile" description="Your name, title, department, contact details and office come from HR records." />
        <DialogBody className="space-y-4">
          <FormField label="Professional biography" htmlFor="my-bio"><Textarea id="my-bio" rows={5} value={bio} onChange={(e) => setBio(e.target.value)} /></FormField>
          <FormField label="Areas of expertise" htmlFor="my-exp" hint="Separate with commas"><Input id="my-exp" value={expertise} onChange={(e) => setExpertise(e.target.value)} /></FormField>
          <FormField label="LinkedIn profile (optional)" htmlFor="my-linkedin" hint={LINKEDIN_HINT} error={linkedInValid ? undefined : LINKEDIN_ERROR}><Input id="my-linkedin" inputMode="url" placeholder="linkedin.com/in/" autoComplete="off" value={linkedIn} onChange={(e) => setLinkedIn(e.target.value)} /></FormField>
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={publicVisible} onCheckedChange={(v) => setPublicVisible(v === true)} className="mt-0.5" /> Show my profile on the public website (colleagues can always see it; contact details are never public)</label>
          <fieldset className="border-t border-line pt-4">
            <legend className="text-sm text-navy">Birthday (optional)</legend>
            <p className="mb-3 text-xs text-slate">Day and month only. We never ask for or show the year.</p>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Month" htmlFor="my-bd-month"><Select id="my-bd-month" value={month} onChange={(e) => setMonth(e.target.value)}><option value="">Not set</option>{MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}</Select></FormField>
              <FormField label="Day" htmlFor="my-bd-day" error={birthdayIncomplete ? "Choose a month and a valid day" : undefined}><Select id="my-bd-day" value={day} onChange={(e) => setDay(e.target.value)}><option value="">Not set</option>{Array.from({ length: daysInMonth }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}</Select></FormField>
            </div>
            <label className="mt-3 flex items-start gap-2 text-sm"><Checkbox checked={shareBirthday && !!birthday} disabled={!birthday} onCheckedChange={(v) => setShareBirthday(v === true)} className="mt-0.5" /> Celebrate my birthday with colleagues on the Explore overview</label>
          </fieldset>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={bio.trim().length < 10 || !linkedInValid || birthdayIncomplete} pending={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

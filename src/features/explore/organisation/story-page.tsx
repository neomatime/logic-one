"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { Container, EmployeeGate, Eyebrow, PageIntro, Reveal } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/display";
import { FormField, Input, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import { createId } from "@/lib/utils";
import type { OrganisationConfig } from "@/types/explore";
import { useExploreAccess, useExploreConfig } from "../hooks";

const storySchema = z.object({
  tagline: z.string().trim().min(3, "Required"),
  description: z.string().trim().min(20, "Write at least a sentence"),
  history: z.string().trim().min(20, "Write at least a sentence"),
  mission: z.string().trim().min(10, "Required"),
  vision: z.string().trim().min(10, "Required"),
  strategicDirection: z.string().trim().min(10, "Required"),
  leadershipPhilosophy: z.string().trim().min(10, "Required"),
  values: z.array(z.object({ title: z.string().trim().min(2, "Title required"), description: z.string().trim().min(5, "Description required") })).min(1),
  milestones: z.array(z.object({ id: z.string(), year: z.string().regex(/^\d{4}$/, "Year"), title: z.string().trim().min(2, "Title required"), description: z.string() })),
  divisions: z.array(z.object({ id: z.string(), name: z.string().trim().min(2, "Name required"), description: z.string() })).min(1),
});
type StoryForm = z.infer<typeof storySchema>;

function StoryDialog({ config, onOpenChange }: { config: OrganisationConfig; onOpenChange: (o: boolean) => void }) {
  const form = useForm<StoryForm>({
    resolver: zodResolver(storySchema),
    defaultValues: { tagline: config.tagline, description: config.description, history: config.history, mission: config.mission, vision: config.vision, strategicDirection: config.strategicDirection, leadershipPhilosophy: config.leadershipPhilosophy, values: config.values, milestones: config.milestones, divisions: config.divisions },
  });
  const values = useFieldArray({ control: form.control, name: "values" });
  const milestones = useFieldArray({ control: form.control, name: "milestones" });
  const divisions = useFieldArray({ control: form.control, name: "divisions" });
  const save = useAppMutation({ mutationFn: (v: StoryForm) => repositories.explore.updateConfig({ ...v, milestones: [...v.milestones].sort((a, b) => a.year.localeCompare(b.year)) }), invalidate: ["explore"], success: "Story published", onSuccess: () => onOpenChange(false) });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(94dvh,900px)]">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title="Edit organisation story" description="Changes appear on Overview and Our Story for every visitor." />
          <DialogBody className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Tagline" htmlFor="st-tagline" error={e.tagline?.message}><Input id="st-tagline" {...form.register("tagline")} /></FormField>
              <FormField label="Mission" htmlFor="st-mission" error={e.mission?.message}><Input id="st-mission" {...form.register("mission")} /></FormField>
              <FormField className="md:col-span-2" label="Introduction" htmlFor="st-desc" error={e.description?.message}><Textarea id="st-desc" rows={3} {...form.register("description")} /></FormField>
              <FormField label="Vision" htmlFor="st-vision" error={e.vision?.message}><Textarea id="st-vision" rows={2} {...form.register("vision")} /></FormField>
              <FormField label="History" htmlFor="st-history" error={e.history?.message}><Textarea id="st-history" rows={2} {...form.register("history")} /></FormField>
              <FormField label="Strategic direction" htmlFor="st-strategy" error={e.strategicDirection?.message}><Textarea id="st-strategy" rows={3} {...form.register("strategicDirection")} /></FormField>
              <FormField label="Leadership philosophy" htmlFor="st-leadership" error={e.leadershipPhilosophy?.message}><Textarea id="st-leadership" rows={3} {...form.register("leadershipPhilosophy")} /></FormField>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-navy">Values</legend>
              {values.fields.map((f, i) => (
                <div key={f.id} className="grid gap-2 sm:grid-cols-[200px_1fr_auto]">
                  <Input aria-label={`Value ${i + 1} title`} {...form.register(`values.${i}.title` as const)} />
                  <Input aria-label={`Value ${i + 1} description`} {...form.register(`values.${i}.description` as const)} />
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove value ${i + 1}`} disabled={values.fields.length === 1} onClick={() => values.remove(i)}><Trash2 /></Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="link" onClick={() => values.append({ title: "", description: "" })}><Plus /> Add value</Button>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-navy">Milestones</legend>
              {milestones.fields.map((f, i) => (
                <div key={f.id} className="grid gap-2 sm:grid-cols-[90px_220px_1fr_auto]">
                  <Input aria-label={`Milestone ${i + 1} year`} {...form.register(`milestones.${i}.year` as const)} />
                  <Input aria-label={`Milestone ${i + 1} title`} {...form.register(`milestones.${i}.title` as const)} />
                  <Input aria-label={`Milestone ${i + 1} description`} {...form.register(`milestones.${i}.description` as const)} />
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove milestone ${i + 1}`} onClick={() => milestones.remove(i)}><Trash2 /></Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="link" onClick={() => milestones.append({ id: createId("ms"), year: String(new Date().getFullYear()), title: "", description: "" })}><Plus /> Add milestone</Button>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-navy">Business divisions</legend>
              {divisions.fields.map((f, i) => (
                <div key={f.id} className="grid gap-2 sm:grid-cols-[220px_1fr_auto]">
                  <Input aria-label={`Division ${i + 1} name`} {...form.register(`divisions.${i}.name` as const)} />
                  <Input aria-label={`Division ${i + 1} description`} {...form.register(`divisions.${i}.description` as const)} />
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove division ${i + 1}`} disabled={divisions.fields.length === 1} onClick={() => divisions.remove(i)}><Trash2 /></Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="link" onClick={() => divisions.append({ id: createId("div"), name: "", description: "" })}><Plus /> Add division</Button>
            </fieldset>
            {Object.keys(e).length ? <p role="alert" className="text-sm text-danger-fg">Please complete the highlighted fields.</p> : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Publish changes</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StoryPage() {
  const config = useExploreConfig();
  const { signedIn, canContent } = useExploreAccess();
  const [editing, setEditing] = useState(false);
  const c = config.data;
  if (!c) return <Container className="space-y-4 py-16" role="status" aria-label="Loading"><Skeleton className="h-24 w-2/3" /><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "story", signedIn)) return <EmployeeGate title="Our Story" />;
  return (
    <>
      <PageIntro eyebrow="Our story" title={`The ${c.shortName} story`} description={c.description}>
        {canContent ? <Button className="mt-6" variant="secondary" onClick={() => setEditing(true)}><Pencil /> Edit story</Button> : null}
      </PageIntro>

      <Container className="grid gap-12 border-t border-line py-16 md:grid-cols-[1fr_1.4fr]">
        <Reveal><Eyebrow>History</Eyebrow><h2 className="text-3xl font-light text-navy">Where we come from</h2></Reveal>
        <Reveal delay={0.05}><p className="text-[17px] leading-relaxed text-graphite">{c.history}</p></Reveal>
      </Container>

      <section aria-label="Purpose" className="border-y border-line bg-offwhite">
        <Container className="grid gap-12 py-16 md:grid-cols-2">
          <Reveal><Eyebrow>Purpose & mission</Eyebrow><p className="text-2xl leading-snug font-light text-navy">{c.mission}</p></Reveal>
          <Reveal delay={0.05}><Eyebrow>Vision</Eyebrow><p className="text-2xl leading-snug font-light text-navy">{c.vision}</p></Reveal>
        </Container>
      </section>

      <Container className="py-16">
        <Eyebrow>Values</Eyebrow>
        <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          {c.values.map((v) => <li key={v.title} className="bg-white p-6"><p className="text-lg text-navy">{v.title}</p><p className="mt-2 text-sm leading-relaxed text-slate">{v.description}</p></li>)}
        </ul>
      </Container>

      <section aria-label="Milestones" className="border-t border-line">
        <Container className="py-16">
          <Eyebrow>Milestones</Eyebrow>
          <ol className="relative mt-6 border-l border-line">
            {c.milestones.map((m, i) => (
              <Reveal as="li" key={m.id} delay={i * 0.04} className="relative pb-10 pl-8 last:pb-0">
                  <span aria-hidden className="absolute top-1.5 -left-[5px] size-[9px] rounded-full bg-teal" />
                  <p className="text-sm font-medium tracking-wider text-teal-strong">{m.year}</p>
                  <p className="mt-1 text-xl font-light text-navy">{m.title}</p>
                  {m.description ? <p className="mt-1 text-sm text-slate">{m.description}</p> : null}
                </Reveal>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-label="Divisions" className="border-t border-line bg-offwhite">
        <Container className="py-16">
          <Eyebrow>Business divisions</Eyebrow>
          <ul className="grid gap-6 md:grid-cols-2">
            {c.divisions.map((d) => <li key={d.id} className="border border-line bg-white p-6"><p className="text-xl font-light text-navy">{d.name}</p><p className="mt-2 text-sm text-slate">{d.description}</p></li>)}
          </ul>
        </Container>
      </section>

      <Container className="grid gap-12 py-16 md:grid-cols-2">
        <Reveal><Eyebrow>Strategic direction</Eyebrow><p className="text-[17px] leading-relaxed text-graphite">{c.strategicDirection}</p></Reveal>
        <Reveal delay={0.05}><Eyebrow>Leadership philosophy</Eyebrow><p className="text-[17px] leading-relaxed text-graphite">{c.leadershipPhilosophy}</p></Reveal>
      </Container>

      {editing ? <StoryDialog config={c} onOpenChange={setEditing} /> : null}
    </>
  );
}

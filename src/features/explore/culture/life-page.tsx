"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft, ChevronRight, PlayCircle, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { EmptyState } from "@/components/common/states";
import { AdminControls, AudienceBadge, Container, EmployeeGate, Eyebrow, ExploreImage, ImagePicker, PageIntro, Reveal } from "@/components/explore/explore-ui";
import { ExpandButton, useExpandable } from "@/components/common/expandable";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { sectionLabel, sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { CultureItem, CultureKind, ImageRef } from "@/types/explore";
import { useExploreAccess, useExploreConfig, useExploreCulture } from "../hooks";

const KIND_LABEL: Record<CultureKind, string> = {
  story: "Workplace culture",
  event: "Company events",
  activity: "Team activities",
  achievement: "Employee achievements",
  development: "Development opportunities",
  spotlight: "Employee spotlight",
  gallery: "Galleries",
};
const ORDER: CultureKind[] = ["spotlight", "story", "event", "activity", "achievement", "development", "gallery"];

const schema = z.object({
  kind: z.enum(["story", "event", "activity", "achievement", "development", "spotlight", "gallery"]),
  title: z.string().trim().min(4, "Enter a title"),
  summary: z.string().trim().min(10, "Add a short summary"),
  body: z.string().trim().min(10, "Add the story"),
  date: z.string().min(1, "Choose a date"),
  audience: z.enum(["public", "employees"]),
  status: z.enum(["draft", "published", "archived"]),
  videoUrl: z.string().refine((v) => !v || /^https:\/\//.test(v), "Use an https:// link").optional(),
});
type Form = z.infer<typeof schema>;

function CultureDialog({ item, onOpenChange }: { item?: CultureItem; onOpenChange: (o: boolean) => void }) {
  const [image, setImage] = useState<ImageRef>(item?.image ?? { kind: "demo", seed: 53, alt: "Culture image" });
  const [gallery, setGallery] = useState<ImageRef[]>(item?.gallery ?? []);
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: item
      ? { kind: item.kind, title: item.title, summary: item.summary, body: item.body, date: formatDate(item.date, "yyyy-MM-dd"), audience: item.audience, status: item.status, videoUrl: item.videoUrl ?? "" }
      : { kind: "story", title: "", summary: "", body: "", date: formatDate(new Date(), "yyyy-MM-dd"), audience: "public", status: "draft", videoUrl: "" },
  });
  const save = useAppMutation({
    mutationFn: (v: Form) => repositories.explore.saveCulture({ ...v, id: item?.id, date: new Date(`${v.date}T10:00:00`).toISOString(), image: { ...image, alt: v.title }, gallery, videoUrl: v.videoUrl || null }),
    invalidate: ["explore"],
    success: item ? "Story saved" : "Story created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={item ? "Edit culture content" : "Add culture content"} />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="Type" htmlFor="cu-kind"><Select id="cu-kind" {...form.register("kind")}>{ORDER.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</Select></FormField>
            <FormField label="Date" htmlFor="cu-date" error={e.date?.message}><Input id="cu-date" type="date" {...form.register("date")} /></FormField>
            <FormField className="sm:col-span-2" label="Title" htmlFor="cu-title" error={e.title?.message}><Input id="cu-title" {...form.register("title")} /></FormField>
            <FormField className="sm:col-span-2" label="Summary" htmlFor="cu-summary" error={e.summary?.message}><Input id="cu-summary" {...form.register("summary")} /></FormField>
            <FormField className="sm:col-span-2" label="Story" htmlFor="cu-body" error={e.body?.message}><Textarea id="cu-body" rows={5} {...form.register("body")} /></FormField>
            <div className="sm:col-span-2"><ImagePicker label="Cover image" value={image} onChange={setImage} /></div>
            <div className="space-y-2 sm:col-span-2">
              <p className="text-[13px] font-medium text-graphite">Gallery ({gallery.length})</p>
              <div className="flex flex-wrap gap-2">
                {gallery.map((g, i) => (
                  <button key={i} type="button" aria-label={`Remove gallery image ${i + 1}`} onClick={() => setGallery((x) => x.filter((_, j) => j !== i))} className="h-12 w-16 overflow-hidden border border-line hover:opacity-70"><ExploreImage image={g} className="size-full" /></button>
                ))}
                <Button type="button" size="sm" variant="secondary" onClick={() => setGallery((x) => [...x, { ...image, alt: `${form.getValues("title")} photo ${x.length + 1}` }])}><Plus /> Add current image</Button>
              </div>
            </div>
            <FormField className="sm:col-span-2" label="Video link (optional)" htmlFor="cu-video" error={e.videoUrl?.message}><Input id="cu-video" placeholder="https://" {...form.register("videoUrl")} /></FormField>
            <FormField label="Audience" htmlFor="cu-audience"><Select id="cu-audience" {...form.register("audience")}><option value="public">Public</option><option value="employees">Employees only</option></Select></FormField>
            <FormField label="Status" htmlFor="cu-status"><Select id="cu-status" {...form.register("status")}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Select></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Lightbox({ images, index, onClose }: { images: ImageRef[]; index: number | null; onClose: () => void }) {
  const [i, setI] = useState(index ?? 0);
  const current = images[i];
  const { attach: attachView, expanded: viewExpanded, filling: viewFilling, toggle: toggleView, expandedClassName: viewExpandedClass } = useExpandable();
  return (
    <Dialog open={index !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="xl"
        className={cn(viewFilling && "h-dvh max-h-dvh w-screen max-w-none border-0")}
        onEscapeKeyDown={(e) => {
          if (viewFilling) {
            e.preventDefault();
            void toggleView();
          }
        }}
      >
        <DialogHeader title={current?.alt ?? "Gallery"} description={`${i + 1} of ${images.length}`} />
        <DialogBody>
          <div ref={attachView} className={cn("relative", viewExpanded && "flex flex-col p-4", viewExpandedClass)}>
            <AnimatePresence mode="wait">
              <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className={cn(viewExpanded && "flex min-h-0 flex-1 items-center justify-center")}>
                {current ? <ExploreImage image={current} className={viewExpanded ? "h-full max-h-full w-full max-w-[calc((100dvh-6rem)*1.6)]" : "aspect-[16/10] w-full"} /> : null}
              </motion.div>
            </AnimatePresence>
            <div className="mt-3 flex items-center justify-between gap-2">
              <Button variant="secondary" size="sm" disabled={i === 0} onClick={() => setI((x) => x - 1)}><ChevronLeft /> Previous</Button>
              <ExpandButton expanded={viewExpanded} onToggle={toggleView} label="image" variant="ghost" />
              <Button variant="secondary" size="sm" disabled={i === images.length - 1} onClick={() => setI((x) => x + 1)}>Next <ChevronRight /></Button>
            </div>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function CultureCard({ item, admin, onEdit, onOpenGallery }: { item: CultureItem; admin: boolean; onEdit: () => void; onOpenGallery: (images: ImageRef[], i: number) => void }) {
  const status = useAppMutation({ mutationFn: (s: CultureItem["status"]) => repositories.explore.setCultureStatus(item.id, s), invalidate: ["explore"], success: "Updated" });
  return (
    <article id={item.id} className="scroll-mt-28">
      <ExploreImage image={item.image} className="aspect-[4/3] w-full" />
      <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate">{formatDate(item.date)} <AudienceBadge audience={item.audience} /></p>
      <h3 className="mt-1 text-xl leading-snug font-light text-navy">{item.title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-graphite">{item.body}</p>
      {item.videoUrl ? <a href={item.videoUrl} target="_blank" rel="noreferrer noopener" className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-teal-strong"><PlayCircle className="size-4" /> Watch video</a> : null}
      {item.gallery.length ? (
        <ul className="mt-3 grid grid-cols-4 gap-1.5" aria-label={`${item.title} gallery`}>
          {item.gallery.map((g, i) => (
            <li key={i}><button type="button" aria-label={`Open ${g.alt}`} className="block w-full transition-opacity hover:opacity-80" onClick={() => onOpenGallery(item.gallery, i)}><ExploreImage image={g} className="aspect-square w-full" /></button></li>
          ))}
        </ul>
      ) : null}
      {admin ? <div className="mt-3"><AdminControls status={item.status} label={item.title} onEdit={onEdit} onStatus={(s) => status.mutate(s as CultureItem["status"])} /></div> : null}
    </article>
  );
}

export function LifePage() {
  const config = useExploreConfig();
  const culture = useExploreCulture();
  const { signedIn, canContent } = useExploreAccess();
  const [editing, setEditing] = useState<{ item?: CultureItem } | null>(null);
  const [lightbox, setLightbox] = useState<{ images: ImageRef[]; index: number } | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const c = config.data;
  if (!c) return <Container className="py-16"><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "life", signedIn)) return <EmployeeGate title={sectionLabel(c, "life")} />;

  const items = (culture.data ?? []).filter((x) => (canContent ? showArchived || x.status !== "archived" : x.status === "published")).sort((a, b) => b.date.localeCompare(a.date));
  const spotlight = items.find((x) => x.kind === "spotlight" && x.status === "published");

  return (
    <>
      <PageIntro eyebrow="Culture" title={sectionLabel(c, "life")} description="How we work, learn, celebrate and grow together — in our people's own words.">
        {canContent ? (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button onClick={() => setEditing({})}><Plus /> Add culture content</Button>
            <label className="flex items-center gap-2 text-sm text-slate"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived</label>
          </div>
        ) : null}
      </PageIntro>

      {culture.isPending ? (
        <Container className="grid gap-6 md:grid-cols-3" role="status" aria-label="Loading">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="aspect-[4/3]" />)}</Container>
      ) : items.length === 0 ? (
        <Container><EmptyState title="No stories yet" description="Culture stories will appear here." /></Container>
      ) : (
        <>
          {spotlight ? (
            <section aria-label="Employee spotlight" className="border-y border-line bg-offwhite">
              <Container className="grid gap-10 py-16 md:grid-cols-2 md:items-center">
                <ExploreImage image={spotlight.image} className="aspect-[4/3] w-full" />
                <div>
                  <Eyebrow>Employee spotlight</Eyebrow>
                  <h2 className="text-3xl leading-tight font-light text-navy">{spotlight.title}</h2>
                  <p className="mt-4 text-[17px] leading-relaxed text-graphite">{spotlight.body}</p>
                </div>
              </Container>
            </section>
          ) : null}
          {ORDER.map((kind) => {
            const list = items.filter((x) => x.kind === kind && x.id !== spotlight?.id);
            if (!list.length) return null;
            return (
              <section key={kind} aria-label={KIND_LABEL[kind]}>
                <Container className="py-14">
                  <Eyebrow>{KIND_LABEL[kind]}</Eyebrow>
                  <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                    {list.map((item, i) => (
                      <Reveal key={item.id} delay={i * 0.04}>
                        <CultureCard item={item} admin={canContent} onEdit={() => setEditing({ item })} onOpenGallery={(images, index) => setLightbox({ images, index })} />
                      </Reveal>
                    ))}
                  </div>
                </Container>
              </section>
            );
          })}
        </>
      )}
      {editing ? <CultureDialog item={editing.item} onOpenChange={(o) => !o && setEditing(null)} /> : null}
      {lightbox ? <Lightbox key={`${lightbox.index}-${lightbox.images.length}`} images={lightbox.images} index={lightbox.index} onClose={() => setLightbox(null)} /> : null}
    </>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Newspaper, Plus, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, NoResults } from "@/components/common/states";
import { AdminControls, AudienceBadge, Container, EmployeeGate, Eyebrow, ExploreImage, ImagePicker, PageIntro, Reveal } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { NewsArticle, NewsCategory } from "@/types/explore";
import { useExploreAccess, useExploreConfig, useExploreNews } from "../hooks";

export const NEWS_CATEGORIES: NewsCategory[] = ["Company news", "Leadership updates", "Achievements", "Events", "Recognition", "Announcements"];

const newsSchema = z.object({
  title: z.string().trim().min(3, "Enter a headline"),
  category: z.enum(["Company news", "Leadership updates", "Achievements", "Events", "Recognition", "Announcements"]),
  summary: z.string().trim().min(10, "Write a short summary"),
  body: z.string().trim().min(20, "Write the article"),
  author: z.string().trim().min(2, "Enter the author"),
  featured: z.boolean(),
  audience: z.enum(["public", "employees"]),
  status: z.enum(["draft", "published", "archived"]),
  image: z.object({ kind: z.enum(["demo", "upload", "brand"]), seed: z.number().optional(), blobId: z.string().nullable().optional(), alt: z.string() }),
});
type NewsForm = z.infer<typeof newsSchema>;

function NewsDialog({ article, onOpenChange }: { article?: NewsArticle; onOpenChange: (o: boolean) => void }) {
  const form = useForm<NewsForm>({
    resolver: zodResolver(newsSchema),
    defaultValues: article
      ? { title: article.title, category: article.category, summary: article.summary, body: article.body, author: article.author, featured: article.featured, audience: article.audience, status: article.status, image: article.image }
      : { title: "", category: "Company news", summary: "", body: "", author: "", featured: false, audience: "public", status: "draft", image: { kind: "demo", seed: 501, alt: "News artwork" } },
  });
  const save = useAppMutation({
    mutationFn: (v: NewsForm) =>
      repositories.explore.saveNews({ ...v, id: article?.id, image: { ...v.image, alt: v.image.alt || v.title }, publishedAt: v.status === "published" ? (article?.publishedAt ?? new Date().toISOString()) : (article?.publishedAt ?? null) }),
    invalidate: ["explore"],
    success: article ? "Article saved" : "Article created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(94dvh,900px)]">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={article ? "Edit article" : "New article"} />
          <DialogBody className="grid gap-4 md:grid-cols-[1fr_280px]">
            <div className="space-y-4">
              <FormField label="Headline" htmlFor="nw-title" error={e.title?.message}><Input id="nw-title" {...form.register("title")} /></FormField>
              <FormField label="Summary" htmlFor="nw-summary" error={e.summary?.message}><Textarea id="nw-summary" rows={2} {...form.register("summary")} /></FormField>
              <FormField label="Article" htmlFor="nw-body" error={e.body?.message} hint="Separate paragraphs with a blank line."><Textarea id="nw-body" rows={10} {...form.register("body")} /></FormField>
            </div>
            <div className="space-y-4">
              <Controller control={form.control} name="image" render={({ field }) => <ImagePicker value={field.value} onChange={field.onChange} label="Cover image" />} />
              <FormField label="Category" htmlFor="nw-cat"><Select id="nw-cat" {...form.register("category")}>{NEWS_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></FormField>
              <FormField label="Author" htmlFor="nw-author" error={e.author?.message}><Input id="nw-author" {...form.register("author")} /></FormField>
              <FormField label="Audience" htmlFor="nw-aud"><Select id="nw-aud" {...form.register("audience")}><option value="public">Public</option><option value="employees">Employees only</option></Select></FormField>
              <FormField label="Status" htmlFor="nw-status"><Select id="nw-status" {...form.register("status")}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Select></FormField>
              <label className="flex items-center gap-2 text-sm text-graphite"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("featured")} /> Feature on the News page</label>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save article</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NewsCard({ article: n, admin, onEdit, large }: { article: NewsArticle; admin: boolean; onEdit: () => void; large?: boolean }) {
  const status = useAppMutation({ mutationFn: (s: NewsArticle["status"]) => repositories.explore.setNewsStatus(n.id, s), invalidate: ["explore"], success: "Article updated" });
  return (
    <li className={cn("group relative border border-line bg-white transition-colors hover:border-steel", large && "md:col-span-2 md:grid md:grid-cols-[1.3fr_1fr]")}>
      <Link href={`/explore/news/${n.id}`} className="contents">
        <ExploreImage image={n.image} className={cn("w-full", large ? "aspect-[16/9] md:aspect-auto md:h-full" : "aspect-[16/9]")} />
        <div className={cn("p-5", large && "md:p-8")}>
          <p className="flex flex-wrap items-center gap-2 text-xs text-slate">{n.category} · {n.status === "published" ? formatDate(n.publishedAt) : "Not published"} <AudienceBadge audience={n.audience} /></p>
          <p className={cn("mt-2 leading-snug text-navy group-hover:text-teal-strong", large ? "text-2xl font-light md:text-3xl" : "text-lg")}>{n.title}</p>
          <p className="mt-2 line-clamp-3 text-sm text-slate">{n.summary}</p>
        </div>
      </Link>
      {admin ? <div className="absolute top-3 right-3 bg-white/95"><AdminControls status={n.status} label={n.title} onEdit={onEdit} onStatus={(s) => status.mutate(s as NewsArticle["status"])} /></div> : null}
    </li>
  );
}

export function NewsPage() {
  const config = useExploreConfig();
  const news = useExploreNews();
  const { signedIn, canContent } = useExploreAccess();
  const [category, setCategory] = useState<NewsCategory | "">("");
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<{ article?: NewsArticle } | null>(null);
  const c = config.data;
  if (!c) return <Container className="py-16"><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "news", signedIn)) return <EmployeeGate title="News & Updates" />;
  const all = (news.data ?? []).filter((n) => showArchived || n.status !== "archived");
  const sorted = [...all].sort((a, b) => (b.publishedAt ?? "9").localeCompare(a.publishedAt ?? "9"));
  const filtered = sorted.filter((n) => (!category || n.category === category) && (!query || `${n.title} ${n.summary}`.toLowerCase().includes(query.toLowerCase())));
  const featured = !category && !query ? filtered.find((n) => n.featured && n.status === "published") : undefined;
  const rest = filtered.filter((n) => n !== featured);

  return (
    <>
      <PageIntro eyebrow="News & updates" title={`What's happening at ${c.shortName}`} description="Company news, leadership updates, achievements, events and recognition.">
        {canContent ? <Button className="mt-6" onClick={() => setEditing({})}><Plus /> New article</Button> : null}
      </PageIntro>
      <Container>
        <div className="flex flex-col gap-3 border-y border-line py-4 lg:flex-row lg:items-center">
          <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5">
            {(["", ...NEWS_CATEGORIES] as const).map((cat) => (
              <button key={cat || "all"} type="button" aria-pressed={category === cat} onClick={() => setCategory(cat)} className={cn("h-8 border px-3 text-sm transition-colors", category === cat ? "border-navy bg-navy text-white" : "border-line text-graphite hover:border-steel")}>{cat || "All"}</button>
            ))}
          </div>
          <SearchField className="lg:ml-auto lg:w-64" value={query} onChange={setQuery} label="Search news" placeholder="Search news..." />
        </div>
        {canContent ? <label className="mt-3 flex items-center gap-2 text-sm text-slate"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived</label> : null}
        <section aria-label="Articles" className="py-8">
          {news.isPending ? (
            <div className="grid gap-6 md:grid-cols-3" role="status" aria-label="Loading">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72" />)}</div>
          ) : filtered.length === 0 ? (
            all.length ? <NoResults onReset={() => { setCategory(""); setQuery(""); }} /> : <EmptyState icon={Newspaper} title="No news yet" description="Updates will appear here." />
          ) : (
            <ul className="grid gap-6 md:grid-cols-3">
              {featured ? <NewsCard article={featured} admin={canContent} large onEdit={() => setEditing({ article: featured })} /> : null}
              {rest.map((n) => <NewsCard key={n.id} article={n} admin={canContent} onEdit={() => setEditing({ article: n })} />)}
            </ul>
          )}
        </section>
      </Container>
      {editing ? <NewsDialog article={editing.article} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </>
  );
}

export function NewsDetail({ articleId }: { articleId: string }) {
  const config = useExploreConfig();
  const news = useExploreNews();
  const { signedIn, canContent } = useExploreAccess();
  const [editing, setEditing] = useState(false);
  const c = config.data;
  if (!c || news.isPending) return <Container className="space-y-4 py-16" role="status" aria-label="Loading"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-80" /></Container>;
  if (!sectionVisible(c, "news", signedIn)) return <EmployeeGate title="News & Updates" />;
  const n = news.data?.find((x) => x.id === articleId);
  if (!n) return <Container className="py-20"><EmptyState title="Article not available" description="This article does not exist or is not visible to you." action={<Button asChild variant="secondary"><Link href="/explore/news">All news</Link></Button>} /></Container>;
  const related = (news.data ?? []).filter((x) => x.id !== n.id && x.status === "published" && x.category === n.category).slice(0, 3);
  return (
    <article>
      <Container className="max-w-3xl pt-14">
        <Link href="/explore/news" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" /> All news</Link>
        <div className="mt-8">
          <Eyebrow>{n.category}</Eyebrow>
          <h1 className="text-4xl leading-[1.12] font-light tracking-[-0.02em] text-navy md:text-5xl">{n.title}</h1>
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate">
            {n.author} · {n.status === "published" ? formatDate(n.publishedAt) : `Status: ${n.status}`}
            {n.featured ? <span className="inline-flex items-center gap-1 text-teal-strong"><Star className="size-3.5" aria-hidden /> Featured</span> : null}
            <AudienceBadge audience={n.audience} />
          </p>
          {canContent ? <Button className="mt-5" size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit article</Button> : null}
        </div>
      </Container>
      <Reveal className="mx-auto mt-10 max-w-5xl px-6 md:px-10"><ExploreImage image={n.image} priority className="aspect-[21/9] w-full" /></Reveal>
      <Container className="max-w-3xl py-12">
        <p className="text-xl leading-relaxed font-light text-navy">{n.summary}</p>
        <div className="mt-6 space-y-5 text-[17px] leading-relaxed text-graphite">{n.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
      </Container>
      {related.length ? (
        <section aria-label="Related articles" className="border-t border-line bg-offwhite">
          <Container className="py-14">
            <Eyebrow>More {n.category.toLowerCase()}</Eyebrow>
            <ul className="mt-4 grid gap-6 md:grid-cols-3">
              {related.map((r) => (
                <li key={r.id}><Link href={`/explore/news/${r.id}`} className="group block border border-line bg-white p-5 hover:border-steel"><p className="text-xs text-slate">{formatDate(r.publishedAt)}</p><p className="mt-2 text-lg text-navy group-hover:text-teal-strong">{r.title}</p></Link></li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
      {editing ? <NewsDialog article={n} onOpenChange={setEditing} /> : null}
    </article>
  );
}

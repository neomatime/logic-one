"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpDown, Clock, FileText, Plus, Search, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CardSkeleton, EmptyState, NoResults } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation, useCurrentUser, useDocuments, useUsers } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { formatValue, METRICS, monthLabel, series, window } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import type { BusinessData } from "@/lib/api/contracts/intelligence";
import type { BusinessMonth, IntelReport, MetricKey, ReportType } from "@/types/intelligence";
import { useBusinessData, useCapability, useHubConfig, useReports, useUserState } from "../hooks";
import { DEPARTMENT_DOMAIN } from "./dashboards-page";
import { DOMAIN_ICON, HubHero, IconTile, MoreLink, Pagination, relativeTime, SectionHead, SensitivityBadge, Sparkline, usePaged } from "./hub-ui";

export const TYPE_LABEL: Record<ReportType, string> = { financial: "Financial", executive: "Executive", workforce: "Workforce", procurement: "Procurement", commercial: "Commercial", operational: "Operational", logistics: "Logistics", compliance: "Compliance" };

export const latestVersion = (r: IntelReport) => r.versions[r.versions.length - 1]!;

export function periodLabel(period: string) {
  return /Q\d$/.test(period) ? period.replace("-", " ") : monthLabel(period, "long");
}

/** A metric for a report period: a month, or a quarter (sums for amounts and counts, averages for rates). */
export function periodValue(months: BusinessMonth[], key: MetricKey, period: string): number | null {
  const inPeriod = /Q(\d)$/.test(period)
    ? months.filter((m) => m.month.startsWith(period.slice(0, 4)) && Math.ceil(Number(m.month.slice(5)) / 3) === Number(period.slice(-1)))
    : months.filter((m) => m.month === period);
  if (!inPeriod.length) return null;
  const vals = inPeriod.map((m) => (key === "operatingProfit" ? m.revenue - m.opex : key === "operatingMargin" ? ((m.revenue - m.opex) / m.revenue) * 100 : (m[key as keyof BusinessMonth] as number)));
  if (vals.some((v) => Number.isNaN(v))) return null;
  return METRICS[key].unit === "pct" ? vals.reduce((a, b) => a + b, 0) / vals.length : vals.reduce((a, b) => a + b, 0);
}

function FeaturedCard({ r, data }: { r: IntelReport; data?: BusinessData }) {
  const key = r.headline && data?.visibleMetrics.includes(r.headline) ? r.headline : null;
  const v = key && data ? periodValue(data.months, key, r.period) : null;
  return (
    <article className="flex h-full flex-col border border-line bg-white p-5">
      <div className="flex items-start gap-3">
        <IconTile icon={DOMAIN_ICON[r.domain]} />
        <div className="min-w-0">
          <h3 className="text-lg leading-tight font-medium text-navy"><Link href={`/intelligence/reports/${r.id}`} className="hover:text-teal-strong">{r.title}</Link></h3>
          <p className="line-clamp-2 text-[13px] text-slate">{r.description}</p>
        </div>
      </div>
      {key && v !== null && data ? (
        <div className="mt-4 flex items-end justify-between gap-3">
          <div><p className="text-xs text-slate">{METRICS[key].label} · {periodLabel(r.period)}</p><p className="text-[26px] font-medium text-navy tabular-nums">{formatValue(key, v)}</p></div>
          <Sparkline values={series(window(data.months, 6), key).map((p) => p.value)} />
        </div>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-slate">
        <span className="flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden />Published {relativeTime(latestVersion(r).publishedAt)}</span>
        <MoreLink href={`/intelligence/reports/${r.id}`}>View report</MoreLink>
      </div>
    </article>
  );
}

/* Publish --------------------------------------------------------------------------------------- */

const publishSchema = z.object({
  title: z.string().trim().min(3, "Give the report a title").max(120),
  description: z.string().trim().max(400),
  domain: z.string().min(1),
  type: z.string().min(1),
  sensitivity: z.enum(["general", "finance", "workforce"]),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/, "Use a month (2026-11) or a quarter (2026-Q4)"),
  source: z.enum(["document", "upload"]),
  documentId: z.string(),
  note: z.string().trim().max(200),
});

export function PublishDialog({ report, onOpenChange }: { report?: IntelReport; onOpenChange: (o: boolean) => void }) {
  const config = useHubConfig();
  const documents = useDocuments();
  const [file, setFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const form = useForm<z.infer<typeof publishSchema>>({
    resolver: zodResolver(publishSchema.refine((v) => v.source === "upload" || v.documentId, { path: ["documentId"], message: "Choose a document" })),
    defaultValues: { title: report?.title ?? "", description: report?.description ?? "", domain: report?.domain ?? "finance", type: report?.type ?? "financial", sensitivity: report?.sensitivity ?? "general", period: report?.period ?? new Date().toISOString().slice(0, 7), source: "document", documentId: "", note: "" },
  });
  const source = form.watch("source");
  const publish = useAppMutation({
    mutationFn: (v: z.infer<typeof publishSchema>) => {
      if (v.source === "upload" && !file) throw new Error("Choose a file to upload.");
      return repositories.intelligence.publishReport({ title: v.title, description: v.description, domain: v.domain as IntelReport["domain"], type: v.type as ReportType, sensitivity: v.sensitivity, period: v.period, metrics: report?.metrics ?? [], documentId: v.source === "document" ? v.documentId : null, file: v.source === "upload" ? file : null, note: v.note }, report?.id);
    },
    invalidate: ["explore"],
    success: report ? "New edition published" : "Report published",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  const pdfs = (documents.data ?? []).filter((d) => !d.deletedAt);
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => publish.mutate(v))} className="contents">
          <DialogHeader title={report ? `Publish a new edition of ${report.title}` : "Publish a report"} description="Reference a file already in Documents (preferred — nothing is copied), or upload one." />
          <DialogBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Title" htmlFor="rp-title" error={e.title?.message} className="sm:col-span-2"><Input id="rp-title" {...form.register("title")} /></FormField>
              <FormField label="Description" htmlFor="rp-desc" className="sm:col-span-2"><Textarea id="rp-desc" rows={2} {...form.register("description")} /></FormField>
              <FormField label="Department" htmlFor="rp-domain"><Select id="rp-domain" {...form.register("domain")}><option value="executive">Executive</option>{(config.data?.domains ?? []).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</Select></FormField>
              <FormField label="Report type" htmlFor="rp-type"><Select id="rp-type" {...form.register("type")}>{(Object.keys(TYPE_LABEL) as ReportType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select></FormField>
              <FormField label="Reporting period" htmlFor="rp-period" error={e.period?.message} hint="2026-11 or 2026-Q4"><Input id="rp-period" {...form.register("period")} /></FormField>
              <FormField label="Who can see it" htmlFor="rp-sens"><Select id="rp-sens" {...form.register("sensitivity")}><option value="general">All employees</option><option value="finance">Financial access only</option><option value="workforce">Workforce access only</option></Select></FormField>
              <FormField label="File" htmlFor="rp-source"><Select id="rp-source" {...form.register("source")}><option value="document">From Documents</option><option value="upload">Upload a file</option></Select></FormField>
              {source === "document" ? (
                <FormField label="Document" htmlFor="rp-doc" error={e.documentId?.message}><Select id="rp-doc" {...form.register("documentId")}><option value="">Choose a document</option>{pdfs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></FormField>
              ) : (
                <div>
                  <p className="mb-1 text-sm text-navy">Upload</p>
                  <input ref={input} type="file" className="sr-only" aria-label="Upload report file" accept=".pdf,.docx,.xlsx,.csv" onChange={(ev) => setFile(ev.target.files?.[0] ?? null)} />
                  <Button type="button" variant="secondary" onClick={() => input.current?.click()}><Upload /> {file ? file.name : "Choose a file"}</Button>
                  <p className="mt-1 text-xs text-slate">PDF, Word, Excel or CSV up to 10 MB.</p>
                </div>
              )}
              <FormField label="Edition note (optional)" htmlFor="rp-note" className="sm:col-span-2"><Input id="rp-note" {...form.register("note")} /></FormField>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={publish.isPending}>Publish</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Page ------------------------------------------------------------------------------------------- */

type SortKey = "title" | "period" | "published";

export function ReportsPage() {
  const reports = useReports();
  const data = useBusinessData();
  const state = useUserState();
  const config = useHubConfig();
  const cap = useCapability();
  const users = useUsers();
  const { data: me } = useCurrentUser();
  const [domain, setDomain] = useState("all");
  const [type, setType] = useState("all");
  const [period, setPeriod] = useState("all");
  const [status, setStatus] = useState("published");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "published", desc: true });
  const [page, setPage] = useState(1);
  const [publishing, setPublishing] = useState(false);

  const all = reports.data ?? [];
  const term = q.trim().toLowerCase();
  const filtered = all
    .filter((r) => (domain === "all" || r.domain === domain) && (type === "all" || r.type === type) && (period === "all" || r.period === period) && (status === "all" || r.status === status) && (!term || `${r.title} ${r.description}`.toLowerCase().includes(term)))
    .sort((a, b) => {
      const v = sort.key === "title" ? a.title.localeCompare(b.title) : sort.key === "period" ? a.period.localeCompare(b.period) : latestVersion(a).publishedAt.localeCompare(latestVersion(b).publishedAt);
      return sort.desc ? -v : v;
    });
  const paged = usePaged(filtered, page, 8);
  const featured = all.filter((r) => r.featured && r.status === "published");
  const periods = [...new Set(all.map((r) => r.period))].sort().reverse();
  const recent = (state.data?.recent ?? []).filter((r) => r.kind === "report").map((r) => ({ ...r, rep: all.find((x) => x.id === r.id) })).filter((r) => r.rep).slice(0, 4);
  const mine = me ? DEPARTMENT_DOMAIN[me.departmentId] : undefined;
  const recommended = all.filter((r) => r.status === "published" && !recent.some((x) => x.id === r.id)).sort((a, b) => Number(b.domain === mine) - Number(a.domain === mine) || latestVersion(b).publishedAt.localeCompare(latestVersion(a).publishedAt)).slice(0, 3);
  const domainLabel = (id: string) => config.data?.domains.find((x) => x.id === id)?.label ?? "Executive";
  const owner = (id: string) => { const u = users.data?.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : "—"; };
  const sortBtn = (key: SortKey, label: string) => (
    <button type="button" className="inline-flex items-center gap-1 font-medium" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "title" }))} aria-label={`Sort by ${label}`}>
      {label}<ArrowUpDown className="size-3" aria-hidden />
    </button>
  );

  return (
    <div className="space-y-6">
      <HubHero title="Reports" description="Access, manage and share the reports that inform your organisation.">
        {cap.data?.publish ? <Button className="mt-5" onClick={() => setPublishing(true)}><Plus /> Publish report</Button> : null}
      </HubHero>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1 text-sm text-navy">Department<Select aria-label="Department" value={domain} onChange={(e) => { setDomain(e.target.value); setPage(1); }}><option value="all">All departments</option><option value="executive">Executive</option>{(config.data?.domains ?? []).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</Select></label>
        <label className="space-y-1 text-sm text-navy">Report type<Select aria-label="Report type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="all">All report types</option>{(Object.keys(TYPE_LABEL) as ReportType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select></label>
        <label className="space-y-1 text-sm text-navy">Period<Select aria-label="Period" value={period} onChange={(e) => { setPeriod(e.target.value); setPage(1); }}><option value="all">All periods</option>{periods.map((p) => <option key={p} value={p}>{periodLabel(p)}</option>)}</Select></label>
        <label className="space-y-1 text-sm text-navy">Status<Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="published">Published</option>{cap.data?.publish ? <><option value="draft">Draft</option><option value="archived">Archived</option><option value="all">All statuses</option></> : null}</Select></label>
        <label className="space-y-1 text-sm text-navy">Search<span className="relative block"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" aria-hidden /><Input className="pl-9" placeholder="Search reports..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></span></label>
      </div>

      {featured.length ? (
        <section aria-label="Featured reports">
          <SectionHead title="Featured reports" description="Important reports for fast access and decision-making." />
          <ul className="grid gap-4 lg:grid-cols-3">{featured.map((r) => <li key={r.id}><FeaturedCard r={r} data={data.data} /></li>)}</ul>
        </section>
      ) : null}

      <section aria-label="All reports" className="border border-line bg-white p-5">
        <SectionHead title="All reports" description="Browse reports by department and function." />
        {reports.isPending ? <CardSkeleton className="h-64" /> : filtered.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-offwhite text-left text-xs text-slate">
                  <tr><th scope="col" className="px-3 py-2.5">{sortBtn("title", "Report")}</th><th scope="col" className="px-3 py-2.5 font-medium">Department</th><th scope="col" className="px-3 py-2.5 font-medium">Type</th><th scope="col" className="px-3 py-2.5">{sortBtn("period", "Period")}</th><th scope="col" className="px-3 py-2.5">{sortBtn("published", "Published")}</th><th scope="col" className="px-3 py-2.5 font-medium">Owner</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {paged.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-offwhite">
                      <td className="px-3 py-2.5"><Link href={`/intelligence/reports/${r.id}`} className="flex items-center gap-2 font-medium text-navy hover:text-teal-strong"><FileText className="size-4 shrink-0 text-teal-strong" aria-hidden />{r.title}</Link><span className="flex gap-1.5 pl-6">{r.status !== "published" ? <Badge>{r.status}</Badge> : null}<SensitivityBadge sensitivity={r.sensitivity} /></span></td>
                      <td className="px-3 py-2.5 text-graphite">{domainLabel(r.domain)}</td>
                      <td className="px-3 py-2.5 text-graphite">{TYPE_LABEL[r.type]}</td>
                      <td className="px-3 py-2.5 text-graphite">{periodLabel(r.period)}</td>
                      <td className="px-3 py-2.5 text-graphite">{formatDate(latestVersion(r).publishedAt)}</td>
                      <td className="px-3 py-2.5 text-graphite">{owner(r.ownerUserId)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={paged.page} pages={paged.pages} onPage={setPage} total={filtered.length} shown={paged.shown} noun="reports" />
          </>
        ) : <NoResults onReset={() => { setDomain("all"); setType("all"); setPeriod("all"); setStatus("published"); setQ(""); }} />}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-label="Recently viewed reports" className="border border-line bg-white p-5">
          <SectionHead title="Recently viewed" description="Reports you accessed recently." />
          {recent.length ? <ul className="divide-y divide-line">{recent.map((r) => <li key={r.id}><Link href={`/intelligence/reports/${r.id}`} className="flex items-center gap-3 py-2.5"><IconTile icon={DOMAIN_ICON[r.rep!.domain]} className="size-9" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-navy">{r.rep!.title}</span><span className="text-xs text-slate">{domainLabel(r.rep!.domain)} · {periodLabel(r.rep!.period)}</span></span><span className="text-xs text-slate">Opened {relativeTime(r.at)}</span></Link></li>)}</ul> : <EmptyState title="Nothing viewed yet" description="Reports you open appear here." />}
        </section>
        <section aria-label="Recommended reports" className="border border-line bg-white p-5">
          <SectionHead title="Recommended reports" description="Based on your department and what you can access." />
          <ul className="divide-y divide-line">{recommended.map((r) => <li key={r.id}><Link href={`/intelligence/reports/${r.id}`} className="flex items-center gap-3 py-2.5"><IconTile icon={DOMAIN_ICON[r.domain]} className="size-9" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-navy">{r.title}</span><span className="line-clamp-1 text-xs text-slate">{r.description}</span></span>{r.domain === mine ? <Badge tone="teal">Your department</Badge> : null}</Link></li>)}</ul>
        </section>
      </div>
      {publishing ? <PublishDialog onOpenChange={setPublishing} /> : null}
    </div>
  );
}

"use client";

import { Activity, ArrowUpDown, CheckCircle2, Database, FileSpreadsheet, Layers, MoreHorizontal, PencilLine, PlusCircle, RefreshCw, Search, ShieldCheck, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SegmentDonut } from "@/components/charts/charts";
import { CardSkeleton, EmptyState, NoResults } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { QUALITY_LABEL, qualityOf, qualityStatus, type QualityStatus } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import type { Classification, DataType, IntelActivity, IntelDataset, IntelDomain, Sensitivity } from "@/types/intelligence";
import { useActivity, useCapability, useDatasets, useHubConfig } from "../hooks";
import { analyseCsv, parseCsv, type CsvAnalysis } from "../services/csv";
import { MODULE_DATASETS } from "./dataset-detail";
import { DOMAIN_ICON, HubCard, HubHero, IconTile, Pagination, relativeTime, StatCard, usePaged } from "./hub-ui";

export const QUALITY_TONE: Record<QualityStatus, "teal" | "amber" | "danger"> = { trusted: "teal", "in-review": "amber", issues: "danger" };
const DATA_TYPES: DataType[] = ["Aggregated", "Transactional", "Performance", "Reference"];
const CLASSIFICATIONS: Classification[] = ["Public", "Internal", "Confidential", "Restricted"];

export function QualityBadge({ status }: { status: QualityStatus }) {
  return <Badge tone={QUALITY_TONE[status]}>{status === "trusted" ? <CheckCircle2 className="size-3" aria-hidden /> : null}{QUALITY_LABEL[status]}</Badge>;
}

function ImportDialog({ onOpenChange }: { onOpenChange: (o: boolean) => void }) {
  const config = useHubConfig();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<CsvAnalysis | null>(null);
  const [excel, setExcel] = useState(false);
  const [meta, setMeta] = useState({ name: "", description: "", domain: "operations" as IntelDomain, dataType: "Aggregated" as DataType, classification: "Internal" as Classification, sensitivity: "general" as Sensitivity });
  const save = useAppMutation({
    mutationFn: () => repositories.intelligence.importDataset({ ...meta, columns: analysis!.columns, rows: analysis!.rows, fileName: file!.name }),
    invalidate: ["explore"],
    success: "Dataset imported",
    onSuccess: (ds) => {
      onOpenChange(false);
      router.push(`/intelligence/data/${ds.id}`);
    },
  });
  const read = async (f: File) => {
    setFile(f);
    setExcel(false);
    setAnalysis(null);
    if (/\.xlsx?$/i.test(f.name)) return setExcel(true);
    if (f.size > 5 * 1024 * 1024) return setAnalysis({ columns: [], rows: [], errors: ["CSV files must be 5 MB or smaller in the prototype."], warnings: [] });
    setAnalysis(analyseCsv(parseCsv(await f.text())));
    setMeta((m) => ({ ...m, name: m.name || f.name.replace(/\.csv$/i, "").replace(/[-_]+/g, " ") }));
  };
  const ready = analysis && !analysis.errors.length && meta.name.trim().length >= 3;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader title="Add a dataset" description="Import a CSV file. You'll see a preview and any problems before anything is saved." />
        <DialogBody className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 border border-dashed border-line p-4">
            <FileSpreadsheet className="size-6 text-teal-strong" aria-hidden />
            <div className="min-w-0 flex-1"><p className="text-sm text-navy">{file ? file.name : "CSV file with a header row"}</p><p className="text-xs text-slate">Up to 5 MB and 5,000 rows. Excel files: save as CSV first (direct Excel import arrives with the backend import service).</p></div>
            <input ref={input} type="file" accept=".csv,text/csv,.xlsx,.xls" className="sr-only" aria-label="Choose a CSV file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void read(f); e.target.value = ""; }} />
            <Button variant="secondary" onClick={() => input.current?.click()}><Upload /> {file ? "Choose another file" : "Choose a file"}</Button>
          </div>
          {excel ? <p role="alert" className="border border-amber-fg/30 bg-amber-bg p-3 text-sm text-amber-fg">Excel files can&apos;t be read in the browser prototype. Open the file in Excel, choose File → Save As → CSV, and upload that.</p> : null}
          {analysis?.errors.length ? <ul role="alert" className="list-disc space-y-1 border border-danger-fg/30 bg-danger-bg p-3 pl-7 text-sm text-danger-fg">{analysis.errors.map((e) => <li key={e}>{e}</li>)}</ul> : null}
          {analysis?.warnings.length ? <ul className="list-disc border border-amber-fg/30 bg-amber-bg p-3 pl-7 text-sm text-amber-fg">{analysis.warnings.map((w) => <li key={w}>{w}</li>)}</ul> : null}
          {analysis && !analysis.errors.length ? (
            <>
              <div>
                <p className="mb-2 text-sm text-navy">Preview — {analysis.rows.length} {analysis.rows.length === 1 ? "row" : "rows"}, {analysis.columns.length} columns</p>
                <div className="max-h-56 overflow-auto border border-line">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-offwhite text-left"><tr>{analysis.columns.map((c) => <th key={c.name} scope="col" className="px-2 py-1.5 font-medium text-navy">{c.name}<span className="block font-normal text-slate">{c.type}</span></th>)}</tr></thead>
                    <tbody className="divide-y divide-line">{analysis.rows.slice(0, 10).map((r, i) => <tr key={i}>{r.map((v, c) => <td key={c} className="px-2 py-1.5 text-graphite">{v ?? <span className="text-slate">empty</span>}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="Dataset name" htmlFor="ds-name" className="sm:col-span-2"><Input id="ds-name" value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} /></FormField>
                <FormField label="Domain" htmlFor="ds-domain"><Select id="ds-domain" value={meta.domain} onChange={(e) => setMeta({ ...meta, domain: e.target.value as IntelDomain })}>{(config.data?.domains ?? []).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</Select></FormField>
                <FormField label="Description" htmlFor="ds-desc" className="sm:col-span-3"><Textarea id="ds-desc" rows={2} value={meta.description} onChange={(e) => setMeta({ ...meta, description: e.target.value })} /></FormField>
                <FormField label="Data type" htmlFor="ds-type"><Select id="ds-type" value={meta.dataType} onChange={(e) => setMeta({ ...meta, dataType: e.target.value as DataType })}>{DATA_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></FormField>
                <FormField label="Classification" htmlFor="ds-class"><Select id="ds-class" value={meta.classification} onChange={(e) => setMeta({ ...meta, classification: e.target.value as Classification })}>{CLASSIFICATIONS.map((t) => <option key={t}>{t}</option>)}</Select></FormField>
                <FormField label="Who can see it" htmlFor="ds-sens"><Select id="ds-sens" value={meta.sensitivity} onChange={(e) => setMeta({ ...meta, sensitivity: e.target.value as Sensitivity })}><option value="general">All employees</option><option value="finance">Financial access only</option><option value="workforce">Workforce access only</option></Select></FormField>
              </div>
            </>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!ready} pending={save.isPending} onClick={() => save.mutate(undefined)}>Import dataset</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const ACTIVITY_ICON: Record<IntelActivity["kind"], typeof Activity> = {
  "dataset-added": PlusCircle,
  "dataset-updated": RefreshCw,
  "quality-check": ShieldCheck,
  metadata: PencilLine,
  "source-refresh": RefreshCw,
  "source-connected": PlusCircle,
  "source-change": PencilLine,
  "source-error": Activity,
  "source-resolved": CheckCircle2,
};

export function ActivityList({ items, limit = 5 }: { items: IntelActivity[]; limit?: number }) {
  return items.length ? (
    <ul className="divide-y divide-line">
      {items.slice(0, limit).map((a) => {
        const Icon = ACTIVITY_ICON[a.kind];
        return (
          <li key={a.id} className="flex gap-3 py-2.5">
            <Icon className={`mt-0.5 size-5 shrink-0 ${a.ok ? "text-teal-strong" : "text-amber-fg"}`} aria-hidden />
            <span className="min-w-0"><span className="block text-sm font-medium text-navy">{a.title}</span><span className="text-xs text-slate">{a.subject} · {formatDateTime(a.createdAt)}</span></span>
          </li>
        );
      })}
    </ul>
  ) : <p className="text-sm text-slate">No activity yet.</p>;
}

type SortKey = "name" | "updated";

export function DataLibraryPage() {
  const datasets = useDatasets();
  const activity = useActivity();
  const config = useHubConfig();
  const cap = useCapability();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [domain, setDomain] = useState("all");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "name", desc: false });
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const refresh = useAppMutation({ mutationFn: (id: string) => repositories.intelligence.refreshDataset(id), invalidate: ["explore"], success: "Dataset refreshed" });
  const archive = useAppMutation({ mutationFn: (d: IntelDataset) => repositories.intelligence.updateDataset(d.id, { status: d.status === "archived" ? "active" : "archived" }), invalidate: ["explore"], success: "Dataset updated" });

  const now = new Date();
  const all = (datasets.data ?? []).map((d) => ({ d, q: qualityOf(d, now) })).map((x) => ({ ...x, status: qualityStatus(x.q) }));
  const active = all.filter((x) => x.d.status === "active");
  const term = q.trim().toLowerCase();
  const filtered = all
    .filter((x) => (domain === "all" || x.d.domain === domain) && (type === "all" || x.d.dataType === type) && (status === "all" || x.status === status || (status === "archived" && x.d.status === "archived")) && (status === "archived" || x.d.status === "active") && (!term || `${x.d.name} ${x.d.description}`.toLowerCase().includes(term)))
    .sort((a, b) => {
      const v = sort.key === "name" ? a.d.name.localeCompare(b.d.name) : a.d.lastRefreshedAt.localeCompare(b.d.lastRefreshedAt);
      return sort.desc ? -v : v;
    });
  const paged = usePaged(filtered, page, 8);
  const domains = (config.data?.domains ?? []).filter((x) => x.visible);
  const counts = { trusted: active.filter((x) => x.status === "trusted").length, review: active.filter((x) => x.status === "in-review").length, issues: active.filter((x) => x.status === "issues").length };
  const pct = (n: number) => (active.length ? Math.round((n / active.length) * 100) : 0);
  const completeness = active.length ? active.reduce((n, x) => n + x.q.completeness, 0) / active.length : 1;
  const validity = active.length ? active.reduce((n, x) => n + x.q.validity, 0) / active.length : 1;
  const domainLabel = (id: string) => domains.find((x) => x.id === id)?.label ?? id;
  const sortBtn = (key: SortKey, label: string) => <button type="button" className="inline-flex items-center gap-1 font-medium" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key === "updated" }))} aria-label={`Sort by ${label}`}>{label}<ArrowUpDown className="size-3" aria-hidden /></button>;

  return (
    <div className="space-y-5">
      <HubHero title="Data Library" description="Discover, access and manage trusted organisational data for reporting, analysis and decision-making." />
      <section aria-label="Dataset overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Layers} value={active.length} label="Total datasets" />
        <StatCard icon={Database} value={new Set(active.map((x) => x.d.domain)).size} label="Data domains" />
        <StatCard icon={CheckCircle2} value={counts.trusted} label="Trusted datasets" />
        <StatCard icon={RefreshCw} value={active.filter((x) => now.getTime() - new Date(x.d.lastRefreshedAt).getTime() < 7 * 86_400_000).length} label="Updated in the last 7 days" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <HubCard title="Browse by data domain">
            <ul className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {domains.map((dom) => (
                <li key={dom.id}>
                  <button type="button" aria-pressed={domain === dom.id} onClick={() => { setDomain(domain === dom.id ? "all" : dom.id); setPage(1); }} className={`flex h-full w-full flex-col items-start gap-2 border p-3 text-left transition-colors hover:border-teal hover:bg-mist-soft ${domain === dom.id ? "border-teal bg-mist-soft" : "border-line"}`}>
                    <IconTile icon={DOMAIN_ICON[dom.id]} className="size-9" />
                    <span className="text-sm font-medium text-navy">{dom.label}</span>
                    <span className="text-xs text-slate">{active.filter((x) => x.d.domain === dom.id).length} datasets</span>
                  </button>
                </li>
              ))}
            </ul>
          </HubCard>

          <HubCard title="Datasets" description="A curated catalogue of organisational datasets for analysis and reporting." action={cap.data?.data ? <Button variant="secondary" onClick={() => setImporting(true)}><Upload /> Add dataset</Button> : null}>
            <div className="mb-3 grid gap-2 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr]">
              <label className="relative"><span className="sr-only">Search datasets</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" aria-hidden /><Input className="pl-9" placeholder="Search datasets..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
              <Select aria-label="Domain" value={domain} onChange={(e) => { setDomain(e.target.value); setPage(1); }}><option value="all">All domains</option>{domains.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</Select>
              <Select aria-label="Data type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="all">All data types</option>{DATA_TYPES.map((t) => <option key={t}>{t}</option>)}</Select>
              <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="all">All statuses</option><option value="trusted">Trusted</option><option value="in-review">In review</option><option value="issues">Issues</option>{cap.data?.data ? <option value="archived">Archived</option> : null}</Select>
            </div>
            {datasets.isPending ? <CardSkeleton className="h-64" /> : filtered.length ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-offwhite text-left text-xs text-slate"><tr><th scope="col" className="px-3 py-2.5">{sortBtn("name", "Dataset name")}</th><th scope="col" className="px-3 py-2.5 font-medium">Domain</th><th scope="col" className="px-3 py-2.5 font-medium">Data type</th><th scope="col" className="px-3 py-2.5">{sortBtn("updated", "Last updated")}</th><th scope="col" className="px-3 py-2.5 font-medium">Status</th><th scope="col" className="px-3 py-2.5 font-medium"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {paged.rows.map(({ d, status: st }) => (
                        <tr key={d.id} className="hover:bg-offwhite">
                          <td className="px-3 py-2.5"><Link href={`/intelligence/data/${d.id}`} className="flex items-center gap-2 font-medium text-navy hover:text-teal-strong"><IconTile icon={DOMAIN_ICON[d.domain]} className="size-7 [&>svg]:size-4" />{d.name}</Link></td>
                          <td className="px-3 py-2.5"><Badge tone="teal">{domainLabel(d.domain)}</Badge></td>
                          <td className="px-3 py-2.5 text-graphite">{d.dataType}</td>
                          <td className="px-3 py-2.5 text-graphite">{formatDateTime(d.lastRefreshedAt)}</td>
                          <td className="px-3 py-2.5">{d.status === "archived" ? <Badge>Archived</Badge> : <QualityBadge status={st} />}</td>
                          <td className="px-3 py-2.5 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${d.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => router.push(`/intelligence/data/${d.id}`)}>Open</DropdownMenuItem>
                                {cap.data?.data && !MODULE_DATASETS.has(d.id) ? (
                                  <>
                                    <DropdownMenuItem onSelect={() => refresh.mutate(d.id)}>Refresh now</DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => archive.mutate(d)}>{d.status === "archived" ? "Restore" : "Archive"}</DropdownMenuItem>
                                  </>
                                ) : null}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={paged.page} pages={paged.pages} onPage={setPage} total={filtered.length} shown={paged.shown} noun="datasets" />
              </>
            ) : <NoResults onReset={() => { setQ(""); setDomain("all"); setType("all"); setStatus("all"); }} />}
          </HubCard>
        </div>

        <div className="space-y-5">
          <HubCard title="Data quality overview" description="Measured on every dataset: completeness, type validity and freshness.">
            {active.length ? (
              <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
                <SegmentDonut segments={[{ label: "Trusted", value: counts.trusted }, { label: "In review", value: counts.review }, { label: "Issues", value: counts.issues }]} centre={`${pct(counts.trusted)}%`} caption="Trusted" size={150} />
                <dl className="w-full space-y-2 text-sm">
                  <div className="flex justify-between"><dt className="text-graphite">Trusted (all checks pass)</dt><dd className="text-navy tabular-nums">{counts.trusted} · {pct(counts.trusted)}%</dd></div>
                  <div className="flex justify-between"><dt className="text-graphite">In review (small gaps)</dt><dd className="text-navy tabular-nums">{counts.review} · {pct(counts.review)}%</dd></div>
                  <div className="flex justify-between"><dt className="text-graphite">Issues</dt><dd className="text-navy tabular-nums">{counts.issues} · {pct(counts.issues)}%</dd></div>
                  <div className="flex justify-between border-t border-line pt-2"><dt className="text-slate">Average completeness</dt><dd className="text-navy tabular-nums">{(completeness * 100).toFixed(1)}%</dd></div>
                  <div className="flex justify-between"><dt className="text-slate">Average validity</dt><dd className="text-navy tabular-nums">{(validity * 100).toFixed(1)}%</dd></div>
                </dl>
              </div>
            ) : <EmptyState title="No datasets yet" description="Add a dataset to see its quality." />}
          </HubCard>
          <HubCard title="Recent activity"><ActivityList items={activity.data ?? []} /></HubCard>
        </div>
      </div>
      {importing ? <ImportDialog onOpenChange={setImporting} /> : null}
      <p className="text-xs text-slate">Updated {relativeTime(new Date().toISOString())}. Datasets from finance, HR, procurement, CRM and telematics are simulated; LOGIC ONE datasets are read live.</p>
    </div>
  );
}

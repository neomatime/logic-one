"use client";

import { Archive, ArrowLeft, Download, History, Lock, PencilLine, RefreshCw, ShieldCheck, Table2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CardSkeleton, EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation, useUsers } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { qualityOf, qualityStatus, SENSITIVITY_LABEL } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import { downloadTextFile, toCsv } from "@/lib/utils";
import type { Classification, IntelDataset } from "@/types/intelligence";
import { useCapability, useDashboards, useDatasets, useHubConfig, useReports, useSources } from "../hooks";
import { QualityBadge } from "./data-library";
import { DOMAIN_ICON, HubCard, IconTile } from "./hub-ui";

/** Datasets read live from LOGIC ONE modules can't be edited or refreshed by hand. */
export const MODULE_DATASETS = new Set(["ds-learning", "ds-compliance", "ds-kpis"]);

function EditDialog({ ds, onOpenChange }: { ds: IntelDataset; onOpenChange: (o: boolean) => void }) {
  const [meta, setMeta] = useState({ name: ds.name, description: ds.description, classification: ds.classification });
  const save = useAppMutation({ mutationFn: () => repositories.intelligence.updateDataset(ds.id, meta), invalidate: ["explore"], success: "Dataset details saved", onSuccess: () => onOpenChange(false) });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Edit dataset details" description="Changes are recorded in the activity log." />
        <DialogBody className="space-y-4">
          <FormField label="Name" htmlFor="dse-name"><Input id="dse-name" value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} /></FormField>
          <FormField label="Description" htmlFor="dse-desc"><Textarea id="dse-desc" rows={3} value={meta.description} onChange={(e) => setMeta({ ...meta, description: e.target.value })} /></FormField>
          <FormField label="Classification" htmlFor="dse-class"><Select id="dse-class" value={meta.classification} onChange={(e) => setMeta({ ...meta, classification: e.target.value as Classification })}>{["Public", "Internal", "Confidential", "Restricted"].map((c) => <option key={c}>{c}</option>)}</Select></FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={meta.name.trim().length < 3} pending={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DatasetDetail({ id }: { id: string }) {
  const datasets = useDatasets();
  const sources = useSources();
  const dashboards = useDashboards();
  const reports = useReports();
  const config = useHubConfig();
  const users = useUsers();
  const cap = useCapability();
  const [editing, setEditing] = useState(false);
  const ds = datasets.data?.find((x) => x.id === id);
  const refresh = useAppMutation({ mutationFn: () => repositories.intelligence.refreshDataset(id), invalidate: ["explore"], success: "Dataset refreshed" });
  const archive = useAppMutation({ mutationFn: () => repositories.intelligence.updateDataset(id, { status: ds?.status === "archived" ? "active" : "archived" }), invalidate: ["explore"], success: ds?.status === "archived" ? "Dataset restored" : "Dataset archived" });

  if (datasets.isPending) return <CardSkeleton className="h-96" />;
  if (!ds) return <EmptyState icon={Table2} title="Dataset not available" description="It doesn't exist or you don't have access to it." action={<Button asChild variant="secondary"><Link href="/intelligence/data">Back to the Data Library</Link></Button>} />;

  const q = qualityOf(ds, new Date());
  const status = qualityStatus(q);
  const source = sources.data?.find((s) => s.id === ds.sourceId);
  const owner = users.data?.find((u) => u.id === ds.ownerUserId);
  const live = MODULE_DATASETS.has(ds.id);
  const manage = cap.data?.data && !live;
  const exportCsv = () => downloadTextFile(`${ds.name.replace(/\W+/g, "-").toLowerCase()}.csv`, toCsv(ds.rows.map((r) => Object.fromEntries(ds.columns.map((c, i) => [c.name, r[i] ?? ""])))));
  const check = (label: string, ok: boolean, detail: string) => (
    <li className="flex items-start gap-3 py-2"><span className={`mt-1 size-2.5 shrink-0 rounded-full ${ok ? "bg-teal" : "bg-[#e0a526]"}`} aria-hidden /><span><span className="block text-sm text-navy">{label}: {ok ? "passed" : "needs attention"}</span><span className="text-xs text-slate">{detail}</span></span></li>
  );

  return (
    <div className="space-y-5">
      <Link href="/intelligence/data" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Data Library</Link>
      <header className="flex flex-wrap items-start gap-4 border border-line bg-white p-5">
        <IconTile icon={DOMAIN_ICON[ds.domain]} className="size-14 [&>svg]:size-7" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-light text-navy">{ds.name}</h1>
          <p className="text-[15px] text-slate">{ds.description}</p>
          <p className="mt-2 flex flex-wrap items-center gap-2">{ds.status === "archived" ? <Badge>Archived</Badge> : <QualityBadge status={status} />}{live ? <Badge tone="teal">Live from LOGIC ONE</Badge> : source?.mode === "simulated" ? <Badge>Simulated data</Badge> : null}<Badge tone="info">{ds.classification}</Badge></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportCsv}><Download /> Export CSV</Button>
          {manage ? <Button variant="secondary" pending={refresh.isPending} onClick={() => refresh.mutate(undefined)}><RefreshCw /> Refresh</Button> : null}
          {manage ? <Button variant="ghost" onClick={() => setEditing(true)}><PencilLine /> Edit</Button> : null}
          {manage ? <Button variant="ghost" pending={archive.isPending} onClick={() => archive.mutate(undefined)}><Archive /> {ds.status === "archived" ? "Restore" : "Archive"}</Button> : null}
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <HubCard title="Data preview" description={`${ds.rows.length} records · first ${Math.min(ds.rows.length, 20)} shown`}>
            <div className="max-h-[420px] overflow-auto border border-line" tabIndex={0} role="region" aria-label="Data preview table">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-offwhite text-left text-xs text-slate"><tr>{ds.columns.map((c) => <th key={c.name} scope="col" className="px-3 py-2 font-medium">{c.name}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">{ds.rows.slice(0, 20).map((r, i) => <tr key={i}>{r.map((v, c) => <td key={c} className={`px-3 py-1.5 tabular-nums ${v === null ? "bg-amber-bg text-amber-fg" : "text-graphite"}`}>{v === null ? "empty" : typeof v === "number" ? v.toLocaleString("en-ZA") : v}</td>)}</tr>)}</tbody>
              </table>
            </div>
          </HubCard>
          <HubCard title="Columns">
            <ul className="grid gap-2 sm:grid-cols-2">{ds.columns.map((c) => <li key={c.name} className="flex items-center justify-between border border-line px-3 py-2 text-sm"><span className="text-navy">{c.name}</span><Badge>{c.type}</Badge></li>)}</ul>
          </HubCard>
          <HubCard title="Refresh & import history" icon={History}>
            <ol className="divide-y divide-line text-sm">
              {[...ds.refreshes].reverse().slice(0, 8).map((r, i) => <li key={i} className="flex justify-between gap-3 py-2"><span className="text-navy">{r.note}</span><span className="text-xs text-slate">{formatDateTime(r.at)} · {r.records} records</span></li>)}
              {ds.imports.map((im, i) => <li key={`im-${i}`} className="flex justify-between gap-3 py-2"><span className="text-navy">Imported {im.fileName}</span><span className="text-xs text-slate">{formatDateTime(im.at)} · {im.records} records</span></li>)}
            </ol>
          </HubCard>
        </div>
        <div className="space-y-5">
          <HubCard title="Data quality" icon={ShieldCheck} description="Measured from the records on every load.">
            <ul className="divide-y divide-line">
              {check("Completeness", q.completeness === 1, `${(q.completeness * 100).toFixed(1)}% of values are filled in`)}
              {check("Validity", q.validity === 1, `${(q.validity * 100).toFixed(1)}% of values match their column type`)}
              {check("Freshness", q.fresh, `Last refreshed ${formatDateTime(ds.lastRefreshedAt)}; expected every ${ds.refreshDays} ${ds.refreshDays === 1 ? "day" : "days"}`)}
            </ul>
            {q.issues.length ? <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-amber-fg">{q.issues.map((i) => <li key={i}>{i}</li>)}</ul> : null}
          </HubCard>
          <HubCard title="About this dataset">
            <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              <dt className="text-slate">Owner</dt><dd className="text-navy">{owner ? `${owner.firstName} ${owner.lastName}` : "—"}</dd>
              <dt className="text-slate">Domain</dt><dd className="text-navy">{config.data?.domains.find((d) => d.id === ds.domain)?.label}</dd>
              <dt className="text-slate">Source</dt><dd>{source ? <Link href={`/intelligence/sources/${source.id}`} className="text-navy hover:text-teal-strong hover:underline">{source.name}</Link> : "—"}</dd>
              <dt className="text-slate">Data type</dt><dd className="text-navy">{ds.dataType}</dd>
              <dt className="text-slate">Records</dt><dd className="text-navy tabular-nums">{ds.rows.length}</dd>
              <dt className="text-slate">Access</dt><dd className="flex items-center gap-1.5 text-navy"><Lock className="size-3.5 text-slate" aria-hidden />{SENSITIVITY_LABEL[ds.sensitivity]}{ds.sensitivity !== "general" ? " (permission needed)" : ""}</dd>
            </dl>
          </HubCard>
          <HubCard title="Used by">
            <p className="mb-1 text-xs text-slate">Dashboards</p>
            <ul className="mb-3 space-y-1 text-sm">{(dashboards.data ?? []).filter((d) => d.datasetIds.includes(ds.id)).map((d) => <li key={d.id}><Link href={`/intelligence/dashboards/${d.id}`} className="text-navy hover:text-teal-strong hover:underline">{d.title}</Link></li>)}</ul>
            <p className="mb-1 text-xs text-slate">Reports</p>
            <ul className="space-y-1 text-sm">{(reports.data ?? []).filter((r) => r.datasetIds.includes(ds.id)).map((r) => <li key={r.id}><Link href={`/intelligence/reports/${r.id}`} className="text-navy hover:text-teal-strong hover:underline">{r.title} · {r.period}</Link></li>)}</ul>
          </HubCard>
        </div>
      </div>
      {editing ? <EditDialog ds={ds} onOpenChange={setEditing} /> : null}
    </div>
  );
}

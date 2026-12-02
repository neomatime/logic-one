"use client";

import { ArrowLeft, Clock, Database, Download, Gauge, MonitorPlay, Pin, Settings2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CardSkeleton, EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { formatValue, METRICS, monthLabel, PERIOD_LABEL, periodMonths, snapshot, value, window, type Period } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import { downloadTextFile, toCsv } from "@/lib/utils";
import type { IntelDashboard, MetricKey } from "@/types/intelligence";
import { useBusinessData, useCapability, useDashboards, useDatasets, useSources, useUserState } from "../hooks";
import { freshness } from "./dashboards-page";
import { DOMAIN_ICON, HubCard, IconTile, MetricCard, SensitivityBadge, TrendChart } from "./hub-ui";

function EmbedDialog({ d, onOpenChange }: { d: IntelDashboard; onOpenChange: (o: boolean) => void }) {
  const [url, setUrl] = useState(d.embedUrl ?? "");
  const save = useAppMutation({ mutationFn: () => repositories.intelligence.updateDashboard(d.id, { embedUrl: url.trim() || null }), invalidate: ["explore"], success: "Dashboard updated", onSuccess: () => onOpenChange(false) });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Embed a Power BI report" description="Show a published Power BI report instead of the native charts. Viewers still need access in Power BI." />
        <DialogBody>
          <FormField label="Power BI embed link" htmlFor="embed-url" hint="https://app.powerbi.com/… — leave empty to use the native charts"><Input id="embed-url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} /></FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button pending={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DashboardDetail({ id }: { id: string }) {
  const dashboards = useDashboards();
  const data = useBusinessData();
  const sources = useSources();
  const datasets = useDatasets();
  const state = useUserState();
  const cap = useCapability();
  const [period, setPeriod] = useState<Period>("6m");
  const [embedding, setEmbedding] = useState(false);
  const pinned = state.data?.pinnedDashboardIds.includes(id) ?? false;
  const pin = useAppMutation({ mutationFn: () => repositories.intelligence.setPinned(id, !pinned), invalidate: ["explore"], success: pinned ? "Unpinned" : "Pinned" });
  const d = dashboards.data?.find((x) => x.id === id);

  useEffect(() => {
    if (d) void repositories.intelligence.recordView("dashboard", d.id);
  }, [d]);

  if (dashboards.isPending || data.isPending) return <div className="space-y-4"><CardSkeleton className="h-24" /><CardSkeleton className="h-72" /></div>;
  if (!d) return <EmptyState icon={Gauge} title="Dashboard not available" description="It doesn't exist or you don't have access to its data." action={<Button asChild variant="secondary"><Link href="/intelligence/dashboards">Back to dashboards</Link></Button>} />;

  const biz = data.data!;
  const months = window(biz.months, periodMonths(period));
  const visible = (k: MetricKey) => biz.visibleMetrics.includes(k);
  const metricsUsed = [...new Set(d.widgets.flatMap((w) => w.metrics))].filter(visible);
  const kpiKeys = metricsUsed.filter((k) => k !== "learningCompletion" && k !== "complianceCompletion").slice(0, 4);
  const fresh = freshness(d, sources.data ?? []);
  const srcs = (sources.data ?? []).filter((s) => d.sourceIds.includes(s.id));
  const sets = (datasets.data ?? []).filter((x) => d.datasetIds.includes(x.id));
  const rowsFor = (keys: MetricKey[]) => months.map((m) => ({ month: m.month, ...Object.fromEntries(keys.map((k) => [k, value(m, k)])) }));
  const exportCsv = () => {
    const keys = metricsUsed.filter((k) => k !== "learningCompletion" && k !== "complianceCompletion");
    downloadTextFile(`${d.title.replace(/\W+/g, "-").toLowerCase()}-${months[0]?.month}-to-${months[months.length - 1]?.month}.csv`, toCsv(months.map((m) => ({ Month: m.month, ...Object.fromEntries(keys.map((k) => [METRICS[k].label, Math.round(value(m, k) * 100) / 100])) }))));
  };

  return (
    <div className="space-y-5">
      <Link href="/intelligence/dashboards" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Dashboards</Link>
      <header className="flex flex-wrap items-start gap-4 border border-line bg-white p-5">
        <IconTile icon={DOMAIN_ICON[d.domain]} className="size-14 [&>svg]:size-7" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-light text-navy">{d.title}</h1>
          <p className="text-[15px] text-slate">{d.description}</p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate">
            <Badge tone="teal">{d.status === "live" ? "Live" : d.status}</Badge><SensitivityBadge sensitivity={d.sensitivity} />
            <span className="flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{fresh ? `Last refreshed ${formatDateTime(fresh)}` : "Awaiting first refresh"}</span>
            <span>· {monthLabel(months[0]!.month, "long")} – {monthLabel(months[months.length - 1]!.month, "long")}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Reporting period" className="w-40" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>{(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}</Select>
          <Button variant="secondary" aria-pressed={pinned} pending={pin.isPending} onClick={() => pin.mutate(undefined)}><Pin className={pinned ? "fill-teal text-teal" : ""} />{pinned ? "Unpin" : "Pin"}</Button>
          <Button variant="secondary" onClick={exportCsv}><Download /> Export CSV</Button>
          {cap.data?.data ? <Button variant="ghost" onClick={() => setEmbedding(true)}><Settings2 /> Embed</Button> : null}
        </div>
      </header>

      {d.embedUrl ? (
        <HubCard title="Embedded Power BI report" icon={MonitorPlay} description="Shown from Power BI. Access is checked by Power BI as well as LOGIC ONE.">
          <iframe title={`${d.title} (Power BI)`} src={d.embedUrl} className="h-[560px] w-full border border-line" allowFullScreen />
        </HubCard>
      ) : (
        <>
          {kpiKeys.length ? <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{kpiKeys.map((k) => <MetricCard key={k} snap={snapshot(biz.months, k)!} icon={Gauge} />)}</section> : null}
          {d.widgets.map((w) => {
            const keys = w.metrics.filter(visible);
            if (!keys.length) return null;
            if (w.chart === "kpi") {
              return (
                <HubCard key={w.id} title={w.title}>
                  <dl className="grid gap-px bg-line sm:grid-cols-3">
                    {keys.map((k) => {
                      const v = k === "learningCompletion" ? biz.learningCompletion : k === "complianceCompletion" ? biz.complianceCompletion : snapshot(biz.months, k)?.current ?? null;
                      return <div key={k} className="bg-white p-4"><dt className="text-xs text-slate">{METRICS[k].label}</dt><dd className="text-2xl font-medium text-navy tabular-nums">{v === null ? "—" : formatValue(k, v)}</dd><dd className="text-[11px] text-slate">{METRICS[k].source}</dd></div>;
                    })}
                  </dl>
                </HubCard>
              );
            }
            if (w.chart === "table") {
              return (
                <HubCard key={w.id} title={w.title}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-offwhite text-left text-xs text-slate"><tr><th scope="col" className="px-3 py-2 font-medium">Month</th>{keys.map((k) => <th key={k} scope="col" className="px-3 py-2 text-right font-medium">{METRICS[k].label}</th>)}</tr></thead>
                      <tbody className="divide-y divide-line">{[...months].reverse().map((m) => <tr key={m.month}><td className="px-3 py-2 text-navy">{monthLabel(m.month, "long")}</td>{keys.map((k) => <td key={k} className="px-3 py-2 text-right text-graphite tabular-nums">{formatValue(k, value(m, k))}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                </HubCard>
              );
            }
            return <HubCard key={w.id} title={w.title}><TrendChart rows={rowsFor(keys)} metrics={keys} kind={w.chart} /></HubCard>;
          })}
        </>
      )}

      <HubCard title="Data behind this dashboard" icon={Database}>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs text-slate">Sources</p>
            <ul className="space-y-1.5 text-sm">{srcs.map((s) => <li key={s.id} className="flex items-center gap-2"><Link href={`/intelligence/sources/${s.id}`} className="text-navy hover:text-teal-strong hover:underline">{s.name}</Link>{s.mode === "simulated" ? <Badge>Simulated</Badge> : s.mode === "module" ? <Badge tone="teal">Live from LOGIC ONE</Badge> : null}{s.status !== "connected" ? <Badge tone="amber">{s.status}</Badge> : null}</li>)}</ul>
          </div>
          <div>
            <p className="mb-2 text-xs text-slate">Datasets</p>
            <ul className="space-y-1.5 text-sm">{sets.length ? sets.map((x) => <li key={x.id}><Link href={`/intelligence/data/${x.id}`} className="text-navy hover:text-teal-strong hover:underline">{x.name}</Link></li>) : <li className="text-slate">No datasets you can access.</li>}</ul>
          </div>
        </div>
      </HubCard>
      {embedding ? <EmbedDialog d={d} onOpenChange={setEmbedding} /> : null}
    </div>
  );
}

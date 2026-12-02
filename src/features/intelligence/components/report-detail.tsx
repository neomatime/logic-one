"use client";

import { Archive, ArrowLeft, CalendarClock, Download, FileText, History, Plus, Share2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CardSkeleton, EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation, useUsers } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatValue, METRICS, value } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import { downloadBlob, downloadTextFile, toCsv } from "@/lib/utils";
import type { IntelReport } from "@/types/intelligence";
import { useBusinessData, useCapability, useDashboards, useDatasets, useHubConfig, useReports } from "../hooks";
import { DOMAIN_ICON, HubCard, IconTile, SensitivityBadge, TrendChart } from "./hub-ui";
import { latestVersion, periodLabel, periodValue, PublishDialog, TYPE_LABEL } from "./reports-page";

/** The period before a month ("2026-11" → "2026-10") or a quarter ("2026-Q1" → "2025-Q4"). */
function previousPeriod(p: string) {
  const q = /^(\d{4})-Q(\d)$/.exec(p);
  if (q) return Number(q[2]) === 1 ? `${Number(q[1]) - 1}-Q4` : `${q[1]}-Q${Number(q[2]) - 1}`;
  const d = new Date(`${p}-01T12:00:00`);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 7);
}

function ShareDialog({ report, onOpenChange }: { report: IntelReport; onOpenChange: (o: boolean) => void }) {
  const users = useUsers();
  const [sel, setSel] = useState<string[]>([]);
  const share = useAppMutation({
    mutationFn: () => repositories.intelligence.shareReport(report.id, sel),
    invalidate: ["explore", "system"],
    onSuccess: ({ refused }) => {
      const names = refused.map((id) => users.data?.find((u) => u.id === id)).filter(Boolean).map((u) => `${u!.firstName} ${u!.lastName}`);
      if (refused.length) toast.warning(`Shared, but ${names.join(", ")} ${refused.length === 1 ? "doesn't" : "don't"} have access to this report and ${refused.length === 1 ? "was" : "were"} left out.`);
      else toast.success("Report shared");
      onOpenChange(false);
    },
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Share report" description="People are notified in LOGIC ONE. Anyone without access to this report's data is left out automatically." />
        <DialogBody>
          <ul className="max-h-80 divide-y divide-line overflow-auto border border-line">
            {(users.data ?? []).filter((u) => u.status === "active").map((u) => (
              <li key={u.id}>
                <label className="flex cursor-pointer items-center gap-3 p-2.5 text-sm">
                  <Checkbox checked={sel.includes(u.id)} onCheckedChange={(v) => setSel((s) => (v ? [...s, u.id] : s.filter((x) => x !== u.id)))} aria-label={`Share with ${u.firstName} ${u.lastName}`} />
                  <span className="text-navy">{u.firstName} {u.lastName}</span><span className="text-xs text-slate">{u.jobTitle}</span>
                  {report.sharedWith.includes(u.id) ? <Badge tone="teal">Shared</Badge> : null}
                </label>
              </li>
            ))}
          </ul>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!sel.length} pending={share.isPending} onClick={() => share.mutate(undefined)}>Share</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReportDetail({ id }: { id: string }) {
  const reports = useReports();
  const data = useBusinessData();
  const dashboards = useDashboards();
  const datasets = useDatasets();
  const config = useHubConfig();
  const users = useUsers();
  const cap = useCapability();
  const [sharing, setSharing] = useState(false);
  const [editioning, setEditioning] = useState(false);
  const r = reports.data?.find((x) => x.id === id);
  const archive = useAppMutation({ mutationFn: () => repositories.intelligence.setReportStatus(id, r?.status === "archived" ? "published" : "archived"), invalidate: ["explore"], success: r?.status === "archived" ? "Report restored" : "Report archived" });

  useEffect(() => {
    if (r) void repositories.intelligence.recordView("report", r.id);
  }, [r]);

  if (reports.isPending) return <CardSkeleton className="h-96" />;
  if (!r) return <EmptyState icon={FileText} title="Report not available" description="It doesn't exist or you don't have access to its data." action={<Button asChild variant="secondary"><Link href="/intelligence/reports">Back to reports</Link></Button>} />;

  const biz = data.data;
  const metrics = r.metrics.filter((k) => biz?.visibleMetrics.includes(k));
  const prev = previousPeriod(r.period);
  const name = (uid: string) => { const u = users.data?.find((x) => x.id === uid); return u ? `${u.firstName} ${u.lastName}` : "—"; };
  const months = biz ? biz.months.filter((m) => m.month <= (/Q\d$/.test(r.period) ? `${r.period.slice(0, 4)}-${String(Number(r.period.slice(-1)) * 3).padStart(2, "0")}` : r.period)).slice(-6) : [];
  const chartKeys = metrics.filter((k) => METRICS[k].unit === METRICS[metrics[0]!]?.unit).slice(0, 2);

  const download = async (versionId: string) => {
    const file = await repositories.intelligence.getReportFile(r.id, versionId);
    if (file) return downloadBlob(file.fileName, file.blob);
    if (!biz || !metrics.length) return toast.error("This edition has no file and no figures you can export.");
    downloadTextFile(`${r.title.replace(/\W+/g, "-").toLowerCase()}-${r.period}.csv`, toCsv(metrics.map((k) => ({ Metric: METRICS[k].label, [periodLabel(r.period)]: periodValue(biz.months, k, r.period) ?? "", [periodLabel(prev)]: periodValue(biz.months, k, prev) ?? "" }))));
  };

  return (
    <div className="space-y-5">
      <Link href="/intelligence/reports" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Reports</Link>
      <header className="flex flex-wrap items-start gap-4 border border-line bg-white p-5">
        <IconTile icon={DOMAIN_ICON[r.domain]} className="size-14 [&>svg]:size-7" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-light text-navy">{r.title}</h1>
          <p className="text-[15px] text-slate">{r.description}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-slate">Reporting period</dt><dd className="text-navy">{periodLabel(r.period)}</dd></div>
            <div><dt className="text-xs text-slate">Department · type</dt><dd className="text-navy">{config.data?.domains.find((d) => d.id === r.domain)?.label ?? "Executive"} · {TYPE_LABEL[r.type]}</dd></div>
            <div><dt className="text-xs text-slate">Owner</dt><dd className="text-navy">{name(r.ownerUserId)}</dd></div>
            <div><dt className="text-xs text-slate">Published</dt><dd className="text-navy">{formatDate(latestVersion(r).publishedAt)} · version {latestVersion(r).version}</dd></div>
            <div><dt className="text-xs text-slate">Access</dt><dd className="flex gap-1.5">{r.sensitivity === "general" ? <span className="text-navy">All employees</span> : <SensitivityBadge sensitivity={r.sensitivity} />}{r.status !== "published" ? <Badge>{r.status}</Badge> : null}</dd></div>
          </dl>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => download(latestVersion(r).id)}><Download /> Download</Button>
          <Button variant="secondary" onClick={() => setSharing(true)}><Share2 /> Share</Button>
          <Button asChild variant="secondary"><Link href={`/intelligence/schedules?report=${r.id}`}><CalendarClock /> Schedule</Link></Button>
          {cap.data?.publish ? <Button variant="ghost" onClick={() => setEditioning(true)}><Plus /> New edition</Button> : null}
          {cap.data?.publish ? <Button variant="ghost" pending={archive.isPending} onClick={() => archive.mutate(undefined)}><Archive /> {r.status === "archived" ? "Restore" : "Archive"}</Button> : null}
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <HubCard title="Report preview" description={metrics.length ? `Figures for ${periodLabel(r.period)}, calculated from the same data as the dashboards.` : undefined}>
          {metrics.length && biz ? (
            <>
              <table className="w-full text-sm">
                <thead className="bg-offwhite text-left text-xs text-slate"><tr><th scope="col" className="px-3 py-2 font-medium">Measure</th><th scope="col" className="px-3 py-2 text-right font-medium">{periodLabel(r.period)}</th><th scope="col" className="px-3 py-2 text-right font-medium">{periodLabel(prev)}</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {metrics.map((k) => {
                    const cur = periodValue(biz.months, k, r.period);
                    const before = periodValue(biz.months, k, prev);
                    return <tr key={k}><td className="px-3 py-2 text-navy">{METRICS[k].label}</td><td className="px-3 py-2 text-right text-navy tabular-nums">{cur === null ? "—" : formatValue(k, cur)}</td><td className="px-3 py-2 text-right text-slate tabular-nums">{before === null ? "—" : formatValue(k, before)}</td></tr>;
                  })}
                </tbody>
              </table>
              {chartKeys.length ? <div className="mt-4"><TrendChart rows={months.map((m) => ({ month: m.month, ...Object.fromEntries(chartKeys.map((k) => [k, value(m, k)])) }))} metrics={chartKeys} kind="bar" height={220} /></div> : null}
            </>
          ) : latestVersion(r).fileName ? (
            <p className="text-sm text-graphite">This edition is a file: <strong className="font-medium">{latestVersion(r).fileName}</strong>. {latestVersion(r).documentId ? <>It lives in <Link href={`/documents?doc=${latestVersion(r).documentId}`} className="text-teal-strong underline underline-offset-2">Documents</Link> and is referenced here, not copied.</> : "Use Download to open it."}</p>
          ) : <p className="text-sm text-slate">No preview is available for your access level.</p>}
        </HubCard>

        <div className="space-y-5">
          <HubCard title="Version history" icon={History}>
            <ol id="versions" className="divide-y divide-line">
              {[...r.versions].reverse().map((v) => (
                <li key={v.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1"><span className="block text-navy">Version {v.version} · {v.note}</span><span className="text-xs text-slate">{formatDateTime(v.publishedAt)} by {name(v.publishedBy)}{v.documentId ? " · from Documents" : v.fileName ? ` · ${v.fileName}` : " · generated"}</span></span>
                  <Button size="sm" variant="ghost" aria-label={`Download version ${v.version}`} onClick={() => download(v.id)}><Download /></Button>
                </li>
              ))}
            </ol>
          </HubCard>
          <HubCard title="Related">
            <p className="mb-1 text-xs text-slate">Dashboards</p>
            <ul className="mb-3 space-y-1 text-sm">{(dashboards.data ?? []).filter((d) => r.dashboardIds.includes(d.id)).map((d) => <li key={d.id}><Link href={`/intelligence/dashboards/${d.id}`} className="text-navy hover:text-teal-strong hover:underline">{d.title}</Link></li>)}{!r.dashboardIds.length ? <li className="text-slate">None</li> : null}</ul>
            <p className="mb-1 text-xs text-slate">Datasets</p>
            <ul className="space-y-1 text-sm">{(datasets.data ?? []).filter((d) => r.datasetIds.includes(d.id)).map((d) => <li key={d.id}><Link href={`/intelligence/data/${d.id}`} className="text-navy hover:text-teal-strong hover:underline">{d.name}</Link></li>)}{!r.datasetIds.length ? <li className="text-slate">None</li> : null}</ul>
            {r.sharedWith.length ? <p className="mt-3 text-xs text-slate">Shared with {r.sharedWith.map(name).join(", ")}.</p> : null}
          </HubCard>
        </div>
      </div>
      {sharing ? <ShareDialog report={r} onOpenChange={setSharing} /> : null}
      {editioning ? <PublishDialog report={r} onOpenChange={setEditioning} /> : null}
    </div>
  );
}

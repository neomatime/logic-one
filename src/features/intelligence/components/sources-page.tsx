"use client";

import { AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, Clock, Database, Pause, Play, PlugZap, Plus, RefreshCw, Search, Unplug } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { SegmentDonut } from "@/components/charts/charts";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { CardSkeleton, EmptyState, NoResults } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useUsers } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { IntelSource, SourceStatus, SourceType } from "@/types/intelligence";
import { useActivity, useCapability, useDatasets, useHubConfig, useSources } from "../hooks";
import { ActivityList } from "./data-library";
import { DOMAIN_ICON, HubCard, HubHero, IconTile, StatCard } from "./hub-ui";

const STATUS: Record<SourceStatus, { label: string; tone: "teal" | "amber" | "danger" | "neutral" }> = { connected: { label: "Connected", tone: "teal" }, pending: { label: "Pending", tone: "amber" }, error: { label: "Error", tone: "danger" }, paused: { label: "Paused", tone: "neutral" }, disconnected: { label: "Disconnected", tone: "neutral" } };
const TYPES: SourceType[] = ["ERP / finance", "HR system", "CRM", "Procurement", "Project tool", "Telematics", "Database", "API", "Reporting tool", "File import"];

/** Shows the result of the latest action (test, refresh, pause…) as a notification. */
function report(s: IntelSource) {
  const last = s.history[s.history.length - 1];
  if (last) (last.ok ? toast.success : toast.error)(last.message);
}

export function SourceStatusBadge({ s }: { s: IntelSource }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Badge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Badge>
      {s.mode === "simulated" ? <Badge title="Stands in for a system that isn't connected yet">Simulated</Badge> : s.mode === "module" ? <Badge tone="teal">Live</Badge> : null}
    </span>
  );
}

function AddSourceDialog({ onOpenChange }: { onOpenChange: (o: boolean) => void }) {
  const config = useHubConfig();
  const router = useRouter();
  const [f, setF] = useState({ name: "", type: "ERP / finance" as SourceType, category: "finance" as IntelSource["category"], refreshFrequency: "daily" as IntelSource["refreshFrequency"], description: "" });
  const save = useAppMutation({ mutationFn: () => repositories.intelligence.createSource(f), invalidate: ["explore"], success: "Data source registered", onSuccess: (s) => { onOpenChange(false); router.push(`/intelligence/sources/${s.id}`); } });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Add a data source" description="Register the system here. Its credentials are set up by an administrator in the secure backend and are never entered in, or shown by, the browser." />
        <DialogBody className="space-y-4">
          <FormField label="Name" htmlFor="src-name" hint="e.g. Sage Intacct, SAP SuccessFactors, Salesforce"><Input id="src-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Type" htmlFor="src-type"><Select id="src-type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as SourceType })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</Select></FormField>
            <FormField label="Business function" htmlFor="src-cat"><Select id="src-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as IntelSource["category"] })}>{(config.data?.domains ?? []).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}<option value="platform">Platform / other</option></Select></FormField>
            <FormField label="Refresh" htmlFor="src-freq"><Select id="src-freq" value={f.refreshFrequency} onChange={(e) => setF({ ...f, refreshFrequency: e.target.value as IntelSource["refreshFrequency"] })}><option value="hourly">Hourly</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="manual">Manual</option></Select></FormField>
          </div>
          <FormField label="What it provides" htmlFor="src-desc"><Textarea id="src-desc" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></FormField>
          <p className="text-xs text-slate">New sources start as Pending. In the prototype no real connection is made.</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={f.name.trim().length < 2} pending={save.isPending} onClick={() => save.mutate(undefined)}>Register source</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SourcesPage() {
  const sources = useSources();
  const activity = useActivity();
  const config = useHubConfig();
  const cap = useCapability();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [adding, setAdding] = useState(false);
  const act = useAppMutation({ mutationFn: ({ id, a }: { id: string; a: "test" | "refresh" | "pause" | "resume" }) => repositories.intelligence.sourceAction(id, a), invalidate: ["explore"], onSuccess: report });
  const all = sources.data ?? [];
  const term = q.trim().toLowerCase();
  const filtered = all.filter((s) => (type === "all" || s.type === type) && (status === "all" || s.status === status) && (!term || `${s.name} ${s.description}`.toLowerCase().includes(term)));
  const n = (st: SourceStatus) => all.filter((s) => s.status === st).length;
  const pct = (x: number) => (all.length ? Math.round((x / all.length) * 100) : 0);
  const categories = [...(config.data?.domains ?? []).map((d) => ({ id: d.id as IntelSource["category"], label: d.label })), { id: "platform" as const, label: "LOGIC ONE & files" }];

  return (
    <div className="space-y-5">
      <HubHero title="Data Sources" description="Access and manage your organisational data sources and integrations.">
        {cap.data?.data ? <Button className="mt-5" onClick={() => setAdding(true)}><Plus /> Add data source</Button> : null}
      </HubHero>
      <section aria-label="Data source summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Database} value={all.length} label="Registered sources" />
        <StatCard icon={CheckCircle2} value={n("connected")} label="Active connections" />
        <StatCard icon={Clock} value={n("pending")} label="Pending connection" />
        <StatCard icon={AlertTriangle} tone="amber" value={n("error")} label="Connection errors" />
      </section>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <HubCard title="Your data sources">
            <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1.4fr)_1fr_1fr]">
              <label className="relative"><span className="sr-only">Search sources</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" aria-hidden /><Input className="pl-9" placeholder="Search sources..." value={q} onChange={(e) => setQ(e.target.value)} /></label>
              <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}><option value="all">All types</option>{[...new Set(all.map((s) => s.type))].map((t) => <option key={t}>{t}</option>)}</Select>
              <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option>{(Object.keys(STATUS) as SourceStatus[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}</Select>
            </div>
            {sources.isPending ? <CardSkeleton className="h-64" /> : filtered.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-offwhite text-left text-xs text-slate"><tr><th scope="col" className="px-3 py-2.5 font-medium">Source name</th><th scope="col" className="px-3 py-2.5 font-medium">Type</th><th scope="col" className="px-3 py-2.5 font-medium">Status</th><th scope="col" className="px-3 py-2.5 font-medium">Last refresh</th><th scope="col" className="px-3 py-2.5"><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((s) => (
                      <tr key={s.id} className="hover:bg-offwhite">
                        <td className="px-3 py-2.5"><Link href={`/intelligence/sources/${s.id}`} className="flex items-center gap-2 font-medium text-navy hover:text-teal-strong"><IconTile icon={s.category === "platform" ? Database : DOMAIN_ICON[s.category]} className="size-7 [&>svg]:size-4" />{s.name}</Link></td>
                        <td className="px-3 py-2.5 text-graphite">{s.type}</td>
                        <td className="px-3 py-2.5"><SourceStatusBadge s={s} /></td>
                        <td className="px-3 py-2.5 text-graphite">{s.lastRefreshAt ? formatDateTime(s.lastRefreshAt) : "—"}</td>
                        <td className="px-3 py-2.5 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${s.name}`}><RefreshCw className="size-4" /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => router.push(`/intelligence/sources/${s.id}`)}>Open</DropdownMenuItem>
                              {cap.data?.data ? <DropdownMenuItem onSelect={() => act.mutate({ id: s.id, a: "test" })}>Test connection</DropdownMenuItem> : null}
                              {cap.data?.data && s.status === "connected" ? <DropdownMenuItem onSelect={() => act.mutate({ id: s.id, a: "refresh" })}>Refresh now</DropdownMenuItem> : null}
                              {cap.data?.data && s.status === "connected" ? <DropdownMenuItem onSelect={() => act.mutate({ id: s.id, a: "pause" })}>Pause</DropdownMenuItem> : null}
                              {cap.data?.data && s.status === "paused" ? <DropdownMenuItem onSelect={() => act.mutate({ id: s.id, a: "resume" })}>Resume</DropdownMenuItem> : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <NoResults onReset={() => { setQ(""); setType("all"); setStatus("all"); }} />}
          </HubCard>
          <HubCard title="Recent activity" icon={Clock}><ActivityList items={(activity.data ?? []).filter((a) => a.kind.startsWith("source"))} /></HubCard>
        </div>
        <div className="space-y-5">
          <HubCard title="Data source overview">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <SegmentDonut segments={[{ label: "Connected", value: n("connected") }, { label: "Pending", value: n("pending") }, { label: "Error", value: n("error") }, { label: "Paused or disconnected", value: n("paused") + n("disconnected") }]} centre={String(all.length)} caption="Total" size={150} />
              <dl className="w-full space-y-2 text-sm">
                {([["Connected", n("connected")], ["Pending", n("pending")], ["Error", n("error")], ["Paused / disconnected", n("paused") + n("disconnected")]] as const).map(([l, v]) => <div key={l} className="flex justify-between"><dt className="text-graphite">{l}</dt><dd className="text-navy tabular-nums">{v} · {pct(v)}%</dd></div>)}
                <div className="flex justify-between border-t border-line pt-2"><dt className="text-slate">Simulated stand-ins</dt><dd className="text-navy tabular-nums">{all.filter((s) => s.mode === "simulated").length}</dd></div>
              </dl>
            </div>
          </HubCard>
          <HubCard title="Integration categories">
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {categories.map((c) => (
                <li key={c.id} className="flex flex-col items-center gap-1.5 border border-line p-3 text-center">
                  <IconTile icon={c.id === "platform" ? Database : DOMAIN_ICON[c.id]} className="size-9" />
                  <span className="text-sm font-medium text-navy">{c.label}</span>
                  <span className="text-xs text-slate">{all.filter((s) => s.category === c.id).length} sources</span>
                </li>
              ))}
            </ul>
          </HubCard>
          <HubCard title="Need help?" icon={BookOpen}>
            <p className="text-sm text-slate">Connections to finance, HR, CRM and other systems are configured by your administrator once the backend integration service is in place. The backend integration guide lists what each connection needs.</p>
          </HubCard>
        </div>
      </div>
      {adding ? <AddSourceDialog onOpenChange={setAdding} /> : null}
    </div>
  );
}

export function SourceDetail({ id }: { id: string }) {
  const sources = useSources();
  const datasets = useDatasets();
  const users = useUsers();
  const cap = useCapability();
  const [confirm, setConfirm] = useState(false);
  const act = useAppMutation({ mutationFn: (a: "test" | "refresh" | "pause" | "resume" | "disconnect") => repositories.intelligence.sourceAction(id, a), invalidate: ["explore"], onSuccess: report });
  const s = sources.data?.find((x) => x.id === id);
  if (sources.isPending) return <CardSkeleton className="h-96" />;
  if (!s) return <EmptyState icon={Database} title="Data source not found" action={<Button asChild variant="secondary"><Link href="/intelligence/sources">Back to data sources</Link></Button>} />;
  const owner = users.data?.find((u) => u.id === s.ownerUserId);
  const sets = (datasets.data ?? []).filter((d) => d.sourceId === s.id);
  const errors = s.history.filter((h) => !h.ok);
  return (
    <div className="space-y-5">
      <Link href="/intelligence/sources" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Data Sources</Link>
      <header className="flex flex-wrap items-start gap-4 border border-line bg-white p-5">
        <IconTile icon={s.category === "platform" ? Database : DOMAIN_ICON[s.category]} className="size-14 [&>svg]:size-7" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-light text-navy">{s.name}</h1>
          <p className="text-[15px] text-slate">{s.description}</p>
          <p className="mt-2"><SourceStatusBadge s={s} /></p>
          {s.mode === "simulated" ? <p className="mt-3 border border-line bg-offwhite p-3 text-sm text-graphite">This is not a live connection. Its figures are simulated so the Hub can be demonstrated until {s.name} is connected.</p> : null}
        </div>
        {cap.data?.data ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" pending={act.isPending} onClick={() => act.mutate("test")}><PlugZap /> Test connection</Button>
            {s.status === "connected" ? <Button variant="secondary" pending={act.isPending} onClick={() => act.mutate("refresh")}><RefreshCw /> Refresh now</Button> : null}
            {s.status === "connected" ? <Button variant="ghost" onClick={() => act.mutate("pause")}><Pause /> Pause</Button> : null}
            {s.status === "paused" ? <Button variant="ghost" onClick={() => act.mutate("resume")}><Play /> Resume</Button> : null}
            {s.status !== "disconnected" && s.mode !== "module" ? <Button variant="ghost" onClick={() => setConfirm(true)}><Unplug /> Disconnect</Button> : null}
          </div>
        ) : null}
      </header>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <HubCard title="Connection history" icon={Clock}>
          <ol className="divide-y divide-line">
            {[...s.history].reverse().map((h, i) => (
              <li key={i} className="flex gap-3 py-2.5 text-sm">
                {h.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-fg" aria-hidden />}
                <span className="min-w-0 flex-1"><span className="block text-navy">{h.message}</span><span className="text-xs text-slate capitalize">{h.event} · {formatDateTime(h.at)}</span></span>
              </li>
            ))}
          </ol>
        </HubCard>
        <div className="space-y-5">
          <HubCard title="Connection">
            <dl className="grid grid-cols-[9rem_1fr] gap-y-2 text-sm">
              <dt className="text-slate">Type</dt><dd className="text-navy">{s.type}</dd>
              <dt className="text-slate">Owner</dt><dd className="text-navy">{owner ? `${owner.firstName} ${owner.lastName}` : "—"}</dd>
              <dt className="text-slate">Refresh frequency</dt><dd className="text-navy capitalize">{s.refreshFrequency}</dd>
              <dt className="text-slate">Last successful refresh</dt><dd className="text-navy">{s.lastRefreshAt ? formatDateTime(s.lastRefreshAt) : "Never"}</dd>
              <dt className="text-slate">Credentials</dt><dd className="text-navy">Held by the backend. Never shown here.</dd>
            </dl>
          </HubCard>
          <HubCard title="Data lineage" description="Datasets this source feeds, and where they are used.">
            {sets.length ? <ul className="space-y-1.5 text-sm">{sets.map((d) => <li key={d.id}><Link href={`/intelligence/data/${d.id}`} className="text-navy hover:text-teal-strong hover:underline">{d.name}</Link> <span className="text-xs text-slate">· {d.rows.length} records</span></li>)}</ul> : <p className="text-sm text-slate">No datasets yet.</p>}
          </HubCard>
          <HubCard title="Error log">
            {errors.length ? <ul className="space-y-2 text-sm">{errors.map((e, i) => <li key={i} className="border-l-2 border-amber-fg pl-3"><span className="block text-navy">{e.message}</span><span className="text-xs text-slate">{formatDateTime(e.at)}</span></li>)}</ul> : <p className="text-sm text-slate">No errors recorded.</p>}
          </HubCard>
        </div>
      </div>
      {confirm ? <ConfirmationDialog open onOpenChange={setConfirm} title={`Disconnect ${s.name}?`} description="Scheduled refreshes stop. Datasets keep their last data and show as stale. You can register the source again later." confirmLabel="Disconnect" destructive onConfirm={async () => { await act.mutateAsync("disconnect"); setConfirm(false); }} /> : null}
    </div>
  );
}

"use client";

import { Clock, Pin, Search, Settings2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CardSkeleton, EmptyState, NoResults } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation, useCurrentUser } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { formatValue, METRICS, PERIOD_LABEL, periodMonths, series, snapshot, window, type Period } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import type { BusinessData } from "@/lib/api/contracts/intelligence";
import type { IntelDashboard, IntelDomain, IntelSource } from "@/types/intelligence";
import { useBusinessData, useDashboards, useHubConfig, useSources, useUserState } from "../hooks";
import { ChangeBadge, DOMAIN_ICON, HubHero, IconTile, MoreLink, relativeTime, SectionHead, SensitivityBadge, Sparkline } from "./hub-ui";

/** Department → business function, for recommendations. */
export const DEPARTMENT_DOMAIN: Record<string, IntelDomain> = { "dep-ops": "operations", "dep-eng": "operations", "dep-consult": "commercial", "dep-people": "people", "dep-compliance": "finance", "dep-it": "operations" };

/** A dashboard is as fresh as its stalest connected source. */
export function freshness(d: Pick<IntelDashboard, "sourceIds">, sources: IntelSource[]) {
  const times = d.sourceIds.map((id) => sources.find((s) => s.id === id)?.lastRefreshAt).filter((x): x is string => !!x);
  return times.length ? times.sort()[0]! : null;
}

export function headlineFor(d: IntelDashboard, data: BusinessData | undefined, months = 6) {
  if (!data) return null;
  if (d.headline === "learningCompletion") return { label: "Learning completion", value: data.learningCompletion === null ? "—" : `${data.learningCompletion.toFixed(1)}%`, snap: null, values: [] as number[] };
  if (!data.visibleMetrics.includes(d.headline)) return null;
  const snap = snapshot(data.months, d.headline);
  return snap ? { label: METRICS[snap.key].label, value: formatValue(snap.key, snap.current), snap, values: series(window(data.months, months), d.headline).map((p) => p.value) } : null;
}

function DashboardCard({ d, data, sources, pinned, onPin, months }: { d: IntelDashboard; data?: BusinessData; sources: IntelSource[]; pinned: boolean; onPin: (v: boolean) => void; months: number }) {
  const head = headlineFor(d, data, months);
  const fresh = freshness(d, sources);
  return (
    <article className="flex h-full flex-col border border-line bg-white p-5">
      <div className="flex items-start gap-3">
        <IconTile icon={DOMAIN_ICON[d.domain]} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-tight font-medium text-navy"><Link href={`/intelligence/dashboards/${d.id}`} className="hover:text-teal-strong">{d.title}</Link></h3>
          <p className="mt-0.5 line-clamp-2 text-[13px] text-slate">{d.description}</p>
        </div>
        <Button size="icon" variant="ghost" aria-pressed={pinned} aria-label={pinned ? `Unpin ${d.title}` : `Pin ${d.title}`} onClick={() => onPin(!pinned)}><Pin className={pinned ? "fill-teal text-teal" : ""} /></Button>
      </div>
      {head ? (
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-slate">{head.label}</p>
            <p className="flex items-center gap-2"><span className="text-[26px] font-medium text-navy tabular-nums">{head.value}</span>{head.snap ? <ChangeBadge snap={head.snap} /> : null}</p>
          </div>
          <Sparkline values={head.values} />
        </div>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-slate">
        <span className="flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden />{fresh ? `Updated ${relativeTime(fresh)}` : "Awaiting first refresh"}</span>
        <MoreLink href={`/intelligence/dashboards/${d.id}`}>View dashboard</MoreLink>
      </div>
    </article>
  );
}

function ManagePinned({ all, pinned, onOpenChange }: { all: IntelDashboard[]; pinned: string[]; onOpenChange: (o: boolean) => void }) {
  const [sel, setSel] = useState<string[]>(pinned);
  const save = useAppMutation({
    mutationFn: async () => {
      for (const d of all) if (sel.includes(d.id) !== pinned.includes(d.id)) await repositories.intelligence.setPinned(d.id, sel.includes(d.id));
    },
    invalidate: ["explore"],
    success: "Pinned dashboards updated",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Manage pinned dashboards" description="Pinned dashboards appear first. Only you see your pins." />
        <DialogBody>
          <ul className="divide-y divide-line border border-line">
            {all.map((d) => (
              <li key={d.id}>
                <label className="flex cursor-pointer items-center gap-3 p-3 text-sm text-navy">
                  <Checkbox checked={sel.includes(d.id)} onCheckedChange={(v) => setSel((s) => (v ? [...s, d.id] : s.filter((x) => x !== d.id)))} aria-label={`Pin ${d.title}`} />
                  {d.title}
                </label>
              </li>
            ))}
          </ul>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button pending={save.isPending} onClick={() => save.mutate(undefined)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DashboardsPage() {
  const params = useSearchParams();
  const dashboards = useDashboards();
  const data = useBusinessData();
  const sources = useSources();
  const state = useUserState();
  const config = useHubConfig();
  const { data: me } = useCurrentUser();
  const [domain, setDomain] = useState<string>(params.get("domain") ?? "all");
  const [period, setPeriod] = useState<Period>("6m");
  const [status, setStatus] = useState<string>("all");
  const [q, setQ] = useState("");
  const [managing, setManaging] = useState(false);
  const pin = useAppMutation({ mutationFn: ({ id, v }: { id: string; v: boolean }) => repositories.intelligence.setPinned(id, v), invalidate: ["explore"], success: "Pins updated" });

  const all = dashboards.data ?? [];
  const pinnedIds = state.data?.pinnedDashboardIds ?? [];
  const term = q.trim().toLowerCase();
  const filtered = all.filter((d) => (domain === "all" || d.domain === domain) && (status === "all" || d.status === status) && (!term || `${d.title} ${d.description}`.toLowerCase().includes(term)));
  const pinned = filtered.filter((d) => pinnedIds.includes(d.id));
  const recent = (state.data?.recent ?? []).filter((r) => r.kind === "dashboard").map((r) => ({ ...r, d: all.find((x) => x.id === r.id) })).filter((r) => r.d).slice(0, 4);
  const mine = me ? DEPARTMENT_DOMAIN[me.departmentId] : undefined;
  const recommended = all.filter((d) => !pinnedIds.includes(d.id) && !recent.some((r) => r.id === d.id)).sort((a, b) => Number(b.domain === mine) - Number(a.domain === mine)).slice(0, 3);
  const domainLabel = (id: string) => config.data?.domains.find((x) => x.id === id)?.label ?? "Executive";
  const card = (d: IntelDashboard) => <DashboardCard d={d} data={data.data} sources={sources.data ?? []} pinned={pinnedIds.includes(d.id)} onPin={(v) => pin.mutate({ id: d.id, v })} months={periodMonths(period)} />;

  return (
    <div className="space-y-6">
      <HubHero title="Dashboards" description="Explore the dashboards that power your organisation." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-sm text-navy">Department
          <Select aria-label="Department" value={domain} onChange={(e) => setDomain(e.target.value)}><option value="all">All departments</option><option value="executive">Executive</option>{(config.data?.domains ?? []).filter((x) => x.visible).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</Select>
        </label>
        <label className="space-y-1 text-sm text-navy">Time period
          <Select aria-label="Time period" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>{(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}</Select>
        </label>
        <label className="space-y-1 text-sm text-navy">Status
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option value="live">Live</option><option value="draft">Draft</option><option value="archived">Archived</option></Select>
        </label>
        <label className="relative space-y-1 text-sm text-navy">Search
          <span className="relative block"><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" aria-hidden /><Input className="pl-9" placeholder="Search dashboards..." value={q} onChange={(e) => setQ(e.target.value)} /></span>
        </label>
      </div>

      {dashboards.isPending ? <div className="grid gap-4 lg:grid-cols-3"><CardSkeleton className="h-56" /><CardSkeleton className="h-56" /><CardSkeleton className="h-56" /></div> : !filtered.length ? (
        <NoResults onReset={() => { setDomain("all"); setStatus("all"); setQ(""); }} />
      ) : (
        <>
          <section aria-label="Pinned dashboards">
            <SectionHead title="Pinned dashboards" description="Your most important dashboards for quick access." action={<MoreLink onClick={() => setManaging(true)}>Manage pinned</MoreLink>} />
            {pinned.length ? <ul className="grid gap-4 lg:grid-cols-3">{pinned.map((d) => <li key={d.id}>{card(d)}</li>)}</ul> : <p className="border border-dashed border-line p-5 text-sm text-slate">Nothing pinned{domain !== "all" || term ? " in this view" : ""}. Use the pin on any dashboard to keep it here.</p>}
          </section>
          <section aria-label="All dashboards">
            <SectionHead title="All dashboards" description={`Browse dashboards by department · ${PERIOD_LABEL[period].toLowerCase()} trends.`} />
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((d) => (
                <li key={d.id} className="flex flex-col">
                  {card(d)}
                  <p className="flex flex-wrap items-center gap-2 border-x border-b border-line bg-offwhite px-4 py-2 text-xs text-slate">
                    <Badge tone={d.status === "live" ? "teal" : "neutral"}>{d.status === "live" ? "Live" : d.status === "draft" ? "Draft" : "Archived"}</Badge>
                    <span>{domainLabel(d.domain)}</span><span aria-hidden>·</span><span>{d.embedUrl ? "Embedded Power BI" : `${d.widgets.length} ${d.widgets.length === 1 ? "visual" : "visuals"}`}</span>
                    <SensitivityBadge sensitivity={d.sensitivity} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-label="Recently viewed" className="border border-line bg-white p-5">
          <SectionHead title="Recently viewed" description="Dashboards you've opened recently." />
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((r) => (
                <li key={r.id}><Link href={`/intelligence/dashboards/${r.id}`} className="flex items-center gap-3 py-2.5 hover:text-teal-strong"><IconTile icon={DOMAIN_ICON[r.d!.domain]} className="size-9" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-navy">{r.d!.title}</span><span className="text-xs text-slate">{domainLabel(r.d!.domain)}</span></span><span className="text-xs text-slate">Opened {relativeTime(r.at)}</span></Link></li>
              ))}
            </ul>
          ) : <EmptyState title="Nothing viewed yet" description="Dashboards you open appear here." />}
        </section>
        <section aria-label="Recommended dashboards" className="border border-line bg-white p-5">
          <SectionHead title="Recommended dashboards" description="Based on your department and what you can access." />
          <ul className="divide-y divide-line">
            {recommended.map((d) => (
              <li key={d.id}><Link href={`/intelligence/dashboards/${d.id}`} className="flex items-center gap-3 py-2.5 hover:text-teal-strong"><IconTile icon={DOMAIN_ICON[d.domain]} className="size-9" /><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-navy">{d.title}</span><span className="line-clamp-1 text-xs text-slate">{d.description}</span></span>{d.domain === mine ? <Badge tone="teal">Your department</Badge> : null}</Link></li>
            ))}
          </ul>
        </section>
      </div>
      {managing ? <ManagePinned all={all} pinned={pinnedIds} onOpenChange={setManaging} /> : null}
      <p className="text-xs text-slate"><Settings2 className="mr-1 inline size-3.5" aria-hidden />Finance, HR, procurement, CRM and telematics figures are simulated until those systems are connected. Learning and compliance figures are live. Last checked {formatDateTime(new Date().toISOString())}.</p>
    </div>
  );
}

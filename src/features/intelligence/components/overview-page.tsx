"use client";

import { AlertTriangle, Briefcase, Cog, FileText, Gauge, Layers, Lightbulb, MoreHorizontal, ShieldAlert, Target, TrendingUp, Truck, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useUsers } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { METRICS, PERIOD_LABEL, periodMonths, snapshot, window, type Period } from "@/lib/intelligence/metrics";
import type { InsightKind, IntelInsight, MetricKey } from "@/types/intelligence";
import { useBusinessData, useHubConfig, useInsights, useReports } from "../hooks";
import { DOMAIN_ICON, HubCard, HubHero, IconTile, MetricCard, MoreLink, TrendChart } from "./hub-ui";

const KPI_ORDER: MetricKey[] = ["revenue", "operatingProfit", "opex", "headcount", "utilisation", "onTimeDelivery", "newClients", "shipments"];
const KPI_ICON: Partial<Record<MetricKey, typeof Wallet>> = { revenue: Layers, operatingProfit: TrendingUp, opex: Wallet, headcount: Users, utilisation: Cog, onTimeDelivery: Truck, newClients: Briefcase, shipments: Truck };

export const INSIGHT_ICON: Record<InsightKind, { icon: typeof TrendingUp; tone: "teal" | "amber" | "red"; label: string }> = {
  positive: { icon: TrendingUp, tone: "teal", label: "Positive" },
  opportunity: { icon: Target, tone: "teal", label: "Opportunity" },
  attention: { icon: AlertTriangle, tone: "amber", label: "Attention" },
  risk: { icon: ShieldAlert, tone: "red", label: "Risk" },
};

/** Most useful first: risks and attention items, then opportunities, then good news. */
export function rankInsights(list: IntelInsight[]) {
  const order: Record<InsightKind, number> = { risk: 0, attention: 1, opportunity: 2, positive: 3 };
  const level = { high: 0, medium: 1, low: 2 };
  return [...list].sort((a, b) => b.period.localeCompare(a.period) || order[a.kind] - order[b.kind] || level[a.impactLevel] - level[b.impactLevel]);
}

export function OverviewPage() {
  const data = useBusinessData();
  const insights = useInsights();
  const reports = useReports();
  const config = useHubConfig();
  const users = useUsers();
  const router = useRouter();
  const [period, setPeriod] = useState<Period>("6m");

  if (data.error) return <ErrorState message="The Intelligence Hub couldn't load." onRetry={() => data.refetch()} />;
  const d = data.data;
  const kpis = d ? KPI_ORDER.filter((k) => d.visibleMetrics.includes(k)).slice(0, 4).map((k) => snapshot(d.months, k)!).filter(Boolean) : [];
  const finance = d?.visibleMetrics.includes("revenue");
  const chartMetrics: MetricKey[] = finance ? ["revenue", "opex", "operatingProfit"] : ["utilisation", "onTimeDelivery"];
  const rows = d ? window(d.months, periodMonths(period)).map((m) => ({ month: m.month, ...Object.fromEntries(chartMetrics.map((k) => [k, k === "operatingProfit" ? m.revenue - m.opex : (m[k as keyof typeof m] as number)])) })) : [];
  const latestMonth = d?.months[d.months.length - 1]?.month;
  const top = rankInsights((insights.data ?? []).filter((i) => i.period === latestMonth)).slice(0, 3);
  const recent = [...(reports.data ?? [])].filter((r) => r.status === "published").sort((a, b) => b.versions[b.versions.length - 1]!.publishedAt.localeCompare(a.versions[a.versions.length - 1]!.publishedAt)).slice(0, 3);
  const name = (id: string) => users.data?.find((u) => u.id === id);

  return (
    <div className="space-y-5">
      <HubHero title="Intelligence Hub" description="Understand your business. Uncover opportunities. Make informed decisions." />
      <section aria-label="Key business indicators" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {!d ? [0, 1, 2, 3].map((i) => <CardSkeleton key={i} className="h-32" />) : kpis.map((s) => <MetricCard key={s.key} snap={s} icon={KPI_ICON[s.key] ?? Gauge} />)}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.85fr)]">
        <HubCard
          title={finance ? "Financial performance" : "Operational performance"}
          description={finance ? "Revenue, expenditure and operating profit over time." : "Utilisation and on-time delivery over time."}
          action={
            <Select aria-label="Reporting period" className="w-40" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}
            </Select>
          }
        >
          {d ? <TrendChart rows={rows} metrics={chartMetrics} kind="line" height={260} /> : <CardSkeleton className="h-64" />}
          <p className="mt-2 text-xs text-slate">Source: {METRICS[chartMetrics[0]!].source}</p>
        </HubCard>

        <HubCard title="Business insights" action={<MoreLink href="/intelligence/insights">View all</MoreLink>}>
          {insights.isPending ? <CardSkeleton className="h-48" /> : top.length ? (
            <ul className="divide-y divide-line">
              {top.map((i) => {
                const k = INSIGHT_ICON[i.kind];
                return (
                  <li key={i.id}>
                    <Link href={`/intelligence/insights/${i.id}`} className="flex gap-3 py-3 transition-colors hover:bg-offwhite">
                      <IconTile icon={k.icon} tone={k.tone} className="size-10" />
                      <span className="min-w-0">
                        <span className="block text-[15px] font-medium text-navy">{i.title}</span>
                        <span className="line-clamp-2 block text-[13px] text-slate">{i.whatHappened}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState icon={Lightbulb} title="No insights for this period" description="Findings appear when the latest data shows something worth attention." />}
        </HubCard>

        <HubCard title="Recent reports" action={<MoreLink href="/intelligence/reports">View all</MoreLink>}>
          {reports.isPending ? <CardSkeleton className="h-48" /> : recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-3">
                  <IconTile icon={DOMAIN_ICON[r.domain] ?? FileText} className="size-10" />
                  <Link href={`/intelligence/reports/${r.id}`} className="min-w-0 flex-1 hover:text-teal-strong">
                    <span className="block truncate text-[15px] font-medium text-navy">{r.title}</span>
                    <span className="block text-[13px] text-slate">{config.data?.domains.find((x) => x.id === r.domain)?.label ?? "Executive"} · {r.period} · {formatDate(r.versions[r.versions.length - 1]!.publishedAt, "dd MMM")}</span>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${r.title} ${r.period}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => router.push(`/intelligence/reports/${r.id}`)}>Open report</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => router.push(`/intelligence/reports/${r.id}#versions`)}>Version history</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => router.push(`/intelligence/schedules?report=${r.id}`)}>Schedule</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <span className="sr-only">Owner {name(r.ownerUserId)?.firstName}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={FileText} title="No reports yet" description="Published reports appear here." />}
        </HubCard>
      </div>

      <section aria-labelledby="explore-departments">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="explore-departments" className="text-xl font-medium text-navy">Explore departmental intelligence</h2>
          <MoreLink href="/intelligence/dashboards">View all dashboards</MoreLink>
        </div>
        <ul className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {(config.data?.domains ?? []).filter((x) => x.visible).map((dom) => {
            const Icon = DOMAIN_ICON[dom.id];
            return (
              <li key={dom.id}>
                <Link href={`/intelligence/dashboards?domain=${dom.id}`} className="group flex h-full items-center gap-3 border border-line bg-white p-4 transition-colors hover:border-teal hover:bg-mist-soft">
                  <IconTile icon={Icon} className="size-11" />
                  <span><span className="block text-[15px] font-medium text-navy">{dom.label}</span><span className="text-sm text-teal-strong">View dashboards</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

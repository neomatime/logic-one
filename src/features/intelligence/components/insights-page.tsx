"use client";

import { Bot, Calculator, Lightbulb, PenLine, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { CardSkeleton, EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatChange, METRICS, monthLabel, SERIES_METRICS, snapshot, window } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import type { InsightKind, InsightOrigin, IntelDomain, IntelInsight, MetricKey, Sensitivity } from "@/types/intelligence";
import { useBusinessData, useCapability, useHubConfig, useInsights } from "../hooks";
import { HubCard, HubHero, IconTile, MoreLink, StatCard, TrendChart } from "./hub-ui";
import { INSIGHT_ICON, rankInsights } from "./overview-page";

export const ORIGIN: Record<InsightOrigin, { label: string; icon: typeof Bot; tone: "teal" | "neutral" | "amber"; hint: string }> = {
  rule: { label: "Rule-based", icon: Calculator, tone: "teal", hint: "Calculated by a transparent rule over the data" },
  analyst: { label: "Analyst", icon: UserRound, tone: "neutral", hint: "Written by an analyst" },
  "ai-suggestion": { label: "AI suggestion — unverified", icon: Bot, tone: "amber", hint: "Suggested automatically. Not a verified conclusion." },
};

export function OriginBadge({ origin }: { origin: InsightOrigin }) {
  const o = ORIGIN[origin];
  return <Badge tone={o.tone} title={o.hint}><o.icon className="size-3" aria-hidden />{o.label}</Badge>;
}

const IMPACT_TONE = { high: "danger", medium: "amber", low: "neutral" } as const;

/** Related measures whose movement may help explain a metric. Shown as correlation, never as cause. */
const FACTORS: Partial<Record<MetricKey, MetricKey[]>> = {
  revenue: ["newClients", "pipeline", "utilisation"],
  operatingProfit: ["revenue", "opex"],
  opex: ["procurementSpend", "headcount"],
  headcount: ["hires", "leavers"],
  utilisation: ["headcount", "newClients"],
  onTimeDelivery: ["fleetUtilisation", "shipments"],
  pipeline: ["newClients"],
  procurementSpend: ["procurementBudget"],
  shipments: ["fleetUtilisation"],
};

function GenerateDialog({ onOpenChange }: { onOpenChange: (o: boolean) => void }) {
  const config = useHubConfig();
  const data = useBusinessData();
  const [mode, setMode] = useState<"rules" | "analyst">("rules");
  const metrics = SERIES_METRICS.filter((k) => data.data?.visibleMetrics.includes(k));
  const [metric, setMetric] = useState<MetricKey>(metrics[0] ?? "utilisation");
  const [f, setF] = useState({ title: "", kind: "opportunity" as InsightKind, domain: "operations" as IntelDomain, metric: "utilisation" as MetricKey, sensitivity: "general" as Sensitivity, whatHappened: "", why: "", impact: "", action: "", impactLevel: "medium" as IntelInsight["impactLevel"], evidence: "" });
  const latest = data.data?.months[data.data.months.length - 1]?.month ?? "";
  const run = useAppMutation({
    mutationFn: () => repositories.intelligence.generateInsights(metric),
    invalidate: ["explore"],
    onSuccess: (found) => {
      if (found.length) toast.success(`Found: ${found[0]!.title}`);
      else toast.info(`No rule flagged ${METRICS[metric].label.toLowerCase()} for ${monthLabel(latest, "long")}. Nothing to record.`);
      if (found.length) onOpenChange(false);
    },
  });
  const save = useAppMutation({
    mutationFn: () => repositories.intelligence.saveInsight({ title: f.title, kind: f.kind, domain: f.domain, metric: f.metric, period: latest, sensitivity: f.sensitivity, whatHappened: f.whatHappened, why: f.why, impact: f.impact, action: f.action, impactLevel: f.impactLevel, evidence: f.evidence.trim() ? [{ label: "Evidence", value: f.evidence.trim() }] : [], datasetId: null }),
    invalidate: ["explore"],
    success: "Insight recorded",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="Generate an insight" description="Run the transparent analysis rules on the latest data, or record an analyst's finding." />
        <DialogBody className="space-y-4">
          <div role="radiogroup" aria-label="How to create the insight" className="grid gap-2 sm:grid-cols-2">
            {([["rules", "Run analysis rules", "Checks one measure against defined thresholds", Calculator], ["analyst", "Record an analyst insight", "Your own finding, with evidence and a recommended action", PenLine]] as const).map(([v, label, hint, Icon]) => (
              <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => setMode(v)} className={`flex gap-3 border p-3 text-left ${mode === v ? "border-teal bg-mist-soft" : "border-line hover:border-teal"}`}>
                <Icon className="mt-0.5 size-5 shrink-0 text-teal-strong" aria-hidden /><span><span className="block text-sm font-medium text-navy">{label}</span><span className="text-xs text-slate">{hint}</span></span>
              </button>
            ))}
          </div>
          {mode === "rules" ? (
            <FormField label="Measure to analyse" htmlFor="gi-metric" hint={`Runs on ${monthLabel(latest, "long")}. Findings state their rule and evidence.`}>
              <Select id="gi-metric" value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)}>{metrics.map((k) => <option key={k} value={k}>{METRICS[k].label}</option>)}</Select>
            </FormField>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Title" htmlFor="gi-title" className="sm:col-span-2"><Input id="gi-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></FormField>
              <FormField label="Classification" htmlFor="gi-kind"><Select id="gi-kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as InsightKind })}><option value="positive">Positive trend</option><option value="attention">Area for attention</option><option value="opportunity">Opportunity</option><option value="risk">Risk</option></Select></FormField>
              <FormField label="Department" htmlFor="gi-domain"><Select id="gi-domain" value={f.domain} onChange={(e) => setF({ ...f, domain: e.target.value as IntelDomain })}>{(config.data?.domains ?? []).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</Select></FormField>
              <FormField label="Related measure" htmlFor="gi-m"><Select id="gi-m" value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value as MetricKey, sensitivity: METRICS[e.target.value as MetricKey].sensitivity })}>{metrics.map((k) => <option key={k} value={k}>{METRICS[k].label}</option>)}</Select></FormField>
              <FormField label="Impact" htmlFor="gi-level"><Select id="gi-level" value={f.impactLevel} onChange={(e) => setF({ ...f, impactLevel: e.target.value as IntelInsight["impactLevel"] })}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></FormField>
              <FormField label="What happened?" htmlFor="gi-what" className="sm:col-span-2"><Textarea id="gi-what" rows={2} value={f.whatHappened} onChange={(e) => setF({ ...f, whatHappened: e.target.value })} /></FormField>
              <FormField label="Why might it have happened?" htmlFor="gi-why" className="sm:col-span-2"><Textarea id="gi-why" rows={2} value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} /></FormField>
              <FormField label="What is the business impact?" htmlFor="gi-impact" className="sm:col-span-2"><Textarea id="gi-impact" rows={2} value={f.impact} onChange={(e) => setF({ ...f, impact: e.target.value })} /></FormField>
              <FormField label="What evidence supports it?" htmlFor="gi-ev" className="sm:col-span-2"><Input id="gi-ev" value={f.evidence} onChange={(e) => setF({ ...f, evidence: e.target.value })} /></FormField>
              <FormField label="What action is recommended?" htmlFor="gi-action" className="sm:col-span-2"><Textarea id="gi-action" rows={2} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} /></FormField>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          {mode === "rules" ? <Button pending={run.isPending} onClick={() => run.mutate(undefined)}><Sparkles /> Run analysis</Button> : <Button disabled={f.title.trim().length < 5 || !f.whatHappened.trim() || !f.impact.trim() || !f.action.trim()} pending={save.isPending} onClick={() => save.mutate(undefined)}>Record insight</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InsightRow({ i }: { i: IntelInsight }) {
  const k = INSIGHT_ICON[i.kind];
  return (
    <li>
      <Link href={`/intelligence/insights/${i.id}`} className="flex gap-3 py-3 transition-colors hover:bg-offwhite">
        <IconTile icon={k.icon} tone={k.tone} className="size-10" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-navy">{i.title}</span>
          <span className="line-clamp-2 block text-[13px] text-slate">{i.whatHappened}</span>
          <span className="mt-1 flex flex-wrap gap-1.5"><OriginBadge origin={i.origin} /><Badge tone={IMPACT_TONE[i.impactLevel]}>{i.impactLevel} impact</Badge></span>
        </span>
        <Badge tone={k.tone === "red" ? "danger" : k.tone}>{k.label}</Badge>
      </Link>
    </li>
  );
}

export function InsightsPage() {
  const insights = useInsights();
  const data = useBusinessData();
  const config = useHubConfig();
  const cap = useCapability();
  const months = data.data?.months ?? [];
  const latest = months[months.length - 1]?.month ?? "";
  const periods = [...new Set((insights.data ?? []).map((i) => i.period))].sort().reverse();
  const [period, setPeriod] = useState<string>("");
  const [domain, setDomain] = useState("all");
  const [kind, setKind] = useState("all");
  const metrics = SERIES_METRICS.filter((k) => data.data?.visibleMetrics.includes(k));
  const [metric, setMetric] = useState<MetricKey | "">("");
  const [generating, setGenerating] = useState(false);
  const activePeriod = period || latest;
  const activeMetric = (metric || (metrics.includes("revenue") ? "revenue" : metrics[0])) as MetricKey | undefined;

  const all = insights.data ?? [];
  const inScope = (list: IntelInsight[]) => list.filter((i) => (domain === "all" || i.domain === domain) && (kind === "all" || i.kind === kind));
  const current = rankInsights(inScope(all.filter((i) => i.period === activePeriod)));
  const prevPeriod = periods[periods.indexOf(activePeriod) + 1];
  const previous = prevPeriod ? inScope(all.filter((i) => i.period === prevPeriod)) : [];
  const count = (list: IntelInsight[], k: InsightKind) => list.filter((i) => i.kind === k).length;
  const diff = (k: InsightKind) => {
    if (!prevPeriod) return null;
    const d = count(current, k) - count(previous, k);
    return <span className="text-xs text-slate">{d === 0 ? "No change" : `${d > 0 ? "+" : ""}${d} vs. ${monthLabel(prevPeriod)}`}</span>;
  };
  const snap = activeMetric ? snapshot(months, activeMetric) : null;
  const factors = activeMetric ? (FACTORS[activeMetric] ?? []).filter((k) => data.data?.visibleMetrics.includes(k)).map((k) => snapshot(months, k)!).filter(Boolean) : [];

  return (
    <div className="space-y-5">
      <HubHero title="Business Insights" description="Turn your data into action. Understand what's happening, why it's happening and what to do next.">
        {cap.data?.publish ? <Button className="mt-5" variant="secondary" onClick={() => setGenerating(true)}><Sparkles /> Generate insight</Button> : null}
      </HubHero>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-sm text-navy">Reporting period<Select aria-label="Reporting period" value={activePeriod} onChange={(e) => setPeriod(e.target.value)}>{periods.map((p) => <option key={p} value={p}>{monthLabel(p, "long")}</option>)}</Select></label>
        <label className="space-y-1 text-sm text-navy">Department<Select aria-label="Department" value={domain} onChange={(e) => setDomain(e.target.value)}><option value="all">All departments</option>{(config.data?.domains ?? []).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</Select></label>
        <label className="space-y-1 text-sm text-navy">Metric<Select aria-label="Metric" value={activeMetric ?? ""} onChange={(e) => setMetric(e.target.value as MetricKey)}>{metrics.map((k) => <option key={k} value={k}>{METRICS[k].label}</option>)}</Select></label>
        <label className="space-y-1 text-sm text-navy">Category<Select aria-label="Category" value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">All categories</option><option value="positive">Positive trends</option><option value="attention">Areas for attention</option><option value="opportunity">Opportunities</option><option value="risk">Risks</option></Select></label>
      </div>

      <section aria-label="Insight summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={INSIGHT_ICON.positive.icon} value={count(current, "positive")} label="Positive trends">{diff("positive")}</StatCard>
        <StatCard icon={INSIGHT_ICON.attention.icon} tone="amber" value={count(current, "attention")} label="Areas for attention">{diff("attention")}</StatCard>
        <StatCard icon={INSIGHT_ICON.opportunity.icon} value={count(current, "opportunity")} label="Opportunities identified">{diff("opportunity")}</StatCard>
        <StatCard icon={INSIGHT_ICON.risk.icon} tone="red" value={count(current, "risk")} label="Risks monitored">{diff("risk")}</StatCard>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <HubCard title="Key performance trend" description={snap ? `${METRICS[snap.key].label}: ${formatChange(snap.key, snap.change)} in ${monthLabel(snap.month, "long")}.` : undefined}>
          {activeMetric && months.length ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <TrendChart rows={window(months, 6).map((m) => ({ month: m.month, [activeMetric]: activeMetric === "operatingProfit" ? m.revenue - m.opex : activeMetric === "operatingMargin" ? ((m.revenue - m.opex) / m.revenue) * 100 : (m[activeMetric as keyof typeof m] as number) }))} metrics={[activeMetric]} kind="area" height={240} />
              <div>
                <p className="text-sm font-medium text-navy">Possible contributing factors</p>
                <p className="mb-2 text-xs text-slate">Related measures that moved at the same time. Correlation only — not confirmed causes.</p>
                {factors.length ? <ul className="space-y-2">{factors.map((s) => <li key={s.key} className="border border-line p-2.5 text-sm"><span className="block text-navy">{METRICS[s.key].label}</span><span className={s.good ? "text-teal-strong" : "text-amber-fg"}>{formatChange(s.key, s.change)}</span><span className="text-xs text-slate"> month on month</span></li>)}</ul> : <p className="text-sm text-slate">No related measures you can see.</p>}
              </div>
            </div>
          ) : <CardSkeleton className="h-60" />}
        </HubCard>
        <HubCard title="Top insights" action={<MoreLink href="#all-insights">View all insights</MoreLink>}>
          {insights.isPending ? <CardSkeleton className="h-60" /> : current.length ? <ul className="divide-y divide-line">{current.slice(0, 3).map((i) => <InsightRow key={i.id} i={i} />)}</ul> : <EmptyState icon={Lightbulb} title="No insights" description="Nothing flagged for this period and filter." />}
        </HubCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <HubCard title="Key opportunities" icon={INSIGHT_ICON.opportunity.icon}>
          {current.filter((i) => i.kind === "opportunity" || i.kind === "positive").length ? <ul className="divide-y divide-line">{current.filter((i) => i.kind === "opportunity" || i.kind === "positive").map((i) => <InsightRow key={i.id} i={i} />)}</ul> : <p className="text-sm text-slate">No opportunities flagged for this period.</p>}
        </HubCard>
        <HubCard title="Key risks & alerts" icon={INSIGHT_ICON.risk.icon}>
          {current.filter((i) => i.kind === "risk" || i.kind === "attention").length ? <ul className="divide-y divide-line">{current.filter((i) => i.kind === "risk" || i.kind === "attention").map((i) => <InsightRow key={i.id} i={i} />)}</ul> : <p className="text-sm text-slate">No risks or alerts for this period.</p>}
        </HubCard>
      </div>

      <section id="all-insights" aria-label="All insights" className="scroll-mt-28 border border-line bg-white p-5">
        <h2 className="mb-2 text-lg font-medium text-navy">All insights · {monthLabel(activePeriod, "long")}</h2>
        {current.length ? <ul className="divide-y divide-line">{current.map((i) => <InsightRow key={i.id} i={i} />)}</ul> : <p className="text-sm text-slate">Nothing for this period and filter.</p>}
        <p className="mt-3 text-xs text-slate">Rule-based findings are recalculated from the shared data whenever it changes. AI suggestions are unverified until someone reviews them.</p>
      </section>
      {generating ? <GenerateDialog onOpenChange={setGenerating} /> : null}
    </div>
  );
}

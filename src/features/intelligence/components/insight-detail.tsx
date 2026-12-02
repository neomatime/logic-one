"use client";

import { ArrowLeft, CheckCheck, CheckCircle2, Lightbulb } from "lucide-react";
import Link from "next/link";
import { CardSkeleton, EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { useAppMutation, useUsers } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { METRICS, monthLabel } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import { useCapability, useDatasets, useHubConfig, useInsights } from "../hooks";
import { HubCard, IconTile } from "./hub-ui";
import { OriginBadge } from "./insights-page";
import { INSIGHT_ICON } from "./overview-page";

const REVIEW_LABEL = { unreviewed: "Not reviewed yet", reviewed: "Reviewed", actioned: "Actioned" } as const;

export function InsightDetail({ id }: { id: string }) {
  const insights = useInsights();
  const datasets = useDatasets();
  const config = useHubConfig();
  const users = useUsers();
  const cap = useCapability();
  const review = useAppMutation({ mutationFn: (status: "reviewed" | "actioned") => repositories.intelligence.setInsightReview(id, status), invalidate: ["explore"], success: "Review status updated" });
  const i = insights.data?.find((x) => x.id === id);

  if (insights.isPending) return <CardSkeleton className="h-96" />;
  if (!i) return <EmptyState icon={Lightbulb} title="Insight not available" description="It no longer applies, or you don't have access to its data." action={<Button asChild variant="secondary"><Link href="/intelligence/insights">Back to insights</Link></Button>} />;

  const k = INSIGHT_ICON[i.kind];
  const ds = datasets.data?.find((d) => d.id === i.datasetId);
  const author = users.data?.find((u) => u.id === i.authorUserId);
  const questions = [
    ["What happened?", i.whatHappened],
    ["Why might it have happened?", i.why],
    ["What is the business impact?", i.impact],
    ["What action is recommended?", i.action],
  ] as const;

  return (
    <div className="space-y-5">
      <Link href="/intelligence/insights" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" aria-hidden /> Business Insights</Link>
      <header className="flex flex-wrap items-start gap-4 border border-line bg-white p-5">
        <IconTile icon={k.icon} tone={k.tone} className="size-14 [&>svg]:size-7" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-light text-navy">{i.title}</h1>
          <p className="mt-2 flex flex-wrap gap-2"><Badge tone={k.tone === "red" ? "danger" : k.tone}>{k.label}</Badge><OriginBadge origin={i.origin} /><Badge>{i.impactLevel} impact</Badge><Badge tone={i.reviewStatus === "unreviewed" ? "amber" : "teal"}>{REVIEW_LABEL[i.reviewStatus]}</Badge></p>
          {i.origin === "ai-suggestion" ? <p className="mt-3 border border-amber-fg/30 bg-amber-bg p-3 text-sm text-amber-fg">This is an automated suggestion, not a verified conclusion. Check the evidence before acting on it.</p> : null}
        </div>
        {cap.data?.publish ? (
          <div className="flex flex-wrap gap-2">
            {i.reviewStatus === "unreviewed" ? <Button variant="secondary" pending={review.isPending} onClick={() => review.mutate("reviewed")}><CheckCircle2 /> Mark reviewed</Button> : null}
            {i.reviewStatus !== "actioned" ? <Button variant="secondary" pending={review.isPending} onClick={() => review.mutate("actioned")}><CheckCheck /> Mark actioned</Button> : null}
          </div>
        ) : null}
      </header>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <HubCard title="The finding">
          <dl className="space-y-4">
            {questions.map(([q, a]) => <div key={q}><dt className="text-sm font-medium text-navy">{q}</dt><dd className="mt-1 text-[15px] leading-relaxed text-graphite">{a || <span className="text-slate">Not recorded.</span>}</dd></div>)}
          </dl>
        </HubCard>
        <div className="space-y-5">
          <HubCard title="What evidence supports it?">
            {i.evidence.length ? <dl className="divide-y divide-line">{i.evidence.map((e) => <div key={e.label} className="flex justify-between gap-3 py-2 text-sm"><dt className="text-slate">{e.label}</dt><dd className="text-right text-navy">{e.value}</dd></div>)}</dl> : <p className="text-sm text-slate">No evidence recorded.</p>}
          </HubCard>
          <HubCard title="Details">
            <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              <dt className="text-slate">Measure</dt><dd className="text-navy">{METRICS[i.metric].label}</dd>
              <dt className="text-slate">Department</dt><dd className="text-navy">{config.data?.domains.find((d) => d.id === i.domain)?.label}</dd>
              <dt className="text-slate">Period</dt><dd className="text-navy">{monthLabel(i.period, "long")}</dd>
              <dt className="text-slate">Generated</dt><dd className="text-navy">{formatDateTime(i.createdAt)}</dd>
              <dt className="text-slate">Source</dt><dd>{ds ? <Link href={`/intelligence/data/${ds.id}`} className="text-navy hover:text-teal-strong hover:underline">{ds.name}</Link> : <span className="text-slate">—</span>}</dd>
              {author ? <><dt className="text-slate">Author</dt><dd className="text-navy">{author.firstName} {author.lastName}</dd></> : null}
            </dl>
          </HubCard>
        </div>
      </div>
    </div>
  );
}

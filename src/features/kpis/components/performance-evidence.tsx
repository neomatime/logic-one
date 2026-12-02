"use client";

import { addMonths, startOfQuarter, endOfQuarter } from "date-fns";
import { AlertOctagon, ChevronRight, Info, MessageSquarePlus, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SectionCard } from "@/components/common/section";
import { EmptyState, QueryBoundary } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge, Skeleton } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { AttachmentChip } from "@/features/my-work/components/kpi-link-dialog";
import { accountabilityContext, evidenceByObjective } from "@/features/my-work/services/work-logic";
import { useAgreementWork, useAnnualReviews, useAppMutation, useCurrentUser, useKpiAgreements, useUsers } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { EvidenceRef, KpiAgreement } from "@/types/domain";
import { AnnualReviewPanel } from "./annual-review";
import { KPI_TABS, personName, StatusPill } from "./kpi-shell";

type PeriodKey = "cycle" | "Q1" | "Q2" | "Q3" | "Q4";

function rangeFor(a: KpiAgreement, key: PeriodKey) {
  if (key === "cycle") return { start: new Date(a.periodStart), end: new Date(a.periodEnd) };
  const q = Number(key.slice(1)) - 1;
  const start = startOfQuarter(addMonths(new Date(a.periodStart), q * 3));
  return { start, end: endOfQuarter(start) };
}

/** Employee adds context or identifies omitted evidence for an objective (logged as a context entry). */
function ContextDialog({ agreement, onOpenChange }: { agreement: KpiAgreement; onOpenChange: (o: boolean) => void }) {
  const [objectiveId, setObjectiveId] = useState(agreement.objectives[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const add = useAppMutation({
    mutationFn: async () => {
      const entry = await repositories.work.createEntry({ date: new Date().toISOString(), category: "context", title, description: text, taskId: null });
      await repositories.work.setLinks("entry", entry.id, [{ agreementId: agreement.id, objectiveId }]);
    },
    invalidate: ["work", "kpis"],
    success: "Context added to your evidence",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Add context or omitted evidence" description="Saved to your Work Log as a context entry and linked to the objective." />
        <DialogBody className="space-y-4">
          <FormField label="Objective" htmlFor="cx-obj"><Select id="cx-obj" value={objectiveId} onChange={(e) => setObjectiveId(e.target.value)}>{agreement.objectives.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</Select></FormField>
          <FormField label="Summary" htmlFor="cx-title"><Input id="cx-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Approved leave in March" /></FormField>
          <FormField label="Explanation" htmlFor="cx-text"><Textarea id="cx-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} /></FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={title.trim().length < 3 || text.trim().length < 5} pending={add.isPending} onClick={() => add.mutate(undefined)}>Add context</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SimpleRefs({ refs, empty }: { refs: EvidenceRef[]; empty: string }) {
  if (!refs.length) return <p className="text-sm text-slate">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {refs.map((r) => (
        <li key={`${r.recordType}-${r.recordId}`} className="flex items-center gap-3 py-2 text-sm">
          <span className="w-20 shrink-0 text-xs text-slate">{formatDate(r.date)}</span>
          <span className="flex-1 text-graphite">{r.title}</span>
          {r.category ? <Badge className="h-5 text-[11px]">{r.category}</Badge> : null}
        </li>
      ))}
    </ul>
  );
}

export function PerformanceEvidence({ agreementId }: { agreementId: string }) {
  const router = useRouter();
  const agreements = useKpiAgreements();
  const work = useAgreementWork(agreementId);
  const reviews = useAnnualReviews();
  const users = useUsers();
  const { data: me } = useCurrentUser();
  const [period, setPeriod] = useState<PeriodKey>("cycle");
  const [context, setContext] = useState(false);

  return (
    <div className="space-y-5">
      <QueryBoundary queries={[agreements, users, work, reviews]} skeleton={<div className="space-y-5"><Skeleton className="h-[180px]" /><Skeleton className="h-[400px]" /></div>}>
        {() => {
          const a = agreements.data!.find((x) => x.id === agreementId);
          if (!a) return <div className="border border-line bg-white"><EmptyState title="Agreement not found" action={<Button onClick={() => router.push("/kpis")}>Back to KPIs</Button>} /></div>;
          const isEmployee = a.employeeId === me?.id;
          const range = rangeFor(a, period);
          const ev = evidenceByObjective(a, work.data!, range);
          const review = reviews.data!.find((r) => r.agreementId === a.id);
          const hasAccountability = a.objectives.some((o) => o.component === "work-accountability");
          const ctx = hasAccountability ? accountabilityContext(work.data!, range) : null;
          return (
            <>
              <PageHero
                eyebrow={
                  <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-navy">
                    <Link href={KPI_TABS[0]!.href} className="hover:text-teal-strong">KPIs</Link>
                    <ChevronRight className="size-4 text-slate" aria-hidden />
                    <Link href={`/kpis/${a.id}`} className="hover:text-teal-strong">{a.title}</Link>
                  </nav>
                }
                title="Performance Evidence"
                description={`${personName(users.data!, a.employeeId)} · Manager ${personName(users.data!, a.managerId)}`}
              >
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <StatusPill agreement={a} />
                  <Select aria-label="Review period" className="w-52" value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)}>
                    <option value="cycle">Full cycle ({a.cycle})</option>
                    {(["Q1", "Q2", "Q3", "Q4"] as const).map((q) => <option key={q} value={q}>{q} {a.cycle}</option>)}
                  </Select>
                  <span className="text-xs text-slate">{formatDate(range.start)} – {formatDate(range.end)}</span>
                  {isEmployee && !["completed", "archived", "withdrawn"].includes(a.status) ? <Button size="sm" variant="secondary" onClick={() => setContext(true)}><MessageSquarePlus /> Add context or omitted evidence</Button> : null}
                </div>
              </PageHero>

              {!isEmployee ? (
                <p className="flex items-start gap-2 border-l-[3px] border-info-fg bg-info-bg/60 px-4 py-3 text-sm text-info-fg">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> You are viewing records the employee linked to this agreement, plus documented blockers and escalations. Personal notes and unrelated work are not shown, and you cannot edit the employee&apos;s submissions.
                </p>
              ) : null}

              <div className="space-y-4">
                {ev.objectives.map((o) => {
                  const obj = a.objectives.find((x) => x.id === o.objectiveId)!;
                  return (
                    <SectionCard key={o.objectiveId} title={o.title} description={`${obj.weight}% · target ${obj.target} ${obj.unit} · recorded ${obj.actual} ${obj.unit}`}>
                      {obj.component === "work-accountability" && ctx ? (
                        <div className="mb-4 border border-dashed border-line p-3 text-sm">
                          <p className="mb-2 text-slate">Context for the manager&apos;s judgement (not a score). Low volumes, leave and outages are normal and are never penalised automatically.</p>
                          <ul className="flex flex-wrap gap-2">
                            <li><Badge>{ctx.plannedCommitments} planned commitments</Badge></li>
                            <li><Badge>{ctx.commitmentsClosed} closed</Badge></li>
                            <li><Badge>{ctx.blockersCommunicated} blockers communicated</Badge></li>
                            <li><Badge>{ctx.progressUpdates} progress updates</Badge></li>
                            <li><Badge>{ctx.recordsWithEvidence} records with evidence</Badge></li>
                          </ul>
                        </div>
                      ) : null}
                      {o.records.length === 0 ? (
                        <p className="text-sm text-slate">No linked work in this period.{isEmployee ? " Link tasks, log entries or achievements from the agreement page or My Work." : ""}</p>
                      ) : (
                        <ul className="divide-y divide-line">
                          {o.records.map((r) => (
                            <li key={`${r.recordType}-${r.recordId}`} className="py-2.5">
                              <p className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="w-20 shrink-0 text-xs text-slate">{formatDate(r.date)}</span>
                                {isEmployee ? <Link className="text-navy hover:text-teal-strong" href={r.recordType === "achievement" ? "/my-journey?tab=achievements" : `/kpis/work?tab=${r.recordType === "task" ? "planner" : "log"}`}>{r.title}</Link> : <span className="text-navy">{r.title}</span>}
                                {r.category ? <Badge className="h-5 text-[11px]">{r.category}</Badge> : null}
                                <Badge className="h-5 text-[11px]">Employee statement</Badge>
                              </p>
                              {r.description ? <p className="mt-0.5 pl-[5.5rem] text-[13px] text-graphite">{r.description}</p> : null}
                              {r.attachments.length ? <div className="mt-1 flex flex-wrap gap-1.5 pl-[5.5rem]">{r.attachments.map((x) => <AttachmentChip key={x.id} attachment={x} />)}</div> : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </SectionCard>
                  );
                })}
              </div>

              <div className="grid gap-5 xl:grid-cols-3">
                <SectionCard title="Significant achievements"><SimpleRefs refs={ev.achievements} empty="None in this period." /></SectionCard>
                <SectionCard title="Completed deliverables"><SimpleRefs refs={ev.deliverables} empty="None in this period." /></SectionCard>
                <SectionCard title="Documented challenges & escalations" action={<AlertOctagon className="size-5 text-amber-fg" aria-hidden />}><SimpleRefs refs={ev.challenges} empty="None documented." /></SectionCard>
              </div>
              {ev.context.length ? <SectionCard title="Employee explanations"><SimpleRefs refs={ev.context} empty="" /></SectionCard> : null}

              <AnnualReviewPanel key={`${review?.id}-${review?.generatedAt}-${review?.status}`} agreement={a} review={review} isEmployee={isEmployee} users={users.data!} />
              {context ? <ContextDialog agreement={a} onOpenChange={setContext} /> : null}
              <p className="flex items-center gap-2 text-xs text-slate"><Trophy className="size-3.5" aria-hidden /> Evidence items reference the original records in My Work; nothing is copied.</p>
            </>
          );
        }}
      </QueryBoundary>
    </div>
  );
}

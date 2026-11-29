"use client";

import { FileText, RefreshCw, Send } from "lucide-react";
import { useState } from "react";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { SectionCard } from "@/components/common/section";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { FormField, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { downloadTextFile } from "@/lib/utils";
import type { AnnualReview, EvidenceRef, KpiAgreement, User } from "@/types/domain";
import { personName } from "./kpi-shell";

const SOURCE: Record<EvidenceRef["source"], { label: string; tone: "neutral" | "info" | "teal" }> = {
  employee: { label: "Employee statement", tone: "neutral" },
  manager: { label: "Manager-verified", tone: "info" },
  system: { label: "System record", tone: "teal" },
};

function RefList({ refs, empty }: { refs: EvidenceRef[]; empty: string }) {
  if (!refs.length) return <p className="text-sm text-slate">{empty}</p>;
  return (
    <ul className="space-y-1.5">
      {refs.map((r) => (
        <li key={`${r.recordType}-${r.recordId}`} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="w-24 shrink-0 text-xs text-slate tabular">{formatDate(r.date)}</span>
          <span className="flex-1 text-graphite">{r.title}</span>
          {r.category ? <Badge className="h-5 text-[11px]">{r.category}</Badge> : null}
          <Badge tone={SOURCE[r.source].tone} className="h-5 text-[11px]">{SOURCE[r.source].label}</Badge>
        </li>
      ))}
    </ul>
  );
}

function asText(review: AnnualReview, agreement: KpiAgreement, users: User[]) {
  const line = (r: EvidenceRef) => `  - ${formatDate(r.date)} · ${r.title}${r.category ? ` [${r.category}]` : ""} (${SOURCE[r.source].label})`;
  return [
    `ANNUAL PERFORMANCE REVIEW — ${review.status === "draft" ? "DRAFT — PENDING REVIEW" : `SUBMITTED ${formatDateTime(review.submittedAt)}`}`,
    `Employee: ${personName(users, review.employeeId)}`,
    `Manager: ${personName(users, review.managerId)}`,
    `Review period: ${formatDate(review.periodStart)} – ${formatDate(review.periodEnd)}`,
    `Agreement: ${agreement.title} (v${agreement.version})`,
    "",
    "AGREED OBJECTIVES AND LINKED WORK",
    ...review.objectives.flatMap((o) => [`* ${o.title} — ${o.weight}% · target ${o.target} ${o.unit} · recorded ${o.actual} ${o.unit} (System record)`, `  Criteria: ${o.criteria}`, ...o.records.map(line)]),
    "",
    "ACHIEVEMENTS",
    ...review.achievements.map(line),
    "",
    "COMPLETED DELIVERABLES",
    ...review.deliverables.map(line),
    "",
    "CHALLENGES AND BLOCKERS",
    ...review.challenges.map(line),
    "",
    "SUPPORTING EVIDENCE",
    ...review.attachments.map((a) => `  - ${a.name}${a.url ? ` (${a.url})` : ""}`),
    "",
    "EMPLOYEE COMMENTS (Employee statement)",
    review.employeeComments || "  —",
    "",
    "OMITTED EVIDENCE / CONTEXT (Employee statement)",
    review.omittedEvidence || "  —",
    "",
    "MANAGER EVALUATION",
    "  To be completed by the manager in the KPI final assessment.",
    "FINAL RATINGS",
    "  Not assigned by this draft. Ratings are recorded and signed in the KPI final assessment.",
  ].join("\n");
}

export function AnnualReviewPanel({ agreement, review, isEmployee, users }: { agreement: KpiAgreement; review?: AnnualReview; isEmployee: boolean; users: User[] }) {
  const [comments, setComments] = useState(review?.employeeComments ?? "");
  const [omitted, setOmitted] = useState(review?.omittedEvidence ?? "");
  const [confirm, setConfirm] = useState(false);
  const generate = useAppMutation({ mutationFn: () => repositories.evidence.generateAnnualReview(agreement.id), invalidate: ["work"], success: review ? "Draft regenerated from your latest records" : "Annual review draft generated" });
  const save = useAppMutation({ mutationFn: () => repositories.evidence.updateAnnualReview(review!.id, { employeeComments: comments, omittedEvidence: omitted }), invalidate: ["work"], success: "Draft saved" });
  const submit = useAppMutation({
    mutationFn: async () => {
      await repositories.evidence.updateAnnualReview(review!.id, { employeeComments: comments, omittedEvidence: omitted });
      return repositories.evidence.submitAnnualReview(review!.id);
    },
    invalidate: ["work"],
    success: "Review submitted to your manager and preserved as a snapshot",
  });
  const draft = review?.status === "draft";
  const canGenerate = isEmployee && ["active", "final-assessment"].includes(agreement.status) && review?.status !== "submitted";

  return (
    <SectionCard
      title="Annual review"
      description="Deterministic summary of your agreed objectives and linked work. No AI, and no ratings are assigned."
      action={
        <div className="flex flex-wrap gap-2">
          {review ? <Button size="sm" variant="secondary" onClick={() => downloadTextFile(`annual-review-${agreement.cycle}.txt`, asText(review, agreement, users), "text/plain;charset=utf-8")}><FileText /> Export</Button> : null}
          {canGenerate ? <Button size="sm" variant={review ? "secondary" : "primary"} pending={generate.isPending} onClick={() => generate.mutate(undefined)}><RefreshCw /> {review ? "Regenerate draft" : "Generate Annual Review"}</Button> : null}
        </div>
      }
    >
      {!review ? (
        <p className="text-sm text-slate">{isEmployee ? "Generate a draft when you are ready. You can review and add comments before submitting it to your manager." : "The employee has not submitted an annual review summary yet."}</p>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {draft ? <Badge tone="amber">Draft — Pending Review</Badge> : <Badge tone="success">Submitted {formatDateTime(review.submittedAt)} · snapshot locked</Badge>}
            <span className="text-xs text-slate">Generated {formatDateTime(review.generatedAt)}</span>
          </div>
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]">
            <dt className="text-slate">Employee</dt><dd className="text-navy">{personName(users, review.employeeId)}</dd>
            <dt className="text-slate">Manager</dt><dd className="text-navy">{personName(users, review.managerId)}</dd>
            <dt className="text-slate">Review period</dt><dd className="text-navy">{formatDate(review.periodStart)} – {formatDate(review.periodEnd)}</dd>
          </dl>
          <section>
            <h3 className="mb-2 text-sm font-medium text-navy">Agreed objectives and linked work</h3>
            <ol className="space-y-4">
              {review.objectives.map((o) => (
                <li key={o.objectiveId} className="border border-line p-4">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] text-navy">{o.title} <Badge tone="teal" className="h-5 text-[11px]">System record</Badge></p>
                  <p className="mb-2 text-xs text-slate">{o.weight}% · target {o.target} {o.unit} · recorded {o.actual} {o.unit}</p>
                  <RefList refs={o.records} empty="No linked work for this objective." />
                </li>
              ))}
            </ol>
          </section>
          <div className="grid gap-5 lg:grid-cols-3">
            <section><h3 className="mb-2 text-sm font-medium text-navy">Achievements</h3><RefList refs={review.achievements} empty="None recorded." /></section>
            <section><h3 className="mb-2 text-sm font-medium text-navy">Completed deliverables</h3><RefList refs={review.deliverables} empty="None recorded." /></section>
            <section><h3 className="mb-2 text-sm font-medium text-navy">Challenges & blockers</h3><RefList refs={review.challenges} empty="None recorded." /></section>
          </div>
          <section>
            <h3 className="mb-2 text-sm font-medium text-navy">Supporting evidence references</h3>
            {review.attachments.length ? <ul className="flex flex-wrap gap-2">{review.attachments.map((x) => <li key={`${x.recordId}-${x.name}`}><Badge>{x.name}</Badge></li>)}</ul> : <p className="text-sm text-slate">None.</p>}
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <FormField label="Employee comments (your statement)" htmlFor="ar-comments">
              <Textarea id="ar-comments" rows={5} value={comments} onChange={(e) => setComments(e.target.value)} disabled={!isEmployee || !draft} />
            </FormField>
            <FormField label="Omitted evidence or context (your statement)" htmlFor="ar-omitted" hint="Point out anything the draft missed, such as leave, outages or work done outside LOGIC ONE.">
              <Textarea id="ar-omitted" rows={5} value={omitted} onChange={(e) => setOmitted(e.target.value)} disabled={!isEmployee || !draft} />
            </FormField>
          </div>
          <section className="grid gap-4 border border-dashed border-line p-4 lg:grid-cols-2">
            <div><h3 className="text-sm font-medium text-navy">Manager evaluation</h3><p className="text-sm text-slate">Completed by the manager in the KPI final assessment.</p></div>
            <div><h3 className="text-sm font-medium text-navy">Final ratings</h3><p className="text-sm text-slate">Not assigned by this draft. Ratings are recorded and signed in the existing final assessment workflow.</p></div>
          </section>
          {isEmployee && draft ? (
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" pending={save.isPending} onClick={() => save.mutate(undefined)}>Save draft</Button>
              <Button onClick={() => setConfirm(true)}><Send /> Submit to manager</Button>
            </div>
          ) : null}
        </div>
      )}
      <ConfirmationDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Submit annual review?"
        description="Your manager will be able to read this summary. It becomes an immutable snapshot, and the work records it references are locked against silent edits (you can still add corrections)."
        confirmLabel="Submit"
        onConfirm={() => submit.mutateAsync(undefined)}
      />
    </SectionCard>
  );
}

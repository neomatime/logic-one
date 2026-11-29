"use client";

import { Archive, ChevronRight, FileSearch, Link2, Download, FileText, History, Paperclip, Pencil, PenLine, Send, ShieldAlert, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProgressRing } from "@/components/charts/charts";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { SectionCard } from "@/components/common/section";
import { EmptyState, QueryBoundary } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Badge, ProgressBar, Skeleton } from "@/components/ui/display";
import { FormField, Textarea } from "@/components/ui/form-controls";
import { useAgreementWork, useAppMutation, useCurrentUser, useKpiAgreements, usePermissions, useUsers } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { demoActAs, repositories } from "@/lib/repositories";
import { downloadBlob, formatBytes } from "@/lib/utils";
import type { KpiAgreementVersion, KpiObjective } from "@/types/domain";
import { agreementScore, currentQuarter, EDITABLE, nextAction, objectiveAchievement } from "../services/kpi-logic";
import { AgreementFormDialog, AttestationDialog, ProgressDialog, RatingsDialog } from "./kpi-dialogs";
import { exportAgreement, personName, StatusPill } from "./kpi-shell";
import { LinkedWorkList, LinkWorkDialog } from "./linked-work";

type Dialogs =
  | { kind: "edit" }
  | { kind: "sign-employee"; demo?: boolean }
  | { kind: "sign-manager"; demo?: boolean }
  | { kind: "amend"; demo?: boolean }
  | { kind: "withdraw" }
  | { kind: "delete" }
  | { kind: "archive" }
  | { kind: "progress"; objective: KpiObjective }
  | { kind: "quarterly" }
  | { kind: "self"; demo?: boolean }
  | { kind: "final" }
  | { kind: "ack"; role: "employee" | "manager"; demo?: boolean }
  | { kind: "hr" }
  | { kind: "version"; version: KpiAgreementVersion }
  | { kind: "link-work"; objective: KpiObjective }
  | null;

const INTENT = {
  employee: "I have reviewed this KPI agreement and accept its objectives, targets, weightings and evaluation criteria.",
  manager: "As the employee's manager, I approve this KPI agreement and authorise it to become active.",
  finalEmployee: "I acknowledge the final assessment results for this agreement.",
  finalManager: "I confirm the final ratings and acknowledge the assessment results.",
};

export function AgreementDetail({ agreementId }: { agreementId: string }) {
  const router = useRouter();
  const agreements = useKpiAgreements();
  const work = useAgreementWork(agreementId);
  const users = useUsers();
  const { data: me } = useCurrentUser();
  const { can } = usePermissions();
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [disagreement, setDisagreement] = useState("");
  const close = (o: boolean) => !o && setDialog(null);

  const k = repositories.kpis;
  const run = useAppMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    invalidate: ["kpis", "performance"],
    success: "Agreement updated",
  });

  return (
    <QueryBoundary queries={[agreements, users]} skeleton={<div className="space-y-5"><Skeleton className="h-[200px]" /><Skeleton className="h-[420px]" /></div>}>
      {() => {
        const a = agreements.data!.find((x) => x.id === agreementId);
        const canOversee = can("kpi.oversee");
        if (!a || (a.employeeId !== me?.id && a.managerId !== me?.id && !canOversee)) {
          return (
            <div className="border border-line bg-white">
              <EmptyState title="Agreement not found" description="It does not exist or you do not have access to it." action={<Button onClick={() => router.push("/kpis")}>Back to KPIs</Button>} />
            </div>
          );
        }
        const u = users.data!;
        const isEmployee = a.employeeId === me?.id;
        const isManager = a.managerId === me?.id;
        const fa = a.finalAssessment;
        const next = nextAction(a);
        const ackBy = (role: "employee" | "manager") => a.attestations.some((x) => x.kind === "final-assessment" && x.role === role);
        const usedQuarters = a.quarterlyReviews.map((r) => r.quarter);
        const counterparty = isManager ? a.employeeId : a.managerId;
        const counterpartyName = personName(u, counterparty);
        const act = (fn: () => Promise<unknown>, demo?: boolean) => run.mutateAsync(demo ? () => demoActAs(counterparty, fn) : fn);

        /* Primary actions for the signed-in user. */
        const actions: React.ReactNode[] = [];
        if (isManager && EDITABLE.includes(a.status)) {
          actions.push(<Button key="edit" variant="secondary" onClick={() => setDialog({ kind: "edit" })}><Pencil /> {a.status === "amendment-requested" ? "Amend agreement" : "Edit draft"}</Button>);
          actions.push(<Button key="send" onClick={() => run.mutate(() => k.submitToEmployee(a.id))}><Send /> {a.status === "amendment-requested" ? `Send v${a.version + 1} to employee` : "Send to employee"}</Button>);
        }
        if (isEmployee && a.status === "pending-employee") {
          actions.push(<Button key="sign" onClick={() => setDialog({ kind: "sign-employee" })}><PenLine /> Accept & sign</Button>);
          actions.push(<Button key="amend" variant="secondary" onClick={() => setDialog({ kind: "amend" })}>Request amendment</Button>);
        }
        if (isManager && a.status === "pending-manager") actions.push(<Button key="countersign" onClick={() => setDialog({ kind: "sign-manager" })}><PenLine /> Countersign & approve</Button>);
        if (isManager && a.status === "active" && usedQuarters.length < 4) actions.push(<Button key="qr" variant="secondary" onClick={() => setDialog({ kind: "quarterly" })}>Record quarterly review</Button>);
        if (isEmployee && (a.status === "active" || (a.status === "final-assessment" && !fa?.selfSubmittedAt))) actions.push(<Button key="self" onClick={() => setDialog({ kind: "self" })}>Complete self-assessment</Button>);
        if (isManager && a.status === "final-assessment" && fa?.selfSubmittedAt && !fa.managerSubmittedAt) actions.push(<Button key="final" onClick={() => setDialog({ kind: "final" })}>Provide final ratings</Button>);
        if (a.status === "final-assessment" && fa?.managerSubmittedAt) {
          if (isManager && !ackBy("manager")) actions.push(<Button key="ackm" onClick={() => setDialog({ kind: "ack", role: "manager" })}><PenLine /> Acknowledge results</Button>);
          if (isEmployee && !ackBy("employee")) actions.push(<Button key="acke" onClick={() => setDialog({ kind: "ack", role: "employee" })}><PenLine /> Acknowledge results</Button>);
        }
        if (canOversee && fa?.disagreement && !fa.hrResolution) actions.push(<Button key="hr" variant="secondary" onClick={() => setDialog({ kind: "hr" })}>Record HR resolution</Button>);
        actions.push(<Button key="evidence" variant="secondary" asChild><Link href={`/kpis/${a.id}/evidence`}><FileSearch /> Performance evidence</Link></Button>);
        if (a.status === "completed" || a.status === "archived" || a.status === "active") actions.push(<Button key="export" variant="secondary" onClick={() => exportAgreement(a, u)}><Download /> Export</Button>);
        if (a.status === "completed" && (isManager || canOversee)) actions.push(<Button key="archive" variant="ghost" onClick={() => setDialog({ kind: "archive" })}><Archive /> Archive</Button>);
        if ((isManager || canOversee) && ["pending-employee", "amendment-requested", "pending-manager"].includes(a.status)) actions.push(<Button key="withdraw" variant="ghost" className="text-danger-fg" onClick={() => setDialog({ kind: "withdraw" })}><Undo2 /> Withdraw</Button>);
        if (isManager && a.status === "draft" && !a.history.some((h) => h.action === "submitted")) actions.push(<Button key="delete" variant="ghost" className="text-danger-fg" onClick={() => setDialog({ kind: "delete" })}><Trash2 /> Delete draft</Button>);

        /* Demo-only counterparty controls, so one person can walk the full workflow. */
        const demo: React.ReactNode[] = [];
        if (isManager && a.status === "pending-employee") {
          demo.push(<Button key="d1" size="sm" variant="secondary" onClick={() => setDialog({ kind: "sign-employee", demo: true })}>Accept & sign as {counterpartyName}</Button>);
          demo.push(<Button key="d2" size="sm" variant="secondary" onClick={() => setDialog({ kind: "amend", demo: true })}>Request amendment as {counterpartyName}</Button>);
        }
        if (isEmployee && a.status === "pending-manager") demo.push(<Button key="d3" size="sm" variant="secondary" onClick={() => setDialog({ kind: "sign-manager", demo: true })}>Countersign as {counterpartyName}</Button>);
        if (isManager && (a.status === "active" || (a.status === "final-assessment" && !fa?.selfSubmittedAt))) demo.push(<Button key="d4" size="sm" variant="secondary" onClick={() => setDialog({ kind: "self", demo: true })}>Submit self-assessment as {counterpartyName}</Button>);
        if (a.status === "final-assessment" && fa?.managerSubmittedAt) {
          if (isManager && !ackBy("employee")) demo.push(<Button key="d5" size="sm" variant="secondary" onClick={() => setDialog({ kind: "ack", role: "employee", demo: true })}>Acknowledge as {counterpartyName}</Button>);
          if (isEmployee && !ackBy("manager")) demo.push(<Button key="d6" size="sm" variant="secondary" onClick={() => setDialog({ kind: "ack", role: "manager", demo: true })}>Acknowledge as {counterpartyName}</Button>);
        }

        const score = agreementScore(a);
        const locked = !EDITABLE.includes(a.status);

        return (
          <div className="space-y-5">
            <PageHero
              eyebrow={
                <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-navy">
                  <Link href={isEmployee ? "/kpis" : "/kpis/team"} className="hover:text-teal-strong">{isEmployee ? "My KPIs" : "Team KPIs"}</Link>
                  <ChevronRight className="size-4 text-slate" aria-hidden />
                  <span>{personName(u, a.employeeId)}</span>
                </nav>
              }
              title={a.title}
              description={`${personName(u, a.employeeId)} · Manager ${personName(u, a.managerId)} · ${formatDate(a.periodStart)} – ${formatDate(a.periodEnd)}`}
            >
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <StatusPill agreement={a} />
                <Badge>Version {a.version}</Badge>
                {locked && a.status !== "withdrawn" && a.status !== "pending-employee" && a.status !== "pending-manager" ? <Badge tone="info">Signed & locked</Badge> : null}
                {next.party ? <span className="text-sm text-slate">Next: {next.label} ({next.party === "employee" ? personName(u, a.employeeId) : personName(u, a.managerId)})</span> : null}
              </div>
            </PageHero>

            {actions.length ? <div className="flex flex-wrap gap-3" role="toolbar" aria-label="Agreement actions">{actions}</div> : null}

            {demo.length ? (
              <section aria-label="Demo controls" className="flex flex-wrap items-center gap-3 border border-dashed border-amber-fg/60 bg-amber-bg/40 px-4 py-3">
                <ShieldAlert className="size-4 text-amber-fg" aria-hidden />
                <span className="text-sm text-amber-fg">Demo: simulate the other party (each person signs in themselves in production)</span>
                {demo}
              </section>
            ) : null}

            {a.status === "withdrawn" ? <p className="border border-line bg-offwhite px-4 py-3 text-sm text-slate">Withdrawn: {a.withdrawnReason}</p> : null}
            {a.amendmentRequests.filter((r) => !r.resolvedAt).map((r) => (
              <div key={r.id} className="border-l-[3px] border-danger-fg bg-danger-bg/50 px-4 py-3 text-sm">
                <p className="font-medium text-navy">Amendment requested by {personName(u, r.requestedBy)} · {formatDateTime(r.requestedAt)}</p>
                <p className="mt-1 text-graphite">{r.reason}</p>
              </div>
            ))}

            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
              <SectionCard title="Objectives" description={`Weightings total ${a.objectives.reduce((s, o) => s + o.weight, 0)}%`} bodyClassName="px-0 pb-0">
                <ul className="divide-y divide-line border-t border-line">
                  {a.objectives.map((o) => (
                    <li key={o.id} className="px-5 py-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] text-navy">{o.title} <span className="text-xs text-slate">· {o.weight}% · {o.focusArea}</span></p>
                          <p className="text-xs text-slate">{o.criteria}</p>
                        </div>
                        <div className="flex items-center gap-3 lg:w-80">
                          <span className="w-28 text-right text-sm tabular">{o.actual} / {o.target} {o.unit}</span>
                          <ProgressBar value={objectiveAchievement(o)} label={`${o.title} achievement`} className="flex-1" />
                          <span className="w-10 text-right text-sm tabular">{Math.round(objectiveAchievement(o))}%</span>
                        </div>
                        {isEmployee && a.status === "active" ? <Button size="sm" variant="secondary" onClick={() => setDialog({ kind: "progress", objective: o })}>Update</Button> : null}
                        {isEmployee && !["completed", "archived", "withdrawn"].includes(a.status) ? <Button size="sm" variant="ghost" aria-label={`Link work to ${o.title}`} onClick={() => setDialog({ kind: "link-work", objective: o })}><Link2 /> Link work</Button> : null}
                      </div>
                      {o.component === "work-accountability" ? <p className="mt-1 text-xs text-info-fg">Work Management & Accountability component — assessed by manager judgement, never by activity counts.</p> : null}
                      <LinkedWorkList agreement={a} objective={o} data={work.data} isEmployee={isEmployee} />
                      {o.progressUpdates.length ? (
                        <details className="mt-2 text-sm">
                          <summary className="cursor-pointer text-xs text-teal-strong">{o.progressUpdates.length} progress update{o.progressUpdates.length === 1 ? "" : "s"}</summary>
                          <ul className="mt-2 space-y-2 border-l-[3px] border-line pl-3">
                            {[...o.progressUpdates].reverse().map((p) => (
                              <li key={p.id}>
                                <p className="text-graphite">{p.value} {o.unit} — {p.comment}</p>
                                <p className="flex flex-wrap items-center gap-2 text-xs text-slate">
                                  {formatDateTime(p.at)} · {personName(u, p.by)}
                                  {p.evidence ? (
                                    <button
                                      type="button"
                                      disabled={!p.evidence.blobId}
                                      className="inline-flex items-center gap-1 text-teal-strong disabled:text-slate"
                                      onClick={async () => {
                                        const blob = p.evidence?.blobId ? await k.getEvidence(p.evidence.blobId) : undefined;
                                        if (blob) downloadBlob(p.evidence!.fileName, blob);
                                      }}
                                      title={p.evidence.blobId ? "Download evidence" : "Seeded demo evidence has no file content"}
                                    >
                                      <Paperclip className="size-3" /> {p.evidence.fileName} ({formatBytes(p.evidence.sizeBytes)})
                                    </button>
                                  ) : null}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </SectionCard>

              <div className="space-y-5">
                <SectionCard title="Score">
                  <div className="flex items-center gap-5">
                    <ProgressRing value={score} size={120} sublabel={a.status === "completed" ? "Final" : "Progress"} />
                    <p className="text-sm text-slate">{a.status === "completed" ? `Final rating ${fa?.overallRating ?? "—"}/5. Results feed the Performance module.` : "Weighted achievement against targets."}</p>
                  </div>
                </SectionCard>
                <SectionCard title="Sign-off" description="Demo attestations — not legally verified electronic signatures.">
                  {a.attestations.length === 0 ? <p className="text-sm text-slate">Not yet signed.</p> : (
                    <ul className="space-y-3 text-sm">
                      {a.attestations.map((s) => (
                        <li key={s.id} className="border-l-[3px] border-teal pl-3">
                          <p className="text-navy">{s.userName} <span className="text-xs text-slate">({s.role}, {s.kind === "agreement" ? "agreement" : "final results"}, v{s.agreementVersion})</span></p>
                          <p className="text-xs text-slate">“{s.intent}”</p>
                          <p className="text-xs text-slate">{formatDateTime(s.signedAt)} · <span className="text-amber-fg">Demo attestation</span></p>
                        </li>
                      ))}
                    </ul>
                  )}
                </SectionCard>
              </div>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <SectionCard title="Quarterly reviews" description="Annual agreement with quarterly reviews.">
                {a.quarterlyReviews.length === 0 ? <p className="text-sm text-slate">No reviews recorded yet. Current quarter: {currentQuarter()}.</p> : (
                  <ul className="divide-y divide-line">
                    {a.quarterlyReviews.map((r) => (
                      <li key={r.id} className="py-3 text-sm">
                        <p className="flex items-center gap-2 text-navy"><Badge tone="teal">{r.quarter}</Badge> {formatDate(r.reviewedAt)} · {personName(u, r.reviewerId)}</p>
                        <p className="mt-1 text-graphite">{r.feedback}</p>
                        <p className="mt-1 text-xs text-slate">Ratings: {r.ratings.map((x) => `${a.objectives.find((o) => o.id === x.objectiveId)?.title.split(" ")[0] ?? "—"} ${x.rating}/5`).join(" · ")}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>
              <SectionCard title="Final assessment">
                {!fa ? <p className="text-sm text-slate">Starts when the employee submits a self-assessment at the end of the cycle.</p> : (
                  <dl className="space-y-3 text-sm">
                    <div><dt className="text-slate">Self-assessment</dt><dd className="text-graphite">{fa.selfSubmittedAt ? `${fa.selfComment} (submitted ${formatDate(fa.selfSubmittedAt)})` : "Pending"}</dd></div>
                    <div><dt className="text-slate">Manager rating</dt><dd className="text-graphite">{fa.managerSubmittedAt ? `${fa.overallRating}/5 — ${fa.managerComment}` : "Pending"}</dd></div>
                    <div><dt className="text-slate">Acknowledged</dt><dd className="text-graphite">Employee {ackBy("employee") ? "✓" : "—"} · Manager {ackBy("manager") ? "✓" : "—"}</dd></div>
                    {fa.disagreement ? <div className="border-l-[3px] border-amber-fg bg-amber-bg/50 px-3 py-2"><dt className="text-amber-fg">Employee disagreement</dt><dd className="text-graphite">{fa.disagreement}</dd>{fa.hrResolution ? <dd className="mt-1 text-graphite"><span className="text-slate">HR resolution:</span> {fa.hrResolution}</dd> : null}</div> : null}
                  </dl>
                )}
              </SectionCard>
              <SectionCard title="Versions" description="Each amendment issues a new version; signed versions are preserved.">
                <ul className="divide-y divide-line">
                  {[...a.versions].reverse().map((v) => (
                    <li key={v.version} className="flex items-center gap-3 py-2.5 text-sm">
                      <FileText className="size-4 text-teal" aria-hidden />
                      <span className="flex-1"><span className="block text-navy">Version {v.version}{v.version === a.version ? " (current)" : ""}</span><span className="block text-xs text-slate">{formatDateTime(v.createdAt)} · {v.summary}</span></span>
                      <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: "version", version: v })}>View</Button>
                    </li>
                  ))}
                </ul>
              </SectionCard>
              <SectionCard title="Audit history">
                <ol className="max-h-80 space-y-3 overflow-y-auto text-sm">
                  {[...a.history].reverse().map((h) => (
                    <li key={h.id} className="flex gap-3">
                      <History className="mt-0.5 size-4 shrink-0 text-slate" aria-hidden />
                      <span><span className="block text-graphite">{h.note}</span><span className="block text-xs text-slate">{formatDateTime(h.at)} · {personName(u, h.actorId)}</span></span>
                    </li>
                  ))}
                </ol>
              </SectionCard>
            </div>

            {/* Dialogs */}
            {dialog?.kind === "link-work" ? <LinkWorkDialog agreement={a} objective={dialog.objective} onOpenChange={close} /> : null}
            {dialog?.kind === "edit" ? <AgreementFormDialog open onOpenChange={close} agreement={a} /> : null}
            {dialog?.kind === "sign-employee" ? (
              <AttestationDialog open onOpenChange={close} agreement={a} title={dialog.demo ? `Demo: sign as ${counterpartyName}` : "Accept & sign agreement"} signerName={personName(u, a.employeeId)} intent={INTENT.employee} confirmLabel="Sign agreement" onConfirm={() => act(() => k.employeeSign(a.id, INTENT.employee), dialog.demo)} />
            ) : null}
            {dialog?.kind === "sign-manager" ? (
              <AttestationDialog open onOpenChange={close} agreement={a} title={dialog.demo ? `Demo: countersign as ${counterpartyName}` : "Countersign & approve"} signerName={personName(u, a.managerId)} intent={INTENT.manager} confirmLabel="Countersign & activate" onConfirm={() => act(() => k.managerSign(a.id, INTENT.manager), dialog.demo)} />
            ) : null}
            {dialog?.kind === "ack" ? (
              <AttestationDialog
                open
                onOpenChange={close}
                agreement={a}
                title={dialog.demo ? `Demo: acknowledge as ${counterpartyName}` : "Acknowledge final results"}
                signerName={personName(u, dialog.role === "employee" ? a.employeeId : a.managerId)}
                intent={dialog.role === "employee" ? INTENT.finalEmployee : INTENT.finalManager}
                confirmLabel="Acknowledge"
                extra={
                  dialog.role === "employee" ? (
                    <FormField label="Record disagreement (optional)" htmlFor="ack-disagree" hint="Acknowledging confirms you have seen the results, not that you agree. HR reviews recorded disagreements.">
                      <Textarea id="ack-disagree" rows={3} value={disagreement} onChange={(ev) => setDisagreement(ev.target.value)} />
                    </FormField>
                  ) : null
                }
                onConfirm={() => act(() => k.acknowledgeFinal(a.id, { intent: dialog.role === "employee" ? INTENT.finalEmployee : INTENT.finalManager, disagreement: dialog.role === "employee" ? disagreement : undefined }), dialog.demo)}
              />
            ) : null}
            <ConfirmationDialog open={dialog?.kind === "amend"} onOpenChange={close} title="Request amendment" description="Explain what needs to change. Your manager will issue a new version for you to review." requireReason reasonLabel="Requested changes" confirmLabel="Send request" onConfirm={(reason) => act(() => k.requestAmendment(a.id, reason), dialog?.kind === "amend" ? dialog.demo : false)} />
            <ConfirmationDialog open={dialog?.kind === "withdraw"} onOpenChange={close} destructive title="Withdraw agreement?" description="The agreement will be withdrawn and kept in History. Signed records cannot be withdrawn." requireReason reasonLabel="Reason for withdrawal" confirmLabel="Withdraw" onConfirm={(reason) => run.mutateAsync(() => k.withdraw(a.id, reason))} />
            <ConfirmationDialog open={dialog?.kind === "delete"} onOpenChange={close} destructive title="Delete draft?" description="This draft has never been sent and will be permanently removed." confirmLabel="Delete draft" onConfirm={async () => { await run.mutateAsync(() => k.deleteDraft(a.id)); router.push("/kpis/team"); }} />
            <ConfirmationDialog open={dialog?.kind === "archive"} onOpenChange={close} title="Archive agreement?" description="The completed agreement stays in History with its signed record." confirmLabel="Archive" onConfirm={() => run.mutateAsync(() => k.archive(a.id))} />
            <ConfirmationDialog open={dialog?.kind === "hr"} onOpenChange={close} title="Record HR resolution" description="Record how the employee's disagreement was resolved. This is added to the agreement's audit history." requireReason reasonLabel="Resolution" confirmLabel="Save resolution" onConfirm={(reason) => run.mutateAsync(() => k.resolveDispute(a.id, reason))} />
            {dialog?.kind === "progress" ? <ProgressDialog agreement={a} objective={dialog.objective} onOpenChange={close} /> : null}
            {dialog?.kind === "quarterly" ? (
              <RatingsDialog open onOpenChange={close} agreement={a} mode="quarterly" usedQuarters={usedQuarters} title="Quarterly review" description="Assess progress and record feedback against each KPI." pending={run.isPending} onSubmit={(v) => run.mutate(() => k.addQuarterlyReview(a.id, { quarter: v.quarter, feedback: v.comment, ratings: v.ratings }).then(() => setDialog(null)))} />
            ) : null}
            {dialog?.kind === "self" ? (
              <RatingsDialog open onOpenChange={close} agreement={a} mode="self" title={dialog.demo ? `Demo: self-assessment as ${counterpartyName}` : "Self-assessment"} description="Rate your own performance against each objective. This starts the final assessment." pending={run.isPending} onSubmit={(v) => act(() => k.submitSelfAssessment(a.id, { ratings: v.ratings, comment: v.comment }), dialog.demo).then(() => setDialog(null)).catch(() => undefined)} />
            ) : null}
            {dialog?.kind === "final" ? (
              <RatingsDialog open onOpenChange={close} agreement={a} mode="final" title="Final ratings" description="Provide final ratings for each objective and an overall rating." pending={run.isPending} onSubmit={(v) => run.mutate(() => k.submitManagerAssessment(a.id, { ratings: v.ratings, comment: v.comment, overallRating: v.overall }).then(() => setDialog(null)))} />
            ) : null}
            <Dialog open={dialog?.kind === "version"} onOpenChange={close}>
              <DialogContent size="lg">
                {dialog?.kind === "version" ? (
                  <>
                    <DialogHeader title={`Version ${dialog.version.version}`} description={`${formatDateTime(dialog.version.createdAt)} · ${dialog.version.summary}`} />
                    <DialogBody>
                      <ul className="divide-y divide-line border border-line text-sm">
                        {dialog.version.objectives.map((o) => (
                          <li key={o.id} className="px-3 py-2.5"><span className="text-navy">{o.title}</span> <span className="text-xs text-slate">· {o.weight}% · target {o.target} {o.unit}</span><span className="block text-xs text-slate">{o.criteria}</span></li>
                        ))}
                      </ul>
                    </DialogBody>
                  </>
                ) : null}
              </DialogContent>
            </Dialog>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

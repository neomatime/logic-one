"use client";

import { Download } from "lucide-react";
import { BarList, SegmentDonut, SegmentLegend } from "@/components/charts/charts";
import { SectionCard } from "@/components/common/section";
import { QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/display";
import { useAcknowledgements, useDeclarations, useObligations, usePolicies, useUsers } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { downloadTextFile, toCsv } from "@/lib/utils";
import { acknowledgementRate, complianceScore, domainScores, isOverdue, latestVersion } from "../services/selectors";
import { ComplianceShell } from "./compliance-shell";

export function ComplianceReports() {
  const obligations = useObligations();
  const policies = usePolicies();
  const acks = useAcknowledgements();
  const users = useUsers();
  const declarations = useDeclarations();
  const queries = [obligations, policies, acks, users, declarations];

  const exportObligations = () => {
    const name = (id: string) => { const u = users.data?.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : id; };
    downloadTextFile(
      `logic-one-compliance-obligations-${formatDate(new Date(), "yyyy-MM-dd")}.csv`,
      toCsv(obligations.data!.map((o) => ({ Title: o.title, Type: o.kind, Domain: o.domain, Assignee: name(o.assigneeId), Due: formatDate(o.dueDate, "yyyy-MM-dd"), Status: o.status, Overdue: isOverdue(o) ? "yes" : "no", Completed: formatDate(o.completedAt, "yyyy-MM-dd") }))),
    );
  };
  const exportPolicies = () => {
    downloadTextFile(
      `logic-one-policy-acknowledgements-${formatDate(new Date(), "yyyy-MM-dd")}.csv`,
      toCsv(policies.data!.filter((p) => p.status === "active").map((p) => ({ Code: p.code, Policy: p.title, Version: latestVersion(p)?.version, Domain: p.domain, "Requires acknowledgement": p.requiresAcknowledgement ? "yes" : "no", "Acknowledgement rate %": Math.round(acknowledgementRate(p, acks.data!, users.data!)) }))),
    );
  };

  return (
    <ComplianceShell>
      <QueryBoundary queries={queries}>
        {() => {
          const score = complianceScore(obligations.data!);
          const live = obligations.data!.filter((o) => o.status !== "withdrawn");
          const statusSegments = [
            { label: "Completed", value: live.filter((o) => o.status === "completed").length },
            { label: "In progress", value: live.filter((o) => o.status === "in-progress").length },
            { label: "Open (on time)", value: live.filter((o) => o.status === "open" && !isOverdue(o)).length },
            { label: "Overdue", value: live.filter((o) => isOverdue(o)).length },
          ];
          const active = users.data!.filter((u) => u.status === "active");
          const declared = active.filter((u) => declarations.data!.some((d) => d.userId === u.id && d.submittedAt && new Date(d.submittedAt) > new Date(Date.now() - 365 * 86_400_000))).length;
          return (
            <div className="grid gap-5 xl:grid-cols-3">
              <SectionCard title="Compliance by Domain" description={`Overall ${Math.round(score)}% on track`} action={<Button size="sm" variant="secondary" onClick={exportObligations}><Download /> Export CSV</Button>}>
                <BarList items={domainScores(obligations.data!)} />
              </SectionCard>
              <SectionCard title="Obligation Status" description={`${live.length} active and completed obligations`}>
                <div className="flex flex-col items-center gap-6 sm:flex-row">
                  <SegmentDonut segments={statusSegments} centre={String(live.length)} caption="Obligations" size={150} />
                  <SegmentLegend items={statusSegments} format={(v) => String(v)} />
                </div>
              </SectionCard>
              <SectionCard title="Annual Declarations" description="Submitted in the last 12 months">
                <p className="text-4xl font-light text-navy tabular">{declared}/{active.length}</p>
                <ProgressBar className="mt-4" value={(declared / Math.max(1, active.length)) * 100} label="Declarations submitted" />
                <p className="mt-3 text-sm text-slate">Declarations are due on each employee&apos;s employment anniversary.</p>
              </SectionCard>
              <SectionCard className="xl:col-span-3" title="Policy Acknowledgement" description="Current version acknowledged by active employees" action={<Button size="sm" variant="secondary" onClick={exportPolicies}><Download /> Export CSV</Button>}>
                <BarList items={policies.data!.filter((p) => p.status === "active" && p.requiresAcknowledgement).map((p) => ({ label: `${p.title} v${latestVersion(p)?.version}`, value: acknowledgementRate(p, acks.data!, users.data!) }))} />
              </SectionCard>
            </div>
          );
        }}
      </QueryBoundary>
    </ComplianceShell>
  );
}

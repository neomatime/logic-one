"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { Archive, CheckCircle2, FileText, Pencil, Plus, Send } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { DataTable } from "@/components/common/data-table";
import { SearchField } from "@/components/common/search-field";
import { StatusBadge } from "@/components/common/section";
import { NoResults, QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge, ProgressBar } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { RichText } from "@/features/learning/components/learning-shell";
import { useAcknowledgements, useAppMutation, useCurrentUser, usePermissions, usePolicies, useUsers } from "@/hooks/use-data";
import { daysUntil, formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { Acknowledgement, Policy } from "@/types/domain";
import { acknowledgementRate, DOMAINS, latestVersion, policyAckState } from "../services/selectors";
import { ComplianceShell } from "./compliance-shell";

function defaultAckDueDate() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return formatDate(d, "yyyy-MM-dd");
}

const TEAMS = ["Compliance", "Governance", "IT", "Operations", "People"];

const policySchema = z.object({
  title: z.string().trim().min(4, "Enter a policy title"),
  code: z.string().trim().regex(/^[A-Z]{2,4}-\d{3}$/, "Use a code like POL-011"),
  domain: z.enum(["Regulatory", "Internal Governance", "Information Security", "Health, Safety & Environment", "Operational Controls"]),
  ownerTeam: z.string().min(1),
  reviewDate: z.string().min(1, "Choose a review date"),
  requiresAcknowledgement: z.boolean(),
  summary: z.string().optional(),
  body: z.string().optional(),
});

function PolicyFormDialog({ open, onOpenChange, policy }: { open: boolean; onOpenChange: (o: boolean) => void; policy?: Policy }) {
  const form = useForm<z.infer<typeof policySchema>>({
    resolver: zodResolver(policySchema),
    values: policy
      ? { title: policy.title, code: policy.code, domain: policy.domain, ownerTeam: policy.ownerTeam, reviewDate: formatDate(policy.reviewDate, "yyyy-MM-dd"), requiresAcknowledgement: policy.requiresAcknowledgement }
      : { title: "", code: "", domain: "Regulatory", ownerTeam: "Compliance", reviewDate: "", requiresAcknowledgement: true, summary: "", body: "" },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof policySchema>) => {
      const meta = { title: v.title, code: v.code, domain: v.domain, ownerTeam: v.ownerTeam, reviewDate: new Date(v.reviewDate).toISOString(), requiresAcknowledgement: v.requiresAcknowledgement };
      return policy ? repositories.compliance.updatePolicy(policy.id, meta) : repositories.compliance.createPolicy({ ...meta, summary: v.summary || "Initial draft.", body: v.body || "" });
    },
    invalidate: ["compliance"],
    success: policy ? "Policy details saved" : "Draft policy created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={policy ? "Edit policy details" : "New policy"} description={policy ? "Metadata only. Content changes are published as a new version." : "New policies start as drafts and are published as version 1.0."} />
          <DialogBody className="grid gap-4 sm:grid-cols-3">
            <FormField className="sm:col-span-2" label="Title" htmlFor="pol-title" error={e.title?.message}>
              <Input id="pol-title" {...form.register("title")} />
            </FormField>
            <FormField label="Code" htmlFor="pol-code" error={e.code?.message}>
              <Input id="pol-code" placeholder="POL-011" {...form.register("code")} />
            </FormField>
            <FormField label="Domain" htmlFor="pol-domain">
              <Select id="pol-domain" {...form.register("domain")}>
                {DOMAINS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Owner" htmlFor="pol-owner">
              <Select id="pol-owner" {...form.register("ownerTeam")}>
                {TEAMS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Next review" htmlFor="pol-review" error={e.reviewDate?.message}>
              <Input id="pol-review" type="date" {...form.register("reviewDate")} />
            </FormField>
            <label className="flex items-center gap-2 text-sm sm:col-span-3">
              <input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...form.register("requiresAcknowledgement")} /> Employees must acknowledge this policy
            </label>
            {!policy ? (
              <>
                <FormField className="sm:col-span-3" label="Summary" htmlFor="pol-summary">
                  <Input id="pol-summary" {...form.register("summary")} />
                </FormField>
                <FormField className="sm:col-span-3" label="Draft content" htmlFor="pol-body">
                  <Textarea id="pol-body" rows={6} {...form.register("body")} />
                </FormField>
              </>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              {policy ? "Save details" : "Create draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const versionSchema = z.object({
  version: z.string().trim().regex(/^\d+\.\d+$/, "Use a version like 3.1"),
  summary: z.string().trim().min(5, "Summarise what changed"),
  body: z.string().trim().min(20, "Enter the policy content"),
  dueDate: z.string().min(1, "Set an acknowledgement due date"),
});

function PublishVersionDialog({ policy, onOpenChange }: { policy: Policy | null; onOpenChange: (o: boolean) => void }) {
  const latest = policy ? latestVersion(policy) : undefined;
  const suggested = latest ? (policy?.status === "draft" ? "1.0" : `${Math.floor(Number(latest.version)) + 1}.0`) : "1.0";
  const form = useForm<z.infer<typeof versionSchema>>({
    resolver: zodResolver(versionSchema),
    values: { version: suggested, summary: "", body: latest?.body ?? "", dueDate: defaultAckDueDate() },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof versionSchema>) => repositories.compliance.publishPolicyVersion(policy!.id, { ...v, dueDate: new Date(`${v.dueDate}T17:00:00`).toISOString() }),
    invalidate: ["compliance"],
    success: (p) => `${p.title} v${latestVersion(p)?.version} published${p.requiresAcknowledgement ? " and acknowledgements assigned" : ""}`,
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={!!policy} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title="Publish new version" description={policy?.requiresAcknowledgement ? "Every active employee will be asked to acknowledge the new version." : undefined} />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="Version" htmlFor="pv-version" error={e.version?.message}>
              <Input id="pv-version" {...form.register("version")} />
            </FormField>
            <FormField label="Acknowledge by" htmlFor="pv-due" error={e.dueDate?.message}>
              <Input id="pv-due" type="date" {...form.register("dueDate")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Summary of changes" htmlFor="pv-summary" error={e.summary?.message}>
              <Input id="pv-summary" {...form.register("summary")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Policy content" htmlFor="pv-body" error={e.body?.message}>
              <Textarea id="pv-body" rows={8} {...form.register("body")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              <Send /> Publish
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PolicyModal({ policy, acks, onOpenChange, onEdit, onPublish, onArchive }: { policy: Policy | null; acks: Acknowledgement[]; onOpenChange: (o: boolean) => void; onEdit: () => void; onPublish: () => void; onArchive: () => void }) {
  const { data: user } = useCurrentUser();
  const users = useUsers();
  const { can } = usePermissions();
  const manage = can("compliance.manage");
  const [confirmed, setConfirmed] = useState(false);
  const acknowledge = useAppMutation({ mutationFn: () => repositories.compliance.acknowledgePolicy(policy!.id), invalidate: ["compliance"], success: "Acknowledgement recorded" });
  if (!policy) return null;
  const latest = latestVersion(policy);
  const state = user ? policyAckState(policy, acks, user.id) : "not-required";
  const myAck = acks.find((a) => a.userId === user?.id && a.policyVersionId === latest?.id);
  return (
    <Dialog open={!!policy} onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(92dvh,820px)]">
        <DialogHeader title={policy.title} description={`${policy.code} · ${policy.domain} · Owner: ${policy.ownerTeam}`} />
        <div className="grid flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5 px-6 py-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={policy.status} />
              <Badge tone="info">Version {latest?.version}</Badge>
              <Badge>Published {formatDate(latest?.publishedAt)}</Badge>
            </div>
            {latest?.summary ? <p className="border-l-[3px] border-teal bg-mist-soft px-4 py-2 text-sm text-graphite">{latest.summary}</p> : null}
            <RichText text={latest?.body || "No content yet."} />
            {policy.documentId ? (
              <Link href={`/documents?doc=${policy.documentId}`} className="inline-flex items-center gap-2 text-sm font-medium text-teal-strong hover:text-navy">
                <FileText className="size-4" /> Open controlled document
              </Link>
            ) : null}
          </div>
          <aside className="space-y-5 border-t border-line bg-offwhite/50 px-6 py-5 lg:border-t-0 lg:border-l">
            <section aria-label="Your acknowledgement">
              <h3 className="mb-2 text-sm font-medium text-navy">Your acknowledgement</h3>
              {state === "not-required" ? (
                <p className="text-sm text-slate">{policy.status === "active" ? "This policy does not require acknowledgement." : "Only active policies can be acknowledged."}</p>
              ) : state === "acknowledged" ? (
                <p className="flex items-start gap-2 text-sm text-graphite">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal" /> Acknowledged v{latest?.version} on {formatDateTime(myAck?.acknowledgedAt)}
                </p>
              ) : (
                <div className="space-y-3">
                  <label className="flex items-start gap-3 text-sm text-graphite">
                    <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" />I confirm that I have read, understood and will comply with version {latest?.version} of this policy.
                  </label>
                  <Button className="w-full" disabled={!confirmed} pending={acknowledge.isPending} onClick={() => acknowledge.mutate(undefined)}>
                    Acknowledge policy
                  </Button>
                  <p className="text-xs text-slate">An acknowledgement confirms you have read this policy. It is different from your annual declaration of compliance.</p>
                </div>
              )}
            </section>
            {manage && policy.requiresAcknowledgement && policy.status === "active" ? (
              <section aria-label="Acknowledgement rate">
                <h3 className="mb-2 text-sm font-medium text-navy">Employee acknowledgement</h3>
                <div className="flex items-center gap-3">
                  <ProgressBar value={acknowledgementRate(policy, acks, users.data ?? [])} label="Acknowledgement rate" />
                  <span className="text-sm text-navy tabular">{Math.round(acknowledgementRate(policy, acks, users.data ?? []))}%</span>
                </div>
              </section>
            ) : null}
            <section aria-label="Version history">
              <h3 className="mb-2 text-sm font-medium text-navy">Version history</h3>
              <ol className="space-y-2 text-sm">
                {[...policy.versions].reverse().map((v) => (
                  <li key={v.id} className="flex justify-between gap-2">
                    <span className="text-graphite">v{v.version}</span>
                    <span className="text-slate">{formatDate(v.publishedAt)}</span>
                  </li>
                ))}
              </ol>
            </section>
            {manage ? (
              <section aria-label="Manage policy" className="flex flex-col gap-2 border-t border-line pt-4">
                <Button variant="secondary" onClick={onEdit}><Pencil /> Edit details</Button>
                {policy.status !== "archived" ? <Button variant="secondary" onClick={onPublish}><Send /> {policy.status === "draft" ? "Publish policy" : "Publish new version"}</Button> : null}
                {policy.status !== "archived" ? <Button variant="ghost" className="text-danger-fg" onClick={onArchive}><Archive /> Archive policy</Button> : null}
              </section>
            ) : null}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PoliciesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: user } = useCurrentUser();
  const policies = usePolicies();
  const acks = useAcknowledgements();
  const users = useUsers();
  const { can } = usePermissions();
  const manage = can("compliance.manage");
  const [query, setQuery] = useState("");
  const [domain, setDomain] = useState("");
  const [status, setStatus] = useState(manage ? "" : "active");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Policy | null>(null);
  const [publishing, setPublishing] = useState<Policy | null>(null);
  const [archiving, setArchiving] = useState<Policy | null>(null);
  const archive = useAppMutation({ mutationFn: (id: string) => repositories.compliance.archivePolicy(id), invalidate: ["compliance"], success: "Policy archived" });

  const selectedId = params.get("policy");
  const select = (id: string | null) => router.replace(id ? `${pathname}?policy=${id}` : pathname, { scroll: false });
  const selected = policies.data?.find((p) => p.id === selectedId) ?? null;

  const columns: ColumnDef<Policy, unknown>[] = [
    {
      id: "title",
      header: "Policy",
      accessorFn: (p) => p.title,
      cell: ({ row }) => (
        <span>
          <span className="block text-navy">{row.original.title}</span>
          <span className="block text-xs text-slate">{row.original.code}</span>
        </span>
      ),
    },
    { id: "domain", header: "Domain", accessorFn: (p) => p.domain },
    { id: "version", header: "Version", accessorFn: (p) => latestVersion(p)?.version ?? "", cell: ({ getValue }) => <span className="tabular">v{getValue() as string}</span> },
    { id: "owner", header: "Owner", accessorFn: (p) => p.ownerTeam },
    {
      id: "review",
      header: "Next review",
      accessorFn: (p) => p.reviewDate,
      cell: ({ row }) => <span className={daysUntil(row.original.reviewDate) <= 30 ? "text-amber-fg" : undefined}>{formatDate(row.original.reviewDate)}</span>,
    },
    { id: "status", header: "Status", accessorFn: (p) => p.status, cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: "mine",
      header: "My Acknowledgement",
      accessorFn: (p) => (user ? policyAckState(p, acks.data ?? [], user.id) : ""),
      cell: ({ getValue }) => {
        const s = getValue() as string;
        return s === "acknowledged" ? <Badge tone="success">Acknowledged</Badge> : s === "pending" ? <Badge tone="amber">Action required</Badge> : <span className="text-xs text-slate">Not required</span>;
      },
    },
    ...(manage
      ? [
          {
            id: "rate",
            header: "Team",
            accessorFn: (p: Policy) => acknowledgementRate(p, acks.data ?? [], users.data ?? []),
            cell: ({ row }: { row: { original: Policy } }) =>
              row.original.requiresAcknowledgement && row.original.status === "active" ? (
                <span className="flex items-center gap-2">
                  <ProgressBar className="w-16" value={acknowledgementRate(row.original, acks.data ?? [], users.data ?? [])} label="Acknowledgement rate" />
                  <span className="text-xs tabular">{Math.round(acknowledgementRate(row.original, acks.data ?? [], users.data ?? []))}%</span>
                </span>
              ) : (
                <span className="text-xs text-slate">—</span>
              ),
          } as ColumnDef<Policy, unknown>,
        ]
      : []),
  ];

  return (
    <ComplianceShell
      actions={
        manage ? (
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Plus /> New Policy
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <h2 className="text-[22px] font-normal text-navy lg:mr-auto">Policies & Controls</h2>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <SearchField className="col-span-2 sm:w-64" value={query} onChange={setQuery} label="Search policies" placeholder="Search policies..." />
          <Select aria-label="Filter by domain" value={domain} onChange={(e) => setDomain(e.target.value)} className="sm:w-48">
            <option value="">All domains</option>
            {DOMAINS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
          <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-36">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            {manage ? <option value="draft">Draft</option> : null}
            <option value="archived">Archived</option>
          </Select>
        </div>
      </div>
      <div className="border border-line bg-white">
        <QueryBoundary queries={[policies, acks, users]} skeleton={<TableSkeleton />}>
          {() => {
            const rows = policies.data!.filter(
              (p) =>
                (manage || p.status !== "draft") &&
                (!status || p.status === status) &&
                (!domain || p.domain === domain) &&
                (!query || p.title.toLowerCase().includes(query.toLowerCase()) || p.code.toLowerCase().includes(query.toLowerCase())),
            );
            if (rows.length === 0) return <NoResults onReset={() => { setQuery(""); setDomain(""); setStatus(manage ? "" : "active"); }} />;
            return <DataTable caption="Policies and controls" data={rows} columns={columns} getRowId={(p) => p.id} initialSorting={[{ id: "mine", desc: true }]} onRowClick={(p) => select(p.id)} />;
          }}
        </QueryBoundary>
      </div>

      <PolicyModal
        key={selected?.id ?? "none"}
        policy={selected}
        acks={acks.data ?? []}
        onOpenChange={(o) => !o && select(null)}
        onEdit={() => setEditing(selected)}
        onPublish={() => setPublishing(selected)}
        onArchive={() => setArchiving(selected)}
      />
      <PolicyFormDialog open={creating} onOpenChange={setCreating} />
      <PolicyFormDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} policy={editing ?? undefined} />
      <PublishVersionDialog policy={publishing} onOpenChange={(o) => !o && setPublishing(null)} />
      <ConfirmationDialog
        open={!!archiving}
        onOpenChange={(o) => !o && setArchiving(null)}
        destructive
        title="Archive policy?"
        description={`“${archiving?.title}” will no longer be active. Existing acknowledgements remain as evidence.`}
        confirmLabel="Archive"
        onConfirm={() => archive.mutateAsync(archiving!.id)}
      />
    </ComplianceShell>
  );
}

"use client";

import { FileLock2, FileText, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Badge } from "@/components/ui/display";
import { Switch } from "@/components/ui/menus";
import { useAppMutation, useDocuments, useOrganisation, usePermissions, useRoles } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import type { DocumentRecord } from "@/types/domain";
import { SettingsPanel } from "./settings-shell";

const isPdf = (d: DocumentRecord) => {
  const latest = d.versions[d.versions.length - 1];
  return !!latest && (latest.mimeType === "application/pdf" || /\.pdf$/i.test(latest.fileName));
};

/** Who can see which documents. Enforced by the documents service, not only hidden on screen. */
export function DocumentSettings() {
  const org = useOrganisation();
  const roles = useRoles();
  const documents = useDocuments();
  const { can } = usePermissions();
  const canEdit = can("settings.manage") || can("documents.manage");
  const save = useAppMutation({
    mutationFn: (employeesPdfOnly: boolean) => repositories.organisation.updateOrganisation({ documentAccess: { employeesPdfOnly } }),
    invalidate: ["organisation", "documents"],
    success: "Document access updated",
  });
  return (
    <QueryBoundary queries={[org, roles, documents]} skeleton={<TableSkeleton />}>
      {() => {
        const pdfOnly = org.data!.documentAccess?.employeesPdfOnly ?? true;
        const live = (documents.data ?? []).filter((d) => !d.deletedAt);
        const originals = live.filter((d) => !isPdf(d));
        const admins = (roles.data ?? []).filter((r) => r.permissions.includes("documents.manage"));
        return (
          <div className="space-y-5">
            <SettingsPanel title="Document access" description="Control which files employees can open. Document administrators always see and manage everything." icon={FileLock2}>
              <label className="flex items-start gap-3 border border-line p-4">
                <Switch checked={pdfOnly} disabled={!canEdit || save.isPending} onCheckedChange={(v) => save.mutate(v)} aria-label="Employees see PDFs only" />
                <span>
                  <span className="block text-[15px] text-navy">Employees see PDFs only</span>
                  <span className="block text-sm text-slate">
                    Employees can view and download PDFs, but never the original Word, Excel or PowerPoint files. Administrators edit the originals and use <strong className="font-medium text-graphite">Convert to PDF</strong> to publish a copy employees can read.
                  </span>
                </span>
              </label>
              {!pdfOnly ? <p className="mt-3 border border-[#e0a526]/40 bg-amber-bg p-3 text-sm text-amber-fg">Employees can currently open every file type, including editable originals. They still can&apos;t change anything.</p> : null}
              <dl className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-2">
                <div className="bg-white p-4"><dt className="text-xs text-slate">PDFs employees can open</dt><dd className="text-2xl text-navy tabular-nums">{live.length - originals.length}</dd></div>
                <div className="bg-white p-4"><dt className="text-xs text-slate">Originals only administrators see</dt><dd className="text-2xl text-navy tabular-nums">{pdfOnly ? originals.length : 0}</dd></div>
              </dl>
              {pdfOnly && originals.length ? <p className="mt-3 flex items-center gap-2 text-sm text-slate"><FileText className="size-4 text-teal-strong" aria-hidden />To share one of these, open it in <Link href="/documents" className="text-teal-strong underline underline-offset-2">Documents</Link> and choose Convert to PDF.</p> : null}
            </SettingsPanel>
            <SettingsPanel title="Document administrators" description="Roles with the “Manage documents & folders” permission can upload, edit, convert, move and delete documents. Everyone else is read-only." icon={ShieldCheck}>
              <ul className="flex flex-wrap gap-2">{admins.map((r) => <li key={r.id}><Badge tone="teal">{r.name}</Badge></li>)}</ul>
              <p className="mt-3 text-sm text-slate">Change this in <Link href="/settings/people#roles" className="text-teal-strong underline underline-offset-2">People &amp; Access → Roles &amp; Permissions</Link>.</p>
            </SettingsPanel>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

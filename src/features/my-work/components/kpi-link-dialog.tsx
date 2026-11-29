"use client";

import { ExternalLink, Link2, Lock, Paperclip, Target, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { FormField, Input, Textarea } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation, useCurrentUser, useKpiAgreements, useWorkAttachments, useWorkLinks } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { downloadBlob, formatBytes } from "@/lib/utils";
import type { EvidenceAttachment, KpiAgreement, WorkCorrection, WorkRecordType, WorkRevision } from "@/types/domain";

/** Agreements whose objectives can receive new evidence links. */
export function useLinkableObjectives() {
  const { data: me } = useCurrentUser();
  const agreements = useKpiAgreements();
  const list = (agreements.data ?? []).filter((a) => a.employeeId === me?.id && ["draft", "pending-employee", "amendment-requested", "pending-manager", "active", "final-assessment"].includes(a.status));
  return { agreements: list, all: agreements.data ?? [] };
}

export function objectiveTitle(agreements: KpiAgreement[], objectiveId: string) {
  for (const a of agreements) {
    const o = a.objectives.find((x) => x.id === objectiveId);
    if (o) return o.title;
  }
  return "Objective";
}

/** Link a work record to one or more KPI objectives. Links reference the record; nothing is copied. */
export function KpiLinkDialog({ target, onOpenChange }: { target: { recordType: WorkRecordType; recordId: string; title: string } | null; onOpenChange: (o: boolean) => void }) {
  const { agreements } = useLinkableObjectives();
  const links = useWorkLinks();
  const current = (links.data ?? []).filter((l) => l.recordId === target?.recordId);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(current.map((l) => `${l.agreementId}|${l.objectiveId}`)));
  const save = useAppMutation({
    mutationFn: () =>
      repositories.work.setLinks(
        target!.recordType,
        target!.recordId,
        [...selected].map((k) => {
          const [agreementId, objectiveId] = k.split("|") as [string, string];
          return { agreementId, objectiveId };
        }),
      ),
    invalidate: ["work", "kpis"],
    success: "KPI links updated",
    onSuccess: () => onOpenChange(false),
  });
  const lockedKeys = new Set(current.filter((l) => !agreements.some((a) => a.id === l.agreementId)).map((l) => `${l.agreementId}|${l.objectiveId}`));
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="Link to KPI objectives" description={target?.title} />
        <DialogBody className="space-y-5">
          {agreements.length === 0 ? <p className="text-sm text-slate">You have no open KPI agreement to link to.</p> : null}
          {agreements.map((a) => (
            <fieldset key={a.id}>
              <legend className="mb-2 text-sm font-medium text-navy">{a.title}</legend>
              <ul className="divide-y divide-line border border-line">
                {a.objectives.map((o) => {
                  const key = `${a.id}|${o.id}`;
                  return (
                    <li key={o.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm">
                        <Checkbox checked={selected.has(key)} onCheckedChange={(v) => setSelected((s) => { const n = new Set(s); if (v) n.add(key); else n.delete(key); return n; })} aria-label={o.title} />
                        <span className="flex-1 text-graphite">{o.title}</span>
                        <span className="text-xs text-slate">{o.weight}%</span>
                        {o.component === "work-accountability" ? <Badge tone="info">Accountability</Badge> : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ))}
          {lockedKeys.size ? <p className="flex items-center gap-2 text-xs text-slate"><Lock className="size-3.5" /> Links used in completed reviews are kept and not shown here.</p> : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button pending={save.isPending} onClick={() => save.mutate(undefined)}>Save links</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** KPI chips and attachments shown under any work record. */
export function RecordMeta({ recordId, locked }: { recordId: string; locked?: boolean }) {
  const links = useWorkLinks();
  const atts = useWorkAttachments();
  const { all } = useLinkableObjectives();
  const mineLinks = (links.data ?? []).filter((l) => l.recordId === recordId);
  const mineAtts = (atts.data ?? []).filter((x) => x.recordId === recordId);
  if (!mineLinks.length && !mineAtts.length && !locked) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {locked ? <Badge tone="info"><Lock className="size-3" /> Used in completed review</Badge> : null}
      {mineLinks.map((l) => (
        <Badge key={l.id} tone="teal"><Target className="size-3" /> {objectiveTitle(all, l.objectiveId)}</Badge>
      ))}
      {mineAtts.map((x) => <AttachmentChip key={x.id} attachment={x} />)}
    </div>
  );
}

export function AttachmentChip({ attachment, onRemove }: { attachment: EvidenceAttachment; onRemove?: () => void }) {
  return (
    <span className="inline-flex h-6 items-center gap-1 border border-line px-2 text-xs text-graphite">
      {attachment.kind === "link" ? (
        <a href={attachment.url ?? "#"} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 hover:text-teal-strong"><ExternalLink className="size-3" /> {attachment.name}</a>
      ) : (
        <button
          type="button"
          className="inline-flex items-center gap-1 hover:text-teal-strong disabled:text-slate"
          disabled={!attachment.blobId}
          title={attachment.blobId ? "Download" : "Seeded demo evidence has no file content"}
          onClick={async () => {
            const blob = attachment.blobId ? await repositories.work.getAttachmentFile(attachment.blobId) : undefined;
            if (blob) downloadBlob(attachment.name, blob);
          }}
        >
          <Paperclip className="size-3" /> {attachment.name}{attachment.sizeBytes ? ` (${formatBytes(attachment.sizeBytes)})` : ""}
        </button>
      )}
      {onRemove ? <button type="button" aria-label={`Remove ${attachment.name}`} onClick={onRemove} className="text-slate hover:text-danger-fg"><Trash2 className="size-3" /></button> : null}
    </span>
  );
}

/** Attach a file or a link as evidence. */
export function EvidenceDialog({ target, onOpenChange }: { target: { recordType: WorkRecordType; recordId: string; title: string } | null; onOpenChange: (o: boolean) => void }) {
  const atts = useWorkAttachments();
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const existing = (atts.data ?? []).filter((x) => x.recordId === target?.recordId);
  const add = useAppMutation({
    mutationFn: () => repositories.work.addAttachment(target!.recordType, target!.recordId, file ? { file } : { url, name }),
    invalidate: ["work"],
    success: "Evidence attached",
    onSuccess: () => {
      setUrl("");
      setName("");
      setFile(null);
    },
  });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.work.removeAttachment(id), invalidate: ["work"], success: "Evidence removed" });
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Supporting evidence" description={target?.title} />
        <DialogBody className="space-y-4">
          {existing.length ? <div className="flex flex-wrap gap-2">{existing.map((x) => <AttachmentChip key={x.id} attachment={x} onRemove={() => remove.mutate(x.id)} />)}</div> : <p className="text-sm text-slate">No evidence attached yet.</p>}
          <FormField label="Upload a file" htmlFor="ev-file" hint="Stored in this browser for the demo.">
            <Input id="ev-file" type="file" className="pt-2" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </FormField>
          <p className="text-center text-xs text-slate">or</p>
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <FormField label="Link (e.g. HiVE, SharePoint)" htmlFor="ev-url"><Input id="ev-url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} disabled={!!file} /></FormField>
            <FormField label="Label" htmlFor="ev-name"><Input id="ev-name" value={name} onChange={(e) => setName(e.target.value)} disabled={!!file} /></FormField>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Done</Button>
          <Button disabled={!file && !url.trim()} pending={add.isPending} onClick={() => add.mutate(undefined)}><Link2 /> Attach</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Append-only correction or explanation. Never overwrites the original record. */
export function CorrectionDialog({ target, onOpenChange }: { target: { recordType: WorkRecordType; recordId: string; title: string } | null; onOpenChange: (o: boolean) => void }) {
  const [text, setText] = useState("");
  const add = useAppMutation({ mutationFn: () => repositories.work.addCorrection(target!.recordType, target!.recordId, text), invalidate: ["work"], success: "Correction added to the record", onSuccess: () => { setText(""); onOpenChange(false); } });
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader title="Add correction or explanation" description="Appended to the record with a timestamp. The original stays unchanged." />
        <DialogBody>
          <FormField label="Correction / explanation" htmlFor="cor-text"><Textarea id="cor-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} /></FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={text.trim().length < 5} pending={add.isPending} onClick={() => add.mutate(undefined)}>Add</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RevisionsDialog({ record, onOpenChange }: { record: { title: string; createdAt: string; revisions: WorkRevision[]; corrections: WorkCorrection[] } | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!record} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="Record history" description={record ? `${record.title} · created ${formatDateTime(record.createdAt)}` : undefined} />
        <DialogBody className="space-y-5">
          <section>
            <h3 className="mb-2 text-sm font-medium text-navy">Revisions</h3>
            {record?.revisions.length ? (
              <ol className="space-y-3">
                {[...record.revisions].reverse().map((r) => (
                  <li key={r.id} className="border-l-[3px] border-line pl-3 text-sm">
                    <p className="text-graphite">Changed: {r.summary}</p>
                    <p className="text-xs text-slate">{formatDateTime(r.at)}</p>
                    <details className="mt-1 text-xs"><summary className="cursor-pointer text-teal-strong">Previous version</summary><pre className="mt-1 overflow-x-auto bg-offwhite p-2 whitespace-pre-wrap">{JSON.stringify(r.snapshot, null, 2)}</pre></details>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-slate">Never edited since it was created.</p>}
          </section>
          <section>
            <h3 className="mb-2 text-sm font-medium text-navy">Corrections & explanations</h3>
            {record?.corrections.length ? (
              <ol className="space-y-2">
                {record.corrections.map((c) => <li key={c.id} className="border-l-[3px] border-teal pl-3 text-sm"><p className="text-graphite">{c.text}</p><p className="text-xs text-slate">{formatDateTime(c.at)}</p></li>)}
              </ol>
            ) : <p className="text-sm text-slate">None.</p>}
          </section>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

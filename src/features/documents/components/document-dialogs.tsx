"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, UploadCloud, X, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { MAX_STORED_FILE_BYTES } from "@/data/demo-config";
import { repositories } from "@/lib/repositories";
import { cn, formatBytes } from "@/lib/utils";
import type { DocumentCategory, DocumentRecord, Folder, ID } from "@/types/domain";
import { CATEGORIES, folderOptions, OWNER_TEAMS } from "../services/document-utils";

function FolderSelect({ folders, value, onChange, exclude, id }: { folders: Folder[]; value: string; onChange: (v: string) => void; exclude?: ID; id: string }) {
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Documents (top level)</option>
      {folderOptions(folders, exclude).map((f) => (
        <option key={f.id} value={f.id}>
          {"   ".repeat(f.depth)}
          {f.label}
        </option>
      ))}
    </Select>
  );
}

/* Upload ----------------------------------------------------------------- */

type UploadState = { file: File; status: "queued" | "uploading" | "done" | "error"; error?: string };

export function UploadDialog({ open, onOpenChange, folders, defaultFolderId }: { open: boolean; onOpenChange: (o: boolean) => void; folders: Folder[]; defaultFolderId: ID | null }) {
  const client = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<UploadState[]>([]);
  const [folderId, setFolderId] = useState<string>(defaultFolderId ?? "");
  const [category, setCategory] = useState<DocumentCategory>("Reference");
  const [ownerTeam, setOwnerTeam] = useState<string>("Operations");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setItems([]);
      setFolderId(defaultFolderId ?? "");
    }
  }, [open, defaultFolderId]);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setItems((prev) => [...prev, ...Array.from(list).filter((f) => !prev.some((p) => p.file.name === f.name)).map((file) => ({ file, status: "queued" as const }))]);
  };

  const upload = async () => {
    setBusy(true);
    let ok = 0;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]!;
      if (item.status === "done") continue;
      setItems((prev) => prev.map((p, j) => (j === i ? { ...p, status: "uploading", error: undefined } : p)));
      try {
        await repositories.documents.upload({ file: item.file, folderId: folderId || null, category, ownerTeam });
        ok += 1;
        setItems((prev) => prev.map((p, j) => (j === i ? { ...p, status: "done" } : p)));
      } catch (e) {
        setItems((prev) => prev.map((p, j) => (j === i ? { ...p, status: "error", error: e instanceof Error ? e.message : "Upload failed" } : p)));
      }
    }
    await client.invalidateQueries({ queryKey: ["documents"] });
    await client.invalidateQueries({ queryKey: ["system"] });
    setBusy(false);
    if (ok > 0) toast.success(`${ok} document${ok === 1 ? "" : "s"} uploaded`);
    setItems((prev) => {
      const failed = prev.filter((p) => p.status === "error");
      if (failed.length === 0) onOpenChange(false);
      return prev;
    });
  };

  const pending = items.filter((i) => i.status !== "done").length;

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent size="lg">
        <DialogHeader title="Upload documents" description="Files are stored in this browser for the demo. Production storage will use the backend document service." />
        <DialogBody className="space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={cn("flex flex-col items-center justify-center gap-2 border border-dashed border-steel px-6 py-9 text-center transition-colors", dragging && "border-teal bg-mist-soft")}
          >
            <UploadCloud className="size-8 text-teal" strokeWidth={1.4} aria-hidden />
            <p className="text-sm text-navy">Drag and drop files here</p>
            <p className="text-xs text-slate">PDF and images preview in the browser. Files over {formatBytes(MAX_STORED_FILE_BYTES)} are recorded as metadata only.</p>
            <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => inputRef.current?.click()}>
              Choose files
            </Button>
            <input ref={inputRef} type="file" multiple className="sr-only" aria-label="Choose files to upload" onChange={(e) => addFiles(e.target.files)} data-testid="upload-input" />
          </div>

          {items.length > 0 ? (
            <ul className="divide-y divide-line border border-line">
              {items.map((item, i) => (
                <li key={item.file.name} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                  {item.status === "uploading" ? (
                    <Loader2 className="size-4 animate-spin text-teal" />
                  ) : item.status === "done" ? (
                    <CheckCircle2 className="size-4 text-teal" />
                  ) : item.status === "error" ? (
                    <XCircle className="size-4 text-danger-fg" />
                  ) : (
                    <span className="size-4" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-navy">{item.file.name}</span>
                    {item.error ? <span className="block text-xs text-danger-fg">{item.error}</span> : null}
                  </span>
                  <span className="text-xs text-slate tabular">{formatBytes(item.file.size)}</span>
                  {item.status === "queued" || item.status === "error" ? (
                    <button type="button" aria-label={`Remove ${item.file.name}`} className="p-1 text-slate hover:text-navy" onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}>
                      <X className="size-4" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Folder" htmlFor="upload-folder">
              <FolderSelect id="upload-folder" folders={folders} value={folderId} onChange={setFolderId} />
            </FormField>
            <FormField label="Document type" htmlFor="upload-category">
              <Select id="upload-category" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Owner" htmlFor="upload-owner">
              <Select id="upload-owner" value={ownerTeam} onChange={(e) => setOwnerTeam(e.target.value)}>
                {OWNER_TEAMS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </FormField>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={upload} disabled={pending === 0} pending={busy} pendingLabel="Uploading">
            Upload {pending > 0 ? `${pending} file${pending === 1 ? "" : "s"}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* Folder create / rename -------------------------------------------------- */

const folderSchema = z.object({
  name: z.string().trim().min(2, "Folder names need at least 2 characters").max(60, "Keep folder names under 60 characters"),
  description: z.string().max(200).optional(),
});

export function FolderDialog({
  open,
  onOpenChange,
  parentId,
  folder,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  parentId: ID | null;
  folder?: Folder;
}) {
  const form = useForm<z.infer<typeof folderSchema>>({ resolver: zodResolver(folderSchema), values: { name: folder?.name ?? "", description: folder?.description ?? "" } });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof folderSchema>) =>
      folder ? repositories.documents.updateFolder(folder.id, v) : repositories.documents.createFolder({ ...v, parentId, ownerTeam: "Operations" }),
    invalidate: ["documents"],
    success: folder ? "Folder renamed" : "Folder created",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={folder ? "Rename folder" : "New folder"} />
          <DialogBody className="space-y-4">
            <FormField label="Folder name" htmlFor="folder-name" error={form.formState.errors.name?.message}>
              <Input id="folder-name" autoFocus {...form.register("name")} />
            </FormField>
            <FormField label="Description (optional)" htmlFor="folder-description">
              <Textarea id="folder-description" rows={3} {...form.register("description")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              {folder ? "Save" : "Create folder"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Document details -------------------------------------------------------- */

const detailsSchema = z.object({
  name: z.string().trim().min(3, "Enter a file name").max(120),
  category: z.enum(["Policy", "SOP", "Template", "Training", "Form", "Register", "Reference"]),
  ownerTeam: z.string().min(1),
  description: z.string().max(400).optional(),
  tags: z.string().optional(),
});

export function DocumentDetailsDialog({ doc, onOpenChange }: { doc: DocumentRecord | null; onOpenChange: (o: boolean) => void }) {
  const form = useForm<z.infer<typeof detailsSchema>>({
    resolver: zodResolver(detailsSchema),
    values: doc ? { name: doc.name, category: doc.category, ownerTeam: doc.ownerTeam, description: doc.description ?? "", tags: doc.tags.join(", ") } : undefined,
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof detailsSchema>) =>
      repositories.documents.updateDocument(doc!.id, {
        ...v,
        tags: (v.tags ?? "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    invalidate: ["documents"],
    success: "Document details saved",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={!!doc} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title="Edit document details" description="Rename the document and update its metadata." />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField className="sm:col-span-2" label="Name" htmlFor="doc-name" error={e.name?.message}>
              <Input id="doc-name" {...form.register("name")} />
            </FormField>
            <FormField label="Document type" htmlFor="doc-category">
              <Select id="doc-category" {...form.register("category")}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Owner" htmlFor="doc-owner">
              <Select id="doc-owner" {...form.register("ownerTeam")}>
                {OWNER_TEAMS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </FormField>
            <FormField className="sm:col-span-2" label="Description" htmlFor="doc-description">
              <Textarea id="doc-description" rows={3} {...form.register("description")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Tags" htmlFor="doc-tags" hint="Separate tags with commas">
              <Input id="doc-tags" {...form.register("tags")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Move -------------------------------------------------------------------- */

export function MoveDialog({
  target,
  onOpenChange,
  folders,
}: {
  target: { kind: "documents"; ids: ID[]; currentFolderId: ID | null } | { kind: "folder"; folder: Folder } | null;
  onOpenChange: (o: boolean) => void;
  folders: Folder[];
}) {
  const [dest, setDest] = useState(() => (target ? (target.kind === "folder" ? (target.folder.parentId ?? "") : (target.currentFolderId ?? "")) : ""));
  const mutation = useAppMutation({
    mutationFn: async () => {
      if (!target) return;
      if (target.kind === "folder") await repositories.documents.updateFolder(target.folder.id, { parentId: dest || null });
      else for (const id of target.ids) await repositories.documents.updateDocument(id, { folderId: dest || null });
    },
    invalidate: ["documents"],
    success: "Moved successfully",
    onSuccess: () => onOpenChange(false),
  });
  const title = target?.kind === "folder" ? `Move “${target.folder.name}”` : `Move ${target?.ids.length ?? 0} document${target?.ids.length === 1 ? "" : "s"}`;
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader title={title} />
        <DialogBody>
          <FormField label="Destination folder" htmlFor="move-dest">
            <FolderSelect id="move-dest" folders={folders} value={dest} onChange={setDest} exclude={target?.kind === "folder" ? target.folder.id : undefined} />
          </FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => mutation.mutate(undefined)} pending={mutation.isPending}>
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* Replace version ---------------------------------------------------------- */

export function VersionDialog({ doc, onOpenChange }: { doc: DocumentRecord | null; onOpenChange: (o: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const mutation = useAppMutation({
    mutationFn: () => repositories.documents.replaceVersion(doc!.id, file!, note),
    invalidate: ["documents"],
    success: (d) => `Version ${d.versions.length} uploaded`,
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open={!!doc} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return setError("Choose the new version's file");
            mutation.mutate(undefined);
          }}
          noValidate
        >
          <DialogHeader title="Upload new version" description={doc ? `Previous versions of ${doc.name} are kept in the version history.` : undefined} />
          <DialogBody className="space-y-4">
            <FormField label="File" htmlFor="version-file" error={error}>
              <Input
                id="version-file"
                type="file"
                className="pt-2"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setError(undefined);
                }}
              />
            </FormField>
            <FormField label="Change note" htmlFor="version-note">
              <Input id="version-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What changed?" />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              Upload version
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

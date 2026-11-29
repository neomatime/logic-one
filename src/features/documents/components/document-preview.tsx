"use client";

import { Download, FileDown, FilePen, FileWarning, Star } from "lucide-react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { ExpandButton, useExpandable } from "@/components/common/expandable";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Badge, Skeleton } from "@/components/ui/display";
import { formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn, downloadBlob, formatBytes } from "@/lib/utils";
import type { DocumentRecord, Folder, User } from "@/types/domain";
import { breadcrumb, latest, previewKind } from "../services/document-utils";
import { OFFICE_APP, officeKind } from "../services/office-content";
import { FileTypeIcon } from "./file-type-icon";

/** Loads a stored file through the repository; cached per blob id. */
function useBlob(blobId?: string) {
  const query = useQuery({
    queryKey: ["documents", "blob", blobId],
    queryFn: async () => (await repositories.documents.getFile(blobId!)) ?? null,
    enabled: !!blobId,
    staleTime: Infinity,
  });
  return { blob: query.data ?? undefined, loading: !!blobId && query.isPending };
}

function useObjectUrl(blob?: Blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
}

function TextPreview({ blob, expanded }: { blob: Blob; expanded?: boolean }) {
  const { data: text = "" } = useQuery({ queryKey: ["documents", "blob-text", blob.size, blob.type, (blob as File).name], queryFn: async () => (await blob.text()).slice(0, 20_000) });
  return <pre className={cn("overflow-auto bg-offwhite p-4 font-mono whitespace-pre-wrap text-graphite", expanded ? "h-full text-sm" : "max-h-[420px] text-xs")}>{text}</pre>;
}

export function DocumentPreview({
  doc,
  folders,
  users,
  onOpenChange,
  onToggleFavourite,
  canEdit = false,
  converting = false,
  onConvert,
}: {
  doc: DocumentRecord | null;
  folders: Folder[];
  users: User[];
  onOpenChange: (open: boolean) => void;
  onToggleFavourite: (doc: DocumentRecord) => void;
  canEdit?: boolean;
  converting?: boolean;
  onConvert?: (doc: DocumentRecord) => void;
}) {
  const version = doc ? latest(doc) : undefined;
  const { blob, loading } = useBlob(version?.blobId);
  const url = useObjectUrl(blob);
  const kind = version ? previewKind(version.mimeType, version.fileName) : "unsupported";
  const path = doc ? breadcrumb(folders, doc.folderId).map((f) => f.name) : [];
  const office = version ? officeKind(version.fileName) : null;
  const { attach: attachViewer, expanded: viewerExpanded, filling: viewerFilling, toggle: toggleViewer, expandedClassName: viewerExpandedClass } = useExpandable();
  const viewable = !!blob && !!url && (kind === "pdf" || kind === "image" || kind === "text");
  const userName = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : "Unknown";
  };

  return (
    <Dialog open={!!doc} onOpenChange={onOpenChange}>
      {doc && version ? (
        <DialogContent
          size="xl"
          className={cn("h-[min(92dvh,860px)]", viewerFilling && "h-dvh max-h-dvh w-screen max-w-none border-0")}
          onEscapeKeyDown={(e) => {
            if (viewerFilling) {
              e.preventDefault();
              void toggleViewer();
            }
          }}
        >
          <DialogHeader title={doc.name} description={["Documents", ...path].join(" / ")} />
          <div className="grid flex-1 gap-6 overflow-y-auto px-6 py-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex flex-wrap items-center gap-2 lg:col-span-2">
              <Badge tone="teal">{doc.category}</Badge>
              <Badge>v{version.version}</Badge>
              {doc.sharedWithMe ? <Badge tone="info">Shared with me</Badge> : null}
              <div className="ml-auto flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => onToggleFavourite(doc)} aria-pressed={doc.favourite}>
                  <Star className={doc.favourite ? "fill-teal text-teal" : ""} /> {doc.favourite ? "Favourited" : "Favourite"}
                </Button>
                {office && canEdit ? (
                  <>
                    {onConvert ? <Button variant="secondary" size="sm" pending={converting} onClick={() => onConvert(doc)}><FileDown /> Convert to PDF</Button> : null}
                    <Button asChild variant="secondary" size="sm"><Link href={`/documents/edit/${doc.id}`}><FilePen /> Edit in {OFFICE_APP[office]}</Link></Button>
                  </>
                ) : null}
                <Button size="sm" disabled={!blob} onClick={() => blob && downloadBlob(version.fileName, blob)}>
                  <Download /> Download
                </Button>
              </div>
            </div>

            <section aria-label="Preview" className="lg:row-span-2">
              {viewable ? (
                <div ref={attachViewer} className={cn("flex flex-col", viewerExpandedClass)}>
                  <div className={cn("flex items-center gap-3", viewerExpanded ? "border-b border-line px-4 py-2.5" : "mb-2 justify-end")}>
                    {viewerExpanded ? <p className="min-w-0 flex-1 truncate text-[15px] text-navy">{doc.name}</p> : null}
                    <ExpandButton expanded={viewerExpanded} onToggle={toggleViewer} label="document view" />
                  </div>
                  {kind === "pdf" ? (
                    <iframe title={`Preview of ${doc.name}`} src={url!} className={cn("w-full border-line", viewerExpanded ? "min-h-0 flex-1 border-0" : "h-[600px] border")} />
                  ) : kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url!} alt={`Preview of ${doc.name}`} className={cn("w-full object-contain", viewerExpanded ? "min-h-0 flex-1 bg-offwhite" : "max-h-[480px] border border-line")} />
                  ) : (
                    <div className={cn(viewerExpanded && "min-h-0 flex-1 p-4")}><TextPreview blob={blob!} expanded={viewerExpanded} /></div>
                  )}
                </div>
              ) : loading ? (
                <Skeleton className="h-[420px] w-full" />
              ) : (
                <div className="flex gap-4 border border-line bg-offwhite p-5">
                  <FileWarning className="size-6 shrink-0 text-slate" aria-hidden />
                  <div className="space-y-1.5 text-sm">
                    <p className="font-medium text-navy">Preview not available</p>
                    <p className="leading-relaxed text-slate">
                      {!version.blobId
                        ? "This is a seeded demo record without file content. Upload a new version to attach a real file."
                        : kind === "unsupported"
                          ? "Office documents need a configured preview service, which arrives with the backend phase. Download the file to open it in its desktop application."
                          : "The file could not be read from browser storage."}
                    </p>
                  </div>
                </div>
              )}
            </section>

            <section aria-label="Details">
              <h3 className="mb-2 text-sm font-medium text-navy">Details</h3>
              <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
                <dt className="text-slate">Owner</dt>
                <dd className="text-graphite">{doc.ownerTeam}</dd>
                <dt className="text-slate">Size</dt>
                <dd className="text-graphite">{formatBytes(version.sizeBytes)}</dd>
                <dt className="text-slate">Modified</dt>
                <dd className="text-graphite">{formatDateTime(doc.updatedAt)}</dd>
                <dt className="text-slate">File type</dt>
                <dd className="truncate text-graphite">{version.mimeType}</dd>
                {doc.description ? (
                  <>
                    <dt className="text-slate">Description</dt>
                    <dd className="text-graphite">{doc.description}</dd>
                  </>
                ) : null}
                {doc.tags.length ? (
                  <>
                    <dt className="text-slate">Tags</dt>
                    <dd className="flex flex-wrap gap-1">
                      {doc.tags.map((t) => (
                        <Badge key={t}>{t}</Badge>
                      ))}
                    </dd>
                  </>
                ) : null}
              </dl>
            </section>

            <section aria-label="Version history">
              <h3 className="mb-2 text-sm font-medium text-navy">Version history</h3>
              <ol className="divide-y divide-line border border-line">
                {[...doc.versions].reverse().map((v) => (
                  <li key={v.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <FileTypeIcon name={v.fileName} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-navy">
                        Version {v.version}
                        {v.version === version.version ? <span className="ml-2 text-xs text-teal-strong">Current</span> : null}
                      </span>
                      <span className="block truncate text-xs text-slate">
                        {formatDateTime(v.uploadedAt)} · {userName(v.uploadedBy)}
                        {v.note ? ` · ${v.note}` : ""}
                      </span>
                    </span>
                    <span className="text-xs text-slate tabular">{formatBytes(v.sizeBytes)}</span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

"use client";

import type { ColumnDef, RowSelectionState } from "@tanstack/react-table";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Clock, FileDown, FilePen, Folder as FolderIcon, FolderInput, LayoutGrid, List, MoreHorizontal, Pencil, Plus, RotateCcw, Star, Trash2, Upload, UploadCloud, Eye, Lock, FileLock2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { DataTable } from "@/components/common/data-table";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, NoResults, QueryBoundary, TableSkeleton } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { keys, useAppMutation, useDocuments, useFolders, useOrganisation, usePermissions, useUsers } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn, formatBytes } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import type { DocumentRecord, Folder, ID } from "@/types/domain";
import { breadcrumb, CATEGORIES, folderItemCount, isFolderHidden, latest, matchesDate, OWNER_TEAMS, visibleDocuments, type DateFilter } from "../services/document-utils";
import { DocumentDetailsDialog, FolderDialog, MoveDialog, UploadDialog, VersionDialog } from "./document-dialogs";
import { OFFICE_APP, officeKind } from "../services/office-content";
import { DocumentPreview } from "./document-preview";
import { FileTypeIcon } from "./file-type-icon";

type View = "all" | "recent" | "favourites" | "shared" | "recycle";

type Confirm =
  | { kind: "recycle-docs"; ids: ID[] }
  | { kind: "recycle-folder"; folder: Folder }
  | { kind: "purge-doc"; doc: DocumentRecord }
  | { kind: "purge-folder"; folder: Folder }
  | null;

/** A document is a PDF when its current version is one. */
function isPdfDoc(d: DocumentRecord) {
  const latest = d.versions[d.versions.length - 1];
  return !!latest && (latest.mimeType === "application/pdf" || /\.pdf$/i.test(latest.fileName));
}

export function DocumentsExplorer({ folderId = null }: { folderId?: ID | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const client = useQueryClient();
  const folders = useFolders();
  const documents = useDocuments();
  const users = useUsers();
  const { can } = usePermissions();
  const canManage = can("documents.manage");
  const pdfOnly = useOrganisation().data?.documentAccess?.employeesPdfOnly ?? true;
  const canPurge = can("documents.purge");

  const view = (params.get("view") as View) ?? "all";
  const previewId = params.get("doc");
  const layout = useUiStore((s) => s.documentView);
  const setLayout = useUiStore((s) => s.setDocumentView);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [owner, setOwner] = useState("");
  const [modified, setModified] = useState<DateFilter>("any");
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [uploadOpen, setUploadOpen] = useState(false);
  const [folderDialog, setFolderDialog] = useState<{ folder?: Folder } | null>(null);
  const [editing, setEditing] = useState<DocumentRecord | null>(null);
  const [versioning, setVersioning] = useState<DocumentRecord | null>(null);
  const [moving, setMoving] = useState<Parameters<typeof MoveDialog>[0]["target"]>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const allFolders = useMemo(() => folders.data ?? [], [folders.data]);
  const allDocs = useMemo(() => documents.data ?? [], [documents.data]);
  const current = folderId ? allFolders.find((f) => f.id === folderId) : undefined;
  const trail = breadcrumb(allFolders, folderId);
  const folderMissing = folders.isSuccess && folderId && (!current || isFolderHidden(allFolders, folderId));

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const resetFilters = () => {
    setQuery("");
    setCategory("");
    setOwner("");
    setModified("any");
  };

  /* Mutations --------------------------------------------------------------- */

  const favourite = async (doc: DocumentRecord) => {
    // Optimistic toggle with rollback.
    const previous = client.getQueryData<DocumentRecord[]>(keys.documents);
    client.setQueryData<DocumentRecord[]>(keys.documents, (old) => old?.map((d) => (d.id === doc.id ? { ...d, favourite: !doc.favourite } : d)));
    try {
      await repositories.documents.setFavourite(doc.id, !doc.favourite);
    } catch (e) {
      client.setQueryData(keys.documents, previous);
      const { toast } = await import("sonner");
      toast.error(e instanceof Error ? e.message : "Could not update favourite");
    }
  };

  const recycleDocs = useAppMutation({
    mutationFn: async (ids: ID[]) => {
      for (const id of ids) await repositories.documents.moveToRecycleBin(id);
      return ids;
    },
    invalidate: ["documents"],
    onSuccess: async (ids) => {
      setSelection({});
      const { toast } = await import("sonner");
      toast.success(`${ids.length} item${ids.length === 1 ? "" : "s"} moved to the Recycle Bin`, {
        action: {
          label: "Undo",
          onClick: async () => {
            for (const id of ids) await repositories.documents.restore(id);
            await client.invalidateQueries({ queryKey: ["documents"] });
          },
        },
      });
    },
  });
  const recycleFolder = useAppMutation({ mutationFn: (id: ID) => repositories.documents.moveFolderToRecycleBin(id), invalidate: ["documents"], success: "Folder moved to the Recycle Bin" });
  const restoreDoc = useAppMutation({ mutationFn: (id: ID) => repositories.documents.restore(id), invalidate: ["documents"], success: "Document restored" });
  const restoreFolder = useAppMutation({ mutationFn: (id: ID) => repositories.documents.restoreFolder(id), invalidate: ["documents"], success: "Folder restored" });
  const purgeDoc = useAppMutation({ mutationFn: (id: ID) => repositories.documents.purge(id), invalidate: ["documents"], success: "Document permanently deleted" });
  const purgeFolder = useAppMutation({ mutationFn: (id: ID) => repositories.documents.purgeFolder(id), invalidate: ["documents"], success: "Folder permanently deleted" });

  const convertToPdf = useAppMutation({
    mutationFn: (id: ID) => repositories.office.convertToPdf(id),
    invalidate: ["documents"],
    success: (pdf) => `${pdf.name} created`,
    onSuccess: (pdf) => setParam("doc", pdf.id),
  });
  const officeOf = (doc: DocumentRecord) => {
    const v = latest(doc);
    return v ? officeKind(v.fileName) : null;
  };

  const openPreview = (doc: DocumentRecord) => {
    setParam("doc", doc.id);
    void repositories.documents.markOpened(doc.id).then(() => client.invalidateQueries({ queryKey: keys.documents }));
  };

  /* Derived lists ------------------------------------------------------------ */

  const subfolders = allFolders.filter((f) => !f.deletedAt && f.parentId === folderId).sort((a, b) => a.name.localeCompare(b.name));

  const baseDocs = useMemo(() => {
    const live = visibleDocuments(allDocs, allFolders);
    switch (view) {
      case "recent":
        return live.filter((d) => d.lastOpenedAt).sort((a, b) => (b.lastOpenedAt ?? "").localeCompare(a.lastOpenedAt ?? ""));
      case "favourites":
        return live.filter((d) => d.favourite);
      case "shared":
        return live.filter((d) => d.sharedWithMe);
      case "recycle":
        return allDocs.filter((d) => d.deletedAt);
      default:
        return folderId ? live.filter((d) => d.folderId === folderId) : live;
    }
  }, [allDocs, allFolders, view, folderId]);

  const filtered = baseDocs.filter(
    (d) =>
      (!query || d.name.toLowerCase().includes(query.toLowerCase()) || d.tags.some((t) => t.toLowerCase().includes(query.toLowerCase()))) &&
      (!category || d.category === category) &&
      (!owner || d.ownerTeam === owner) &&
      matchesDate(d.updatedAt, modified),
  );
  const filtersActive = !!(query || category || owner || modified !== "any");
  const selectedIds = Object.keys(selection).filter((id) => selection[id] && filtered.some((d) => d.id === id));
  const previewDoc = previewId ? allDocs.find((d) => d.id === previewId) ?? null : null;
  const deletedFolders = allFolders.filter((f) => f.deletedAt);

  /* Columns ------------------------------------------------------------------- */

  const rowMenu = (doc: DocumentRecord) => (
    <DropdownMenu>
      <DropdownMenuTrigger className="p-1.5 text-navy hover:bg-line-soft" aria-label={`Actions for ${doc.name}`} onClick={(e) => e.stopPropagation()}>
        <MoreHorizontal className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent onClick={(e) => e.stopPropagation()}>
        {view === "recycle" ? (
          <>
            <DropdownMenuItem onSelect={() => restoreDoc.mutate(doc.id)}>
              <RotateCcw /> Restore
            </DropdownMenuItem>
            {canPurge ? (
              <DropdownMenuItem destructive onSelect={() => setConfirm({ kind: "purge-doc", doc })}>
                <Trash2 /> Delete permanently
              </DropdownMenuItem>
            ) : null}
          </>
        ) : (
          <>
            <DropdownMenuItem onSelect={() => openPreview(doc)}>
              <Eye /> Preview
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => favourite(doc)}>
              <Star /> {doc.favourite ? "Remove from favourites" : "Add to favourites"}
            </DropdownMenuItem>
            {canManage ? (
              <>
                <DropdownMenuSeparator />
                {officeOf(doc) ? (
                  <>
                    <DropdownMenuItem onSelect={() => router.push(`/documents/edit/${doc.id}`)}>
                      <FilePen /> Edit in {OFFICE_APP[officeOf(doc)!]}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => convertToPdf.mutate(doc.id)}>
                      <FileDown /> Convert to PDF
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                ) : null}
                <DropdownMenuItem onSelect={() => setEditing(doc)}>
                  <Pencil /> Rename & edit details
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setMoving({ kind: "documents", ids: [doc.id], currentFolderId: doc.folderId })}>
                  <FolderInput /> Move
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setVersioning(doc)}>
                  <UploadCloud /> Upload new version
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={() => setConfirm({ kind: "recycle-docs", ids: [doc.id] })}>
                  <Trash2 /> Move to Recycle Bin
                </DropdownMenuItem>
              </>
            ) : null}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const columns: ColumnDef<DocumentRecord, unknown>[] = [
    {
      id: "name",
      header: "Name",
      accessorFn: (d) => d.name.toLowerCase(),
      cell: ({ row }) => (
        <span className="flex items-center gap-3">
          <FileTypeIcon name={row.original.name} />
          <span className="truncate text-[14px] text-navy">{row.original.name}</span>
          {canManage && pdfOnly && !isPdfDoc(row.original) ? <Badge title="Employees can't see this original. Convert it to PDF to share it." className="shrink-0"><Lock className="size-3" aria-hidden /> Admins only</Badge> : null}
          {row.original.favourite ? <Star className="size-3.5 shrink-0 fill-teal text-teal" aria-label="Favourite" /> : null}
        </span>
      ),
    },
    { id: "category", header: "Document Type", accessorFn: (d) => d.category, cell: ({ row }) => <Badge tone="teal">{row.original.category}</Badge> },
    { id: "owner", header: "Owner", accessorFn: (d) => d.ownerTeam },
    {
      id: "modified",
      header: view === "recycle" ? "Deleted" : view === "recent" ? "Last Opened" : "Date Modified",
      accessorFn: (d) => (view === "recycle" ? d.deletedAt : view === "recent" ? d.lastOpenedAt : d.updatedAt) ?? "",
      cell: ({ getValue }) => <span className="tabular">{formatDateTime(getValue() as string)}</span>,
    },
    { id: "size", header: "Size", accessorFn: (d) => latest(d)?.sizeBytes ?? 0, cell: ({ getValue }) => <span className="tabular">{formatBytes(getValue() as number)}</span> },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, size: 56, cell: ({ row }) => rowMenu(row.original) },
  ];

  /* Render ---------------------------------------------------------------------- */

  if (folderMissing) {
    return (
      <div className="border border-line bg-white">
        <EmptyState title="Folder not found" description="This folder was deleted or moved to the Recycle Bin." action={<Button onClick={() => router.push("/documents")}>Back to Documents</Button>} />
      </div>
    );
  }

  const tabs = [
    { label: folderId ? "All Items" : "All Documents", value: "all" },
    { label: "Recent", value: "recent" },
    { label: "Favourites", value: "favourites" },
    { label: "Shared with Me", value: "shared" },
    ...(folderId || !canManage ? [] : [{ label: "Recycle Bin", value: "recycle" }]),
  ];

  const lastUpdated = current ? allDocs.filter((d) => !d.deletedAt && d.folderId === current.id).map((d) => d.updatedAt).sort().pop() : undefined;

  return (
    <div className="space-y-5">
      {current ? (
        <PageHero
          title={
            <span className="flex items-center gap-6">
              <FolderIcon className="hidden size-16 shrink-0 text-teal-strong md:block" strokeWidth={1.1} aria-hidden />
              <span>{current.name}</span>
            </span>
          }
          eyebrow={
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-sm text-navy">
              <Link href="/documents" className="hover:text-teal-strong">
                Documents
              </Link>
              {trail.map((f, i) => (
                <span key={f.id} className="flex items-center gap-2">
                  <ChevronRight className="size-4 text-slate" aria-hidden />
                  {i === trail.length - 1 ? (
                    <span aria-current="page">{f.name}</span>
                  ) : (
                    <Link href={`/documents/${f.id}`} className="hover:text-teal-strong">
                      {f.name}
                    </Link>
                  )}
                </span>
              ))}
            </nav>
          }
          description={
            <>
              {current.description ?? `${current.ownerTeam} documents.`}
              <span className="mt-2 flex items-center gap-4 text-sm text-slate">
                <span>{folderItemCount(allFolders, allDocs, current.id)} items</span>
                {lastUpdated ? (
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-4" aria-hidden /> Last updated: {formatDateTime(lastUpdated)}
                  </span>
                ) : null}
              </span>
            </>
          }
        />
      ) : (
        <PageHero title="Documents" description="Store, organise and manage company documents, policies and resources." />
      )}
      {!canManage ? (
        <p className="flex items-start gap-2 text-[13px] text-slate">
          <FileLock2 className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
          {pdfOnly ? "You can view and download the published PDF versions of company documents. Document administrators manage the original files." : "You can view and download company documents. Document administrators manage them."}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 border-b border-line md:flex-row md:items-end md:justify-between">
        <AnimatedTabs
          label="Document views"
          items={tabs}
          active={view}
          onChange={(v) => {
            setSelection({});
            setParam("view", v === "all" ? null : v);
          }}
        />
        {canManage ? (
          <div className="flex gap-3 pb-3">
            <Button onClick={() => setUploadOpen(true)}>
              <Upload /> Upload Document
            </Button>
            <Button variant="secondary" onClick={() => setFolderDialog({})}>
              <Plus /> New Folder
            </Button>
          </div>
        ) : null}
      </div>

      {view === "all" ? (
        <section aria-label="Folders">
          <h2 className="mb-3 flex items-baseline gap-3 text-[22px] font-normal text-navy">
            Folders <span className="text-sm text-slate">{subfolders.length} items</span>
          </h2>
          {folders.isPending ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-[76px]" />
              ))}
            </div>
          ) : subfolders.length === 0 ? (
            <p className="border border-dashed border-line px-4 py-5 text-sm text-slate">No subfolders. {canManage ? "Use New Folder to organise documents." : ""}</p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
              {subfolders.map((folder) => (
                <li key={folder.id} className="group relative">
                  <Link href={`/documents/${folder.id}`} className="flex h-[76px] items-center gap-4 border border-line bg-white px-5 transition-colors duration-200 hover:border-teal hover:bg-mist-soft">
                    <FolderIcon className="size-9 shrink-0 text-teal-strong" strokeWidth={1.2} aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] text-navy">{folder.name}</span>
                      <span className="block text-[13px] text-slate">{folderItemCount(allFolders, allDocs, folder.id)} items</span>
                    </span>
                  </Link>
                  {canManage ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger className="absolute top-1.5 right-1.5 p-1 text-slate opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 hover:bg-line-soft" aria-label={`Actions for folder ${folder.name}`}>
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem onSelect={() => setFolderDialog({ folder })}>
                          <Pencil /> Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setMoving({ kind: "folder", folder })}>
                          <FolderInput /> Move
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem destructive onSelect={() => setConfirm({ kind: "recycle-folder", folder })}>
                          <Trash2 /> Move to Recycle Bin
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {view === "recycle" && deletedFolders.length > 0 ? (
        <section aria-label="Deleted folders" className="border border-line bg-white">
          <h2 className="border-b border-line px-4 py-3 text-sm font-medium text-navy">Deleted folders</h2>
          <ul className="divide-y divide-line">
            {deletedFolders.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <FolderIcon className="size-5 text-slate" aria-hidden />
                <span className="flex-1 text-navy">{f.name}</span>
                <span className="text-xs text-slate">Deleted {formatDate(f.deletedAt)}</span>
                <Button size="sm" variant="secondary" onClick={() => restoreFolder.mutate(f.id)}>
                  <RotateCcw /> Restore
                </Button>
                {canPurge ? (
                  <Button size="sm" variant="ghost" className="text-danger-fg" onClick={() => setConfirm({ kind: "purge-folder", folder: f })}>
                    Delete permanently
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Documents" className="space-y-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <h2 className="flex items-baseline gap-3 text-[22px] font-normal text-navy xl:mr-auto">
            {view === "recycle" ? "Recycle Bin" : folderId ? "Documents" : tabs.find((t) => t.value === view)?.label}
            <span className="text-sm text-slate">{filtered.length} items</span>
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
            <SearchField className="col-span-2 sm:w-72" value={query} onChange={setQuery} label="Search documents" placeholder={folderId ? "Search within this folder..." : "Search documents..."} />
            <Select aria-label="Filter by document type" value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-40">
              <option value="">Document Type</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select aria-label="Filter by owner" value={owner} onChange={(e) => setOwner(e.target.value)} className="sm:w-32">
              <option value="">Owner</option>
              {OWNER_TEAMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
            <Select aria-label="Filter by date modified" value={modified} onChange={(e) => setModified(e.target.value as DateFilter)} className="sm:w-40">
              <option value="any">Date Modified</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </Select>
            <div className="flex border border-line" role="group" aria-label="Layout">
              <button type="button" aria-label="Grid view" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")} className={cn("p-2.5", layout === "grid" ? "bg-mist text-teal-strong" : "text-slate hover:text-navy")}>
                <LayoutGrid className="size-4" />
              </button>
              <button type="button" aria-label="List view" aria-pressed={layout === "list"} onClick={() => setLayout("list")} className={cn("p-2.5", layout === "list" ? "bg-mist text-teal-strong" : "text-slate hover:text-navy")}>
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {selectedIds.length > 0 && canManage && view !== "recycle" ? (
          <div className="flex items-center gap-3 border border-teal bg-mist-soft px-4 py-2.5 text-sm" role="region" aria-label="Bulk actions">
            <span className="font-medium text-navy">{selectedIds.length} selected</span>
            <Button size="sm" variant="secondary" onClick={() => setMoving({ kind: "documents", ids: selectedIds, currentFolderId: folderId })}>
              <FolderInput /> Move
            </Button>
            <Button size="sm" variant="secondary" className="text-danger-fg" onClick={() => setConfirm({ kind: "recycle-docs", ids: selectedIds })}>
              <Trash2 /> Move to Recycle Bin
            </Button>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setSelection({})}>
              Clear selection
            </Button>
          </div>
        ) : null}

        <div className="border border-line bg-white">
          <QueryBoundary queries={[folders, documents]} skeleton={<TableSkeleton />}>
            {() =>
              filtered.length === 0 ? (
                filtersActive ? (
                  <NoResults onReset={resetFilters} />
                ) : view === "recycle" ? (
                  <EmptyState icon={Trash2} title="The Recycle Bin is empty" description="Deleted documents appear here and can be restored." />
                ) : view === "favourites" ? (
                  <EmptyState icon={Star} title="No favourites yet" description="Star documents you use often to find them quickly." />
                ) : view === "recent" ? (
                  <EmptyState icon={Clock} title="Nothing opened recently" description="Documents you preview appear here." />
                ) : view === "shared" ? (
                  <EmptyState title="Nothing shared with you" description="Documents colleagues share with you appear here." />
                ) : (
                  <EmptyState title="This folder is empty" description={canManage ? "Upload documents to start building this folder." : "Nothing has been published here yet."} action={canManage ? <Button onClick={() => setUploadOpen(true)}><Upload /> Upload Document</Button> : undefined} />
                )
              ) : layout === "list" ? (
                <DataTable
                  caption="Documents"
                  data={filtered}
                  columns={columns}
                  getRowId={(d) => d.id}
                  initialSorting={view === "recent" || view === "recycle" ? [] : [{ id: "name", desc: false }]}
                  selectable={canManage && view !== "recycle"}
                  rowSelection={selection}
                  onRowSelectionChange={setSelection}
                  onRowClick={view === "recycle" ? undefined : openPreview}
                />
              ) : (
                <ul className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {filtered.map((doc) => (
                    <li key={doc.id} className="flex flex-col gap-3 bg-white p-4">
                      <div className="flex items-start gap-3">
                        <FileTypeIcon name={doc.name} className="h-10 w-8" />
                        <button type="button" disabled={view === "recycle"} onClick={() => openPreview(doc)} className="min-w-0 flex-1 text-left">
                          <span className="line-clamp-2 text-sm text-navy hover:text-teal-strong">{doc.name}</span>
                          <span className="mt-0.5 block text-xs text-slate">
                            {doc.ownerTeam} · {formatBytes(latest(doc)?.sizeBytes ?? 0)}
                          </span>
                        </button>
                        {rowMenu(doc)}
                      </div>
                      <div className="flex items-center justify-between">
                        <Badge tone="teal">{doc.category}</Badge>
                        <span className="text-xs text-slate">{formatDate(doc.updatedAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryBoundary>
        </div>
      </section>

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} folders={allFolders} defaultFolderId={folderId} />
      <FolderDialog open={!!folderDialog} onOpenChange={(o) => !o && setFolderDialog(null)} parentId={folderId} folder={folderDialog?.folder} />
      <DocumentDetailsDialog doc={editing} onOpenChange={(o) => !o && setEditing(null)} />
      <VersionDialog key={versioning?.id ?? "version-closed"} doc={versioning} onOpenChange={(o) => !o && setVersioning(null)} />
      <MoveDialog key={moving ? (moving.kind === "folder" ? moving.folder.id : moving.ids.join(",")) : "move-closed"} target={moving} onOpenChange={(o) => !o && setMoving(null)} folders={allFolders} />
      <DocumentPreview doc={previewDoc} folders={allFolders} users={users.data ?? []} onOpenChange={(o) => !o && setParam("doc", null)} onToggleFavourite={favourite} canEdit={canManage} converting={convertToPdf.isPending} onConvert={(d) => convertToPdf.mutate(d.id)} />

      <ConfirmationDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive
        title={
          confirm?.kind === "purge-doc" || confirm?.kind === "purge-folder"
            ? "Delete permanently?"
            : confirm?.kind === "recycle-folder"
              ? "Move folder to the Recycle Bin?"
              : "Move to the Recycle Bin?"
        }
        description={
          confirm?.kind === "purge-doc" ? (
            <>“{confirm.doc.name}” and all its versions will be permanently deleted from this demo. This cannot be undone.</>
          ) : confirm?.kind === "purge-folder" ? (
            <>“{confirm.folder.name}”, its subfolders and every document inside will be permanently deleted. This cannot be undone.</>
          ) : confirm?.kind === "recycle-folder" ? (
            <>“{confirm.folder.name}” and its contents will be hidden until you restore the folder from the Recycle Bin.</>
          ) : (
            <>{confirm?.kind === "recycle-docs" ? confirm.ids.length : 0} item(s) will move to the Recycle Bin. You can restore them later.</>
          )
        }
        confirmLabel={confirm?.kind?.startsWith("purge") ? "Delete permanently" : "Move to Recycle Bin"}
        onConfirm={async () => {
          if (!confirm) return;
          if (confirm.kind === "recycle-docs") await recycleDocs.mutateAsync(confirm.ids);
          if (confirm.kind === "recycle-folder") await recycleFolder.mutateAsync(confirm.folder.id);
          if (confirm.kind === "purge-doc") await purgeDoc.mutateAsync(confirm.doc.id);
          if (confirm.kind === "purge-folder") await purgeFolder.mutateAsync(confirm.folder.id);
        }}
      />
    </div>
  );
}

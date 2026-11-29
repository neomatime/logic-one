import type { DocumentCategory, DocumentRecord, Folder, ID } from "@/types/domain";

export const OWNER_TEAMS = ["Compliance", "Consulting", "Governance", "IT", "Operations", "People"] as const;
export const CATEGORIES: DocumentCategory[] = ["Policy", "SOP", "Template", "Training", "Form", "Register", "Reference"];

export function fileExtension(name: string) {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  return ext;
}

export function latest(doc: DocumentRecord) {
  return doc.versions[doc.versions.length - 1];
}

export function liveFolders(folders: Folder[]) {
  return folders.filter((f) => !f.deletedAt);
}

/** True when the folder or any ancestor is in the Recycle Bin. */
export function isFolderHidden(folders: Folder[], id: ID | null): boolean {
  let current = id ? folders.find((f) => f.id === id) : undefined;
  while (current) {
    if (current.deletedAt) return true;
    current = current.parentId ? folders.find((f) => f.id === current!.parentId) : undefined;
  }
  return false;
}

export function visibleDocuments(docs: DocumentRecord[], folders: Folder[]) {
  return docs.filter((d) => !d.deletedAt && !isFolderHidden(folders, d.folderId));
}

export function descendantIds(folders: Folder[], rootId: ID): Set<ID> {
  const ids = new Set<ID>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        grew = true;
      }
    }
  }
  return ids;
}

/** Number of live documents in a folder, including subfolders. */
export function folderItemCount(folders: Folder[], docs: DocumentRecord[], folderId: ID) {
  const ids = descendantIds(liveFolders(folders), folderId);
  return docs.filter((d) => !d.deletedAt && d.folderId && ids.has(d.folderId)).length;
}

export function breadcrumb(folders: Folder[], id: ID | null): Folder[] {
  const trail: Folder[] = [];
  let current = id ? folders.find((f) => f.id === id) : undefined;
  while (current) {
    trail.unshift(current);
    current = current.parentId ? folders.find((f) => f.id === current!.parentId) : undefined;
  }
  return trail;
}

/** Folder options for pickers, indented by depth. */
export function folderOptions(folders: Folder[], exclude?: ID) {
  const live = liveFolders(folders);
  const blocked = exclude ? descendantIds(live, exclude) : new Set<ID>();
  const out: { id: ID; label: string; depth: number }[] = [];
  const walk = (parentId: ID | null, depth: number) => {
    live
      .filter((f) => f.parentId === parentId && !blocked.has(f.id))
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach((f) => {
        out.push({ id: f.id, label: f.name, depth });
        walk(f.id, depth + 1);
      });
  };
  walk(null, 0);
  return out;
}

export type DateFilter = "any" | "7" | "30" | "90";

export function matchesDate(iso: string, filter: DateFilter, today = new Date()) {
  if (filter === "any") return true;
  const days = (today.getTime() - new Date(iso).getTime()) / 86_400_000;
  return days <= Number(filter);
}

export function previewKind(mime: string, name: string): "pdf" | "image" | "text" | "unsupported" {
  const ext = fileExtension(name);
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("text/") || ["txt", "csv", "md", "json"].includes(ext)) return "text";
  return "unsupported";
}

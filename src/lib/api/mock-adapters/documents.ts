import type { DocumentsRepository } from "@/lib/api/contracts";
import { createId } from "@/lib/utils";
import type { DocumentRecord, DocumentVersion, Folder, ID } from "@/types/domain";
import { MAX_STORED_FILE_BYTES } from "@/data/demo-config";
import { database } from "./database";
import { viewer } from "./explore";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const folders = collection("folders");
const documents = collection("documents");
const organisation = collection("organisation");

/** A document is a PDF when its current version is one. */
export function isPdf(doc: DocumentRecord) {
  const latest = doc.versions[doc.versions.length - 1];
  return !!latest && (latest.mimeType === "application/pdf" || /\.pdf$/i.test(latest.fileName));
}

/**
 * Who may see and change what. Document administrators (`documents.manage`) see and manage every file.
 * Everyone else is read-only and, while "Employees see PDFs only" is on (the default), sees PDFs only.
 */
async function access() {
  const v = await viewer();
  const org = (await organisation.all())[0];
  return { manage: v.can("documents.manage"), purge: v.can("documents.purge"), pdfOnly: org?.documentAccess?.employeesPdfOnly ?? true };
}

function visible(doc: DocumentRecord, a: Awaited<ReturnType<typeof access>>) {
  if (a.manage) return true;
  return !doc.deletedAt && (!a.pdfOnly || isPdf(doc));
}

async function requireManage() {
  if (!(await access()).manage) throw new RepositoryError("Only document administrators can change documents.", "validation");
}

async function requireVisible(id: ID) {
  const doc = await documents.find(id);
  if (!visible(doc, await access())) throw new RepositoryError("The requested record no longer exists.", "not-found");
  return doc;
}




async function storeVersion(file: File, version: number, note?: string): Promise<DocumentVersion> {
  let blobId: string | undefined;
  if (file.size <= MAX_STORED_FILE_BYTES) {
    blobId = createId("blob");
    await database.putBlob(blobId, file);
  }
  return {
    id: createId("dv"),
    version,
    fileName: file.name,
    sizeBytes: file.size,
    mimeType: file.type || "application/octet-stream",
    uploadedAt: nowIso(),
    uploadedBy: getMockActor(),
    blobId,
    note,
  };
}

function descendantFolderIds(all: Folder[], rootId: ID): Set<ID> {
  const ids = new Set<ID>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const f of all) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        added = true;
      }
    }
  }
  return ids;
}

async function assertUniqueName(name: string, folderId: ID | null, exceptId?: ID) {
  const clash = (await documents.all()).find(
    (d) => !d.deletedAt && d.folderId === folderId && d.id !== exceptId && d.name.toLowerCase() === name.toLowerCase(),
  );
  if (clash) throw new RepositoryError(`A document named "${name}" already exists in this folder.`, "conflict");
}

export const mockDocumentsRepository: DocumentsRepository = {
  listFolders: () => request(() => folders.all()),
  listDocuments: () =>
    request(async () => {
      const a = await access();
      return (await documents.all()).filter((d) => visible(d, a));
    }),

  createFolder: (input) =>
    request(async () => {
      await requireManage();
      const siblings = (await folders.all()).filter((f) => !f.deletedAt && f.parentId === input.parentId);
      if (siblings.some((f) => f.name.toLowerCase() === input.name.trim().toLowerCase())) {
        throw new RepositoryError(`A folder named "${input.name}" already exists here.`, "conflict");
      }
      const folder = await folders.insert({ ...input, name: input.name.trim(), deletedAt: null }, "f");
      await recordAudit("folder.created", "Folder", folder.id, `Created folder ${folder.name}`);
      return folder;
    }),

  updateFolder: (id, patch) =>
    request(async () => {
      await requireManage();
      if (patch.parentId !== undefined && patch.parentId !== null) {
        const all = await folders.all();
        if (descendantFolderIds(all, id).has(patch.parentId)) {
          throw new RepositoryError("A folder cannot be moved into itself or one of its subfolders.", "validation");
        }
      }
      return folders.patch(id, patch);
    }),

  moveFolderToRecycleBin: (id) =>
    request(async () => {
      await requireManage();
      const folder = await folders.patch(id, { deletedAt: nowIso() });
      await recordAudit("folder.recycled", "Folder", id, `Moved folder ${folder.name} to the Recycle Bin`);
    }),

  restoreFolder: (id) =>
    request(async () => {
      await requireManage();
      const folder = await folders.patch(id, { deletedAt: null });
      await recordAudit("folder.restored", "Folder", id, `Restored folder ${folder.name}`);
    }),

  purgeFolder: (id) =>
    request(async () => {
      if (!(await access()).purge) throw new RepositoryError("Only administrators with permanent-delete permission can do this.", "validation");
      const allFolders = await folders.all();
      const ids = descendantFolderIds(allFolders, id);
      const allDocs = await documents.all();
      for (const doc of allDocs.filter((d) => d.folderId && ids.has(d.folderId))) {
        for (const v of doc.versions) if (v.blobId) await database.deleteBlob(v.blobId);
      }
      await documents.save(allDocs.filter((d) => !(d.folderId && ids.has(d.folderId))));
      await folders.save(allFolders.filter((f) => !ids.has(f.id)));
      await recordAudit("folder.purged", "Folder", id, "Permanently deleted a folder and its contents");
    }),

  upload: (input) =>
    request(async () => {
      await requireManage();
      await assertUniqueName(input.file.name, input.folderId);
      const version = await storeVersion(input.file, 1, "Initial upload");
      const doc = await documents.insert(
        {
          name: input.file.name,
          folderId: input.folderId,
          category: input.category,
          ownerTeam: input.ownerTeam,
          description: input.description,
          tags: [],
          versions: [version],
          favourite: false,
          sharedWithMe: false,
          lastOpenedAt: null,
          deletedAt: null,
        },
        "doc",
      );
      await recordAudit("document.uploaded", "Document", doc.id, `Uploaded ${doc.name}`);
      return doc;
    }),

  updateDocument: (id, patch) =>
    request(async () => {
      await requireManage();
      const current = await documents.find(id);
      if (patch.name !== undefined || patch.folderId !== undefined) {
        await assertUniqueName(patch.name ?? current.name, patch.folderId !== undefined ? patch.folderId : current.folderId, id);
      }
      const doc = await documents.patch(id, patch);
      await recordAudit("document.updated", "Document", id, `Updated ${doc.name}`);
      return doc;
    }),

  setFavourite: (id, favourite) =>
    request(async () => {
      await requireVisible(id);
      return documents.patch(id, { favourite });
    }),

  markOpened: (id) =>
    request(async () => {
      await requireVisible(id);
      await documents.patch(id, { lastOpenedAt: nowIso() });
    }),

  replaceVersion: (id, file, note) =>
    request(async () => {
      await requireManage();
      const current = await documents.find(id);
      const latest = current.versions[current.versions.length - 1];
      const version = await storeVersion(file, (latest?.version ?? 0) + 1, note || "New version uploaded");
      const doc = await documents.patch(id, { versions: [...current.versions, version] });
      await recordAudit("document.versioned", "Document", id, `Uploaded version ${version.version} of ${doc.name}`);
      return doc;
    }),

  moveToRecycleBin: (id) =>
    request(async () => {
      await requireManage();
      const doc = await documents.patch(id, { deletedAt: nowIso() });
      await recordAudit("document.recycled", "Document", id, `Moved ${doc.name} to the Recycle Bin`);
    }),

  restore: (id) =>
    request(async () => {
      await requireManage();
      const doc = await documents.find(id);
      const folder = doc.folderId ? (await folders.all()).find((f) => f.id === doc.folderId) : null;
      const folderGone = doc.folderId !== null && (!folder || folder.deletedAt);
      await documents.patch(id, { deletedAt: null, folderId: folderGone ? null : doc.folderId });
      await recordAudit("document.restored", "Document", id, `Restored ${doc.name}`);
    }),

  purge: (id) =>
    request(async () => {
      if (!(await access()).purge) throw new RepositoryError("Only administrators with permanent-delete permission can do this.", "validation");
      const doc: DocumentRecord = await documents.find(id);
      if (!doc.deletedAt) throw new RepositoryError("Only items in the Recycle Bin can be permanently deleted.", "validation");
      for (const v of doc.versions) if (v.blobId) await database.deleteBlob(v.blobId);
      await documents.remove(id);
      await recordAudit("document.purged", "Document", id, `Permanently deleted ${doc.name}`);
    }),

  /** Files are served only for documents the viewer may see (PDF versions only for employees in PDF-only mode). */
  getFile: (blobId) =>
    request(async () => {
      const a = await access();
      const owner = (await documents.all()).find((d) => d.versions.some((v) => v.blobId === blobId));
      if (owner && !a.manage) {
        const version = owner.versions.find((v) => v.blobId === blobId)!;
        const pdfVersion = version.mimeType === "application/pdf" || /\.pdf$/i.test(version.fileName);
        if (!visible(owner, a) || (a.pdfOnly && !pdfVersion)) throw new RepositoryError("You don't have access to this file.", "validation");
      }
      return database.getBlob(blobId);
    }),
};

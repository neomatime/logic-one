import type { DocumentsRepository } from "@/lib/api/contracts";
import { createId } from "@/lib/utils";
import type { DocumentRecord, DocumentVersion, Folder, ID } from "@/types/domain";
import { MAX_STORED_FILE_BYTES } from "@/data/demo-config";
import { database } from "./database";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const folders = collection("folders");
const documents = collection("documents");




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
  listDocuments: () => request(() => documents.all()),

  createFolder: (input) =>
    request(async () => {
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
      const folder = await folders.patch(id, { deletedAt: nowIso() });
      await recordAudit("folder.recycled", "Folder", id, `Moved folder ${folder.name} to the Recycle Bin`);
    }),

  restoreFolder: (id) =>
    request(async () => {
      const folder = await folders.patch(id, { deletedAt: null });
      await recordAudit("folder.restored", "Folder", id, `Restored folder ${folder.name}`);
    }),

  purgeFolder: (id) =>
    request(async () => {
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
      const current = await documents.find(id);
      if (patch.name !== undefined || patch.folderId !== undefined) {
        await assertUniqueName(patch.name ?? current.name, patch.folderId !== undefined ? patch.folderId : current.folderId, id);
      }
      const doc = await documents.patch(id, patch);
      await recordAudit("document.updated", "Document", id, `Updated ${doc.name}`);
      return doc;
    }),

  setFavourite: (id, favourite) => request(() => documents.patch(id, { favourite })),

  markOpened: (id) =>
    request(async () => {
      await documents.patch(id, { lastOpenedAt: nowIso() });
    }),

  replaceVersion: (id, file, note) =>
    request(async () => {
      const current = await documents.find(id);
      const latest = current.versions[current.versions.length - 1];
      const version = await storeVersion(file, (latest?.version ?? 0) + 1, note || "New version uploaded");
      const doc = await documents.patch(id, { versions: [...current.versions, version] });
      await recordAudit("document.versioned", "Document", id, `Uploaded version ${version.version} of ${doc.name}`);
      return doc;
    }),

  moveToRecycleBin: (id) =>
    request(async () => {
      const doc = await documents.patch(id, { deletedAt: nowIso() });
      await recordAudit("document.recycled", "Document", id, `Moved ${doc.name} to the Recycle Bin`);
    }),

  restore: (id) =>
    request(async () => {
      const doc = await documents.find(id);
      const folder = doc.folderId ? (await folders.all()).find((f) => f.id === doc.folderId) : null;
      const folderGone = doc.folderId !== null && (!folder || folder.deletedAt);
      await documents.patch(id, { deletedAt: null, folderId: folderGone ? null : doc.folderId });
      await recordAudit("document.restored", "Document", id, `Restored ${doc.name}`);
    }),

  purge: (id) =>
    request(async () => {
      const doc: DocumentRecord = await documents.find(id);
      if (!doc.deletedAt) throw new RepositoryError("Only items in the Recycle Bin can be permanently deleted.", "validation");
      for (const v of doc.versions) if (v.blobId) await database.deleteBlob(v.blobId);
      await documents.remove(id);
      await recordAudit("document.purged", "Document", id, `Permanently deleted ${doc.name}`);
    }),

  getFile: (blobId) => database.getBlob(blobId),
};

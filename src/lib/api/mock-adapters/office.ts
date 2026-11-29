import type { OfficeRepository } from "@/lib/api/contracts/office";
import { baseName, contentToBlocks, officeKind, sanitizeHtml, starterContent, trimSheet } from "@/features/documents/services/office-content";
import { createPdf } from "@/lib/pdf/simple-pdf";
import { createId } from "@/lib/utils";
import type { DocumentRecord, OfficeContent } from "@/types/domain";
import { database } from "./database";
import { viewer } from "./explore";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const documents = collection("documents");
const drafts = collection("officeDrafts");

async function requireEditor() {
  const v = await viewer();
  if (!v.signedIn || !v.can("documents.manage")) throw new RepositoryError("You do not have permission to edit documents.", "validation");
}

async function editable(documentId: string): Promise<DocumentRecord> {
  const doc = (await documents.all()).find((d) => d.id === documentId);
  if (!doc || doc.deletedAt) throw new RepositoryError("This document no longer exists.", "not-found");
  const latest = doc.versions[doc.versions.length - 1];
  if (!latest || !officeKind(latest.fileName)) throw new RepositoryError("Only Word and Excel documents can be edited here.", "validation");
  return doc;
}

/** Latest demo copy of the content, or a starter outline when none exists yet. */
async function currentContent(doc: DocumentRecord) {
  const kind = officeKind(doc.versions[doc.versions.length - 1]!.fileName)!;
  const latestDraft = (await drafts.all()).filter((d) => d.documentId === doc.id).sort((a, b) => b.version - a.version)[0];
  if (latestDraft && latestDraft.content.kind === kind) return { content: latestDraft.content, fromVersion: latestDraft.version };
  return { content: starterContent(doc, kind), fromVersion: null };
}

function clean(content: OfficeContent): OfficeContent {
  if (content.kind === "word") return { kind: "word", html: sanitizeHtml(content.html) };
  const cells = content.cells.slice(0, 500).map((r) => r.slice(0, 52).map((c) => String(c).slice(0, 2000)));
  return { kind: "excel", cells };
}

async function uniqueName(name: string, folderId: string | null) {
  const taken = new Set((await documents.all()).filter((d) => !d.deletedAt && d.folderId === folderId).map((d) => d.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  const base = baseName(name);
  for (let i = 2; i < 100; i++) {
    const candidate = `${base} (${i}).pdf`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${base} (${createId("x")}).pdf`;
}

export const mockOfficeRepository: OfficeRepository = {
  openForEditing: (documentId) =>
    request(async () => {
      await requireEditor();
      const doc = await editable(documentId);
      const latest = doc.versions[doc.versions.length - 1]!;
      const { content, fromVersion } = await currentContent(doc);
      return { mode: "demo", kind: content.kind, content, version: latest.version, fromVersion };
    }),

  saveEdit: (documentId, content, note) =>
    request(async () => {
      await requireEditor();
      const doc = await editable(documentId);
      const latest = doc.versions[doc.versions.length - 1]!;
      if (officeKind(latest.fileName) !== content.kind) throw new RepositoryError("This content does not match the document type.", "validation");
      const safe = clean(content);
      const nextVersion = latest.version + 1;
      // Demo: the version records the edit; the content lives in officeDrafts. Microsoft 365 saves the real file.
      const version = {
        id: createId("dv"),
        version: nextVersion,
        fileName: latest.fileName,
        sizeBytes: JSON.stringify(safe).length,
        mimeType: latest.mimeType,
        uploadedAt: nowIso(),
        uploadedBy: getMockActor(),
        note: note?.trim() || `Edited in LOGIC ONE (${content.kind === "word" ? "Word" : "Excel"} demo editor)`,
      };
      await drafts.insert({ documentId, version: nextVersion, content: safe, editedBy: getMockActor() }, "od");
      const saved = await documents.patch(documentId, { versions: [...doc.versions, version] });
      await recordAudit("document.edited", "Document", documentId, `Edited ${doc.name} (version ${nextVersion})`);
      return saved;
    }),

  convertToPdf: (documentId) =>
    request(async () => {
      await requireEditor();
      const doc = await editable(documentId);
      const { content } = await currentContent(doc);
      const title = baseName(doc.name);
      const bytes = createPdf(title, contentToBlocks(title, content.kind === "excel" ? { kind: "excel", cells: trimSheet(content.cells) } : content));
      const name = await uniqueName(`${title}.pdf`, doc.folderId);
      const blobId = createId("blob");
      await database.putBlob(blobId, new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const pdf = await documents.insert(
        {
          name,
          folderId: doc.folderId,
          category: doc.category,
          ownerTeam: doc.ownerTeam,
          description: `PDF of ${doc.name} (version ${doc.versions[doc.versions.length - 1]!.version}).`,
          tags: [...new Set([...doc.tags, "pdf"])],
          versions: [{ id: createId("dv"), version: 1, fileName: name, sizeBytes: bytes.length, mimeType: "application/pdf", uploadedAt: nowIso(), uploadedBy: getMockActor(), blobId, note: `Converted from ${doc.name}` }],
          favourite: false,
          sharedWithMe: false,
          lastOpenedAt: null,
          deletedAt: null,
        },
        "doc",
      );
      await recordAudit("document.converted", "Document", pdf.id, `Converted ${doc.name} to PDF`);
      return pdf;
    }),
};

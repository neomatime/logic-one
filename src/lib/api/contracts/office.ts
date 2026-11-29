/**
 * Editing Word and Excel documents inside LOGIC ONE, and converting them to PDF.
 *
 * Production (Microsoft 365, see docs/backend-integration.md):
 * - Files live in SharePoint document libraries. `openForEditing` returns the Word or Excel
 *   for the web edit URL for the drive item, which the editor page embeds. Office saves changes
 *   straight back to SharePoint, which creates versions; `saveEdit` is not used.
 * - `convertToPdf` downloads `GET /drives/{drive-id}/items/{item-id}/content?format=pdf` and
 *   stores it as a new document next to the original.
 *
 * Demo (mock adapter): a built-in editor works on a demo copy of the content; saving adds a
 * document version, and the PDF is generated in the browser.
 */
import type { DocumentRecord, ID, OfficeContent, OfficeSession } from "@/types/domain";

export interface OfficeRepository {
  openForEditing(documentId: ID): Promise<OfficeSession>;
  /** Demo editor only: saves the content as a new version of the document. */
  saveEdit(documentId: ID, content: OfficeContent, note?: string): Promise<DocumentRecord>;
  /** Creates "<name>.pdf" in the same folder and returns the new document. */
  convertToPdf(documentId: ID): Promise<DocumentRecord>;
}

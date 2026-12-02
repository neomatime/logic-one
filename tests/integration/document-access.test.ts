import { beforeEach, describe, expect, it } from "vitest";
import { isPdf } from "@/lib/api/mock-adapters/documents";
import { database } from "@/lib/api/mock-adapters/database";
import { repositories, setSessionActor } from "@/lib/repositories";

const d = repositories.documents;
const ADMIN = "u-john"; // system administrator: manages documents
const EMPLOYEE = "u-naledi";

beforeEach(async () => {
  setSessionActor(ADMIN);
  await database.reset();
});

async function uploadPair() {
  setSessionActor(ADMIN);
  const pdf = await d.upload({ file: new File(["%PDF-1.4"], "Leave Policy.pdf", { type: "application/pdf" }), folderId: "f-policies", category: "Policy", ownerTeam: "People" });
  const docx = await d.upload({ file: new File(["word"], "Leave Policy.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), folderId: "f-policies", category: "Policy", ownerTeam: "People" });
  return { pdf, docx };
}

describe("Document access", () => {
  it("employees see published PDFs only; administrators see everything", async () => {
    const all = await d.listDocuments();
    expect(all.some((x) => !isPdf(x))).toBe(true);
    setSessionActor(EMPLOYEE);
    const mine = await d.listDocuments();
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((x) => isPdf(x) && !x.deletedAt)).toBe(true);
  });

  it("employees can download PDFs but never the originals", async () => {
    const { pdf, docx } = await uploadPair();
    setSessionActor(EMPLOYEE);
    expect(await d.getFile(pdf.versions[0]!.blobId!)).toBeTruthy();
    await expect(d.getFile(docx.versions[0]!.blobId!)).rejects.toThrow(/access/);
  });

  it("employees cannot change documents or folders", async () => {
    const { pdf } = await uploadPair();
    setSessionActor(EMPLOYEE);
    const file = new File(["x"], "mine.pdf", { type: "application/pdf" });
    await expect(d.upload({ file, folderId: null, category: "Reference", ownerTeam: "Operations" })).rejects.toThrow(/administrators/);
    await expect(d.updateDocument(pdf.id, { name: "Renamed.pdf" })).rejects.toThrow(/administrators/);
    await expect(d.replaceVersion(pdf.id, file)).rejects.toThrow(/administrators/);
    await expect(d.moveToRecycleBin(pdf.id)).rejects.toThrow(/administrators/);
    await expect(d.createFolder({ name: "Mine", parentId: null, ownerTeam: "Operations" })).rejects.toThrow(/administrators/);
    await expect(d.purge(pdf.id)).rejects.toThrow(/permanent-delete/);
    // Personal actions on visible documents still work.
    expect((await d.setFavourite(pdf.id, true)).favourite).toBe(true);
  });

  it("employees cannot favourite or open a hidden original", async () => {
    const { docx } = await uploadPair();
    setSessionActor(EMPLOYEE);
    await expect(d.setFavourite(docx.id, true)).rejects.toThrow(/no longer exists/);
  });

  it("turning PDF-only off shows originals to employees, still read-only", async () => {
    const { docx } = await uploadPair();
    await repositories.organisation.updateOrganisation({ documentAccess: { employeesPdfOnly: false } });
    setSessionActor(EMPLOYEE);
    expect((await d.listDocuments()).some((x) => x.id === docx.id)).toBe(true);
    expect(await d.getFile(docx.versions[0]!.blobId!)).toBeTruthy();
    await expect(d.updateDocument(docx.id, { name: "Mine.docx" })).rejects.toThrow(/administrators/);
  });

  it("only administrators can change the setting", async () => {
    setSessionActor(EMPLOYEE);
    await expect(repositories.organisation.updateOrganisation({ documentAccess: { employeesPdfOnly: false } })).rejects.toThrow(/permission/);
  });

  it("a converted PDF becomes visible to employees", async () => {
    setSessionActor(ADMIN);
    const original = (await d.listDocuments()).find((x) => !isPdf(x) && /\.docx$/i.test(x.name) && !x.deletedAt)!;
    const pdf = await repositories.office.convertToPdf(original.id);
    setSessionActor(EMPLOYEE);
    const visible = await d.listDocuments();
    expect(visible.some((x) => x.id === pdf.id)).toBe(true);
    expect(visible.some((x) => x.id === original.id)).toBe(false);
  });
});

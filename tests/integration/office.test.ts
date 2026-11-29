import { beforeEach, describe, expect, it } from "vitest";
import { officeKind, sanitizeHtml, trimSheet } from "@/features/documents/services/office-content";
import { database } from "@/lib/api/mock-adapters/database";
import { createPdf } from "@/lib/pdf/simple-pdf";
import { repositories, setSessionActor } from "@/lib/repositories";

const office = repositories.office;
const docs = repositories.documents;
const ADMIN = "u-john";
const EMPLOYEE = "u-naledi";

async function docNamed(name: string) {
  const d = (await docs.listDocuments()).find((x) => x.name === name);
  if (!d) throw new Error(`Seed document ${name} missing`);
  return d;
}

beforeEach(async () => {
  setSessionActor(ADMIN);
  await database.reset();
});

describe("Office content helpers", () => {
  it("recognises Word and Excel files", () => {
    expect(officeKind("Policy.docx")).toBe("word");
    expect(officeKind("Register.xlsx")).toBe("excel");
    expect(officeKind("Handbook.pdf")).toBeNull();
  });

  it("strips scripts, event handlers and styles from editor HTML", () => {
    const dirty = '<h1 style="color:red">Title</h1><p onclick="x()">Hi <b>there</b></p><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:x">link</a>';
    const clean = sanitizeHtml(dirty);
    expect(clean).toBe("<h1>Title</h1><p>Hi <strong>there</strong></p>link");
    expect(clean).not.toMatch(/script|onerror|onclick|style|href/);
  });

  it("trims empty trailing rows and columns", () => {
    expect(trimSheet([["A", "", ""], ["1", "2", ""], ["", "", ""]])).toEqual([["A", ""], ["1", "2"]]);
  });

  it("writes a structurally valid PDF", () => {
    const bytes = createPdf("Test (draft)", [{ type: "h1", text: "Heading" }, { type: "p", text: "Body text – with “quotes”." }, { type: "table", rows: [["A", "B"], ["1", "2"]] }]);
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    const startxref = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(startxref, startxref + 4)).toBe("xref");
    expect(text).toContain("(Heading) Tj");
  });
});

describe("Editing documents", () => {
  it("needs document management permission", async () => {
    const d = await docNamed("Change Management SOP.docx");
    setSessionActor(EMPLOYEE);
    await expect(office.openForEditing(d.id)).rejects.toThrow(/permission/);
    await expect(office.convertToPdf(d.id)).rejects.toThrow(/permission/);
  });

  it("refuses files that are not Word or Excel", async () => {
    const d = await docNamed("Leave Policy.pdf");
    await expect(office.openForEditing(d.id)).rejects.toThrow(/Word and Excel/);
  });

  it("opens a starter copy, saves edits as a new version and reopens them", async () => {
    const d = await docNamed("Change Management SOP.docx");
    const session = await office.openForEditing(d.id);
    expect(session.mode).toBe("demo");
    if (session.mode !== "demo" || session.content.kind !== "word") throw new Error("expected a Word demo session");
    expect(session.fromVersion).toBeNull();

    const saved = await office.saveEdit(d.id, { kind: "word", html: `${session.content.html}<p>Approved by the CAB.<img src=x onerror=alert(1)></p>` }, "Added approval step");
    const v = saved.versions[saved.versions.length - 1]!;
    expect(v.version).toBe(d.versions.length + 1);
    expect(v.note).toBe("Added approval step");
    expect(v.fileName).toBe("Change Management SOP.docx");

    const again = await office.openForEditing(d.id);
    if (again.mode !== "demo" || again.content.kind !== "word") throw new Error("expected a Word demo session");
    expect(again.content.html).toContain("Approved by the CAB.");
    expect(again.content.html).not.toContain("onerror");
  });

  it("rejects content that does not match the file type", async () => {
    const d = await docNamed("Risk Register.xlsx");
    await expect(office.saveEdit(d.id, { kind: "word", html: "<p>x</p>" })).rejects.toThrow(/does not match/);
  });

  it("converts to a PDF next to the original, without overwriting existing files", async () => {
    const d = await docNamed("Risk Register.xlsx");
    await office.saveEdit(d.id, { kind: "excel", cells: [["Risk ID", "Description"], ["R-001", "Supplier delay"]] });
    const first = await office.convertToPdf(d.id);
    const second = await office.convertToPdf(d.id);
    expect(first.name).toBe("Risk Register.pdf");
    expect(second.name).toBe("Risk Register (2).pdf");
    expect(first.folderId).toBe(d.folderId);
    const blob = await docs.getFile(first.versions[0]!.blobId!);
    expect(blob).toBeTruthy();
    expect(first.versions[0]!.mimeType).toBe("application/pdf");
  });
});

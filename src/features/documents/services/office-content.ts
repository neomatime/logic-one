import type { PdfBlock } from "@/lib/pdf/simple-pdf";
import type { DocumentRecord, OfficeContent, OfficeKind } from "@/types/domain";
import { fileExtension } from "./document-utils";

/** Which in-browser editor a file opens in, if any. */
export function officeKind(fileName: string): OfficeKind | null {
  const ext = fileExtension(fileName);
  if (["docx", "doc", "dotx", "odt", "rtf"].includes(ext)) return "word";
  if (["xlsx", "xls", "xlsm", "ods", "csv"].includes(ext)) return "excel";
  return null;
}

export const OFFICE_APP: Record<OfficeKind, string> = { word: "Word", excel: "Excel" };

export function baseName(fileName: string) {
  return fileName.includes(".") ? fileName.slice(0, fileName.lastIndexOf(".")) : fileName;
}

/* ---------------------------------------------------------------- word html */

const ALLOWED = new Set(["P", "H1", "H2", "H3", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI", "BR", "BLOCKQUOTE"]);
const RENAME: Record<string, string> = { B: "strong", I: "em", DIV: "p" };

/**
 * Keeps only simple formatting tags and drops every attribute, so stored or pasted
 * content can never carry scripts, event handlers, styles or links.
 */
export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === "undefined") return html.replace(/<[^>]*>/g, "");
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent ?? "");
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const el = node as Element;
    const inner = Array.from(el.childNodes).map(walk).join("");
    if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "TEMPLATE"].includes(el.tagName)) return "";
    const tag = RENAME[el.tagName] ?? (ALLOWED.has(el.tagName) ? el.tagName.toLowerCase() : null);
    if (!tag) return inner;
    if (tag === "br") return "<br>";
    return `<${tag}>${inner}</${tag}>`;
  };
  return Array.from(doc.body.childNodes).map(walk).join("");
}

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Converts sanitised editor HTML into PDF blocks. */
export function htmlToBlocks(html: string): PdfBlock[] {
  if (typeof DOMParser === "undefined") return [{ type: "p", text: html.replace(/<[^>]*>/g, " ") }];
  const doc = new DOMParser().parseFromString(`<body>${sanitizeHtml(html)}</body>`, "text/html");
  const blocks: PdfBlock[] = [];
  const textOf = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();
  for (const el of Array.from(doc.body.children)) {
    const tag = el.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      Array.from(el.children).forEach((li, i) => {
        const t = textOf(li);
        if (t) blocks.push({ type: "li", text: t, marker: tag === "ol" ? `${i + 1}.` : "-" });
      });
    } else if (tag === "h1" || tag === "h2" || tag === "h3") {
      blocks.push({ type: tag, text: textOf(el) });
    } else {
      const t = textOf(el);
      if (t) blocks.push({ type: "p", text: t });
    }
  }
  // Loose text outside block elements.
  const loose = Array.from(doc.body.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent?.trim()).filter(Boolean);
  for (const t of loose) blocks.push({ type: "p", text: t! });
  return blocks;
}

export function contentToBlocks(title: string, content: OfficeContent): PdfBlock[] {
  if (content.kind === "word") return htmlToBlocks(content.html);
  const rows = trimSheet(content.cells);
  return [{ type: "h1", text: title }, ...(rows.length ? [{ type: "table" as const, rows }] : [{ type: "p" as const, text: "This spreadsheet is empty." }])];
}

/* -------------------------------------------------------------- spreadsheet */

/** Removes empty trailing rows and columns. */
export function trimSheet(cells: string[][]): string[][] {
  let rows = cells.map((r) => [...r]);
  while (rows.length && rows[rows.length - 1]!.every((c) => !c.trim())) rows = rows.slice(0, -1);
  let cols = Math.max(0, ...rows.map((r) => r.length));
  while (cols > 0 && rows.every((r) => !(r[cols - 1] ?? "").trim())) cols--;
  return rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? ""));
}

export function columnName(index: number) {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    name = String.fromCharCode(65 + r) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

export function blankSheet(rows = 20, cols = 8): string[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => ""));
}

/* ------------------------------------------------------------ starter copies */

/**
 * Demo starter content for documents that have no editable copy yet. Seeded documents
 * are records only, so the demo editor begins from a representative outline.
 */
export function starterContent(doc: DocumentRecord, kind: OfficeKind): OfficeContent {
  const title = baseName(doc.name);
  if (kind === "word") {
    const html = [
      `<h1>${escapeHtml(title)}</h1>`,
      `<p>${escapeHtml(doc.description || `${doc.category} owned by ${doc.ownerTeam}.`)}</p>`,
      "<h2>1. Purpose</h2>",
      "<p>Describe why this document exists and who it applies to.</p>",
      "<h2>2. Scope</h2>",
      "<p>List the teams, sites and activities covered.</p>",
      "<h2>3. Responsibilities</h2>",
      "<ul><li>Document owner: keeps this document current.</li><li>Line managers: make sure their teams follow it.</li><li>Employees: read, understand and apply it.</li></ul>",
      "<h2>4. Review</h2>",
      `<p>Owned by ${escapeHtml(doc.ownerTeam)}. Reviewed at least once a year.</p>`,
    ].join("");
    return { kind: "word", html };
  }
  const lower = doc.name.toLowerCase();
  const header = lower.includes("risk")
    ? ["Risk ID", "Description", "Owner", "Likelihood", "Impact", "Rating", "Mitigation", "Status"]
    : lower.includes("policy")
      ? ["Policy", "Version", "Owner", "Approved", "Next review", "Status", "", ""]
      : lower.includes("hse")
        ? ["Site", "Incidents", "Near misses", "Inspections", "Training hours", "Status", "", ""]
        : ["Item", "Owner", "Due", "Status", "Notes", "", "", ""];
  const cells = blankSheet();
  cells[0] = header;
  return { kind: "excel", cells };
}

/**
 * Minimal, dependency-free PDF writer for the demo "Convert to PDF" action.
 *
 * Produces a valid A4 PDF with headings, paragraphs, list items and simple tables using the
 * standard Helvetica fonts. Production conversion is done by Microsoft 365 (Graph
 * `GET /drives/{drive-id}/items/{item-id}/content?format=pdf`), which keeps the original layout.
 */

export type PdfBlock =
  | { type: "h1" | "h2" | "h3" | "p"; text: string }
  | { type: "li"; text: string; marker: string }
  | { type: "table"; rows: string[][] };

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 56;
const CONTENT_W = PAGE_W - MARGIN * 2;

const STYLE = {
  h1: { size: 20, bold: true, before: 6, after: 10 },
  h2: { size: 15, bold: true, before: 10, after: 6 },
  h3: { size: 12.5, bold: true, before: 8, after: 4 },
  p: { size: 10.5, bold: false, before: 0, after: 7 },
  li: { size: 10.5, bold: false, before: 0, after: 3 },
} as const;

/** WinAnsi-safe text: common typographic characters mapped, anything else replaced. */
function clean(text: string) {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/•/g, "-")
    .replace(/ /g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
}

function escape(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/** Approximate Helvetica width; good enough for wrapping. */
function width(text: string, size: number, bold: boolean) {
  let units = 0;
  for (const ch of text) {
    if ("il.,:;'|!".includes(ch)) units += 0.28;
    else if ("mwMW".includes(ch)) units += 0.83;
    else if (ch === " ") units += 0.28;
    else if (ch >= "A" && ch <= "Z") units += 0.66;
    else units += 0.54;
  }
  return units * size * (bold ? 1.05 : 1);
}

function wrap(text: string, size: number, bold: boolean, max: number): string[] {
  const words = clean(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (width(next, size, bold) <= max || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function truncate(text: string, size: number, max: number) {
  let t = clean(text);
  while (t.length > 1 && width(t, size, false) > max) t = t.slice(0, -2) + "~";
  return t;
}

export function createPdf(title: string, blocks: PdfBlock[]): Uint8Array {
  const pages: string[] = [];
  let ops: string[] = [];
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    if (ops.length) pages.push(ops.join("\n"));
    ops = [];
    y = PAGE_H - MARGIN;
  };
  const ensure = (needed: number) => {
    if (y - needed < MARGIN) newPage();
  };
  const text = (x: number, size: number, bold: boolean, value: string) => {
    ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${escape(value)}) Tj ET`);
  };

  for (const block of blocks) {
    if (block.type === "table") {
      const cols = Math.max(1, ...block.rows.map((r) => r.length));
      const colW = CONTENT_W / cols;
      const size = cols > 6 ? 7.5 : 9;
      const rowH = size + 8;
      block.rows.forEach((row, ri) => {
        ensure(rowH);
        y -= rowH;
        ops.push(`0.8 0.84 0.88 RG 0.5 w ${MARGIN} ${y.toFixed(2)} ${CONTENT_W} ${rowH} re S`);
        if (ri === 0) ops.push(`0.93 0.95 0.97 rg ${MARGIN} ${y.toFixed(2)} ${CONTENT_W} ${rowH} re f 0 0 0 rg`);
        for (let c = 0; c < cols; c++) {
          const x = MARGIN + c * colW;
          if (c > 0) ops.push(`${x.toFixed(2)} ${y.toFixed(2)} m ${x.toFixed(2)} ${(y + rowH).toFixed(2)} l S`);
          const saved = y;
          y = y + 5;
          text(x + 4, size, ri === 0, truncate(row[c] ?? "", size, colW - 8));
          y = saved;
        }
      });
      y -= 10;
      continue;
    }
    const s = STYLE[block.type];
    const indent = block.type === "li" ? 16 : 0;
    const lines = wrap(block.text, s.size, s.bold, CONTENT_W - indent);
    const lineH = s.size * 1.35;
    y -= s.before;
    lines.forEach((line, i) => {
      ensure(lineH);
      y -= lineH;
      if (block.type === "li" && i === 0) text(MARGIN, s.size, false, clean(block.marker));
      text(MARGIN + indent, s.size, s.bold, line);
    });
    y -= s.after;
  }
  newPage();
  if (!pages.length) pages.push("");

  // Assemble objects: 1 catalog, 2 pages, 3 F1, 4 F2, 5 info, then (content, page) pairs.
  const objects: string[] = [];
  const pageIds: number[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  objects[5] = `<< /Title (${escape(clean(title))}) /Producer (LOGIC ONE demo converter) >>`;
  let next = 6;
  pages.forEach((content, i) => {
    const footer = `BT /F1 8 Tf ${MARGIN} 30 Td (${escape(clean(`${title} - page ${i + 1} of ${pages.length}`))}) Tj ET`;
    const stream = `${content}\n${footer}`;
    const contentId = next++;
    const pageId = next++;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    pageIds.push(pageId);
  });
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  // All content is ASCII/Latin-1, so string length equals byte length.
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}

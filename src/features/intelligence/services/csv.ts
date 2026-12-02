import type { DatasetColumn } from "@/types/intelligence";

/** RFC 4180-style CSV parser: quoted fields, escaped quotes ("") and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

export interface CsvAnalysis {
  columns: DatasetColumn[];
  rows: (string | number | null)[][];
  errors: string[];
  warnings: string[];
}

const isNum = (v: string) => /^-?\d+(\.\d+)?$/.test(v.trim().replace(/[\s,](?=\d{3}\b)/g, ""));
const isDate = (v: string) => /^\d{4}-\d{2}(-\d{2})?/.test(v.trim()) && !Number.isNaN(new Date(v.trim()).getTime());

/** Works out column types and checks the shape. Errors block the import; warnings don't. */
export function analyseCsv(table: string[][]): CsvAnalysis {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (table.length < 2) return { columns: [], rows: [], errors: ["The file needs a header row and at least one data row."], warnings };
  const header = table[0]!.map((h) => h.trim());
  if (header.some((h) => !h)) errors.push("Every column needs a name in the header row.");
  const dupes = header.filter((h, i) => h && header.indexOf(h) !== i);
  if (dupes.length) errors.push(`Column names must be unique (repeated: ${[...new Set(dupes)].join(", ")}).`);
  const body = table.slice(1);
  const ragged = body.findIndex((r) => r.length !== header.length);
  if (ragged >= 0) errors.push(`Row ${ragged + 2} has ${body[ragged]!.length} values but the header has ${header.length}.`);
  const columns: DatasetColumn[] = header.map((name, c) => {
    const vals = body.map((r) => (r[c] ?? "").trim()).filter(Boolean);
    const type = vals.length && vals.every(isNum) ? "number" : vals.length && vals.every(isDate) ? "date" : "text";
    return { name, type };
  });
  let empty = 0;
  const rows = body.map((r) =>
    columns.map((col, c) => {
      const v = (r[c] ?? "").trim();
      if (!v) {
        empty++;
        return null;
      }
      return col.type === "number" ? Number(v.replace(/[\s,](?=\d{3}\b)/g, "")) : v;
    }),
  );
  if (empty) warnings.push(`${empty} empty ${empty === 1 ? "value" : "values"}: the quality check will flag them until they're filled.`);
  return { columns, rows, errors, warnings };
}

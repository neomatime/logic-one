"use client";

import { ArrowLeft, Bold, FileDown, Info, Italic, List, ListOrdered, Plus, Redo2, Save, Underline, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ExpandButton, useExpandable } from "@/components/common/expandable";
import { EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge, Skeleton } from "@/components/ui/display";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { Tooltip } from "@/components/ui/menus";
import { useAppMutation, useDocuments, usePermissions } from "@/hooks/use-data";
import { useQuery } from "@tanstack/react-query";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { DocumentRecord, OfficeContent, OfficeKind } from "@/types/domain";
import { latest } from "../services/document-utils";
import { blankSheet, columnName, OFFICE_APP, officeKind, sanitizeHtml } from "../services/office-content";
import { FileTypeIcon } from "./file-type-icon";

/* ------------------------------------------------------------------ Word (demo) */

type BlockStyle = "p" | "h1" | "h2" | "h3";

function ToolbarButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip content={label}>
      {/* onMouseDown keeps the text selection in the editor. */}
      <button type="button" aria-label={label} className="inline-flex size-9 items-center justify-center text-navy hover:bg-offwhite" onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
        {children}
      </button>
    </Tooltip>
  );
}

/**
 * Demo word processor: simple formatting only, sanitised on input and save. Microsoft 365
 * replaces this with Word for the web, which edits the real .docx.
 */
function WordEditor({ initialHtml, onChange, editorRef }: { initialHtml: string; onChange: () => void; editorRef: React.RefObject<HTMLDivElement | null> }) {
  const [style, setStyle] = useState<BlockStyle>("p");
  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = sanitizeHtml(initialHtml);
  }, [initialHtml, editorRef]);
  const exec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    onChange();
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1 border-b border-line bg-white px-3 py-1.5">
        <Select
          aria-label="Text style"
          className="h-9 w-40"
          value={style}
          onChange={(e) => {
            const v = e.target.value as BlockStyle;
            setStyle(v);
            exec("formatBlock", v === "p" ? "P" : v.toUpperCase());
          }}
        >
          <option value="p">Normal text</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </Select>
        <span aria-hidden className="mx-1 h-6 w-px bg-line" />
        <ToolbarButton label="Bold" onClick={() => exec("bold")}><Bold className="size-4" /></ToolbarButton>
        <ToolbarButton label="Italic" onClick={() => exec("italic")}><Italic className="size-4" /></ToolbarButton>
        <ToolbarButton label="Underline" onClick={() => exec("underline")}><Underline className="size-4" /></ToolbarButton>
        <span aria-hidden className="mx-1 h-6 w-px bg-line" />
        <ToolbarButton label="Bulleted list" onClick={() => exec("insertUnorderedList")}><List className="size-4" /></ToolbarButton>
        <ToolbarButton label="Numbered list" onClick={() => exec("insertOrderedList")}><ListOrdered className="size-4" /></ToolbarButton>
        <span aria-hidden className="mx-1 h-6 w-px bg-line" />
        <ToolbarButton label="Undo" onClick={() => exec("undo")}><Undo2 className="size-4" /></ToolbarButton>
        <ToolbarButton label="Redo" onClick={() => exec("redo")}><Redo2 className="size-4" /></ToolbarButton>
      </div>
      <div role="region" aria-label="Document page" tabIndex={0} className="flex-1 overflow-y-auto bg-offwhite px-4 py-8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal">
        <div
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-label="Document text"
          contentEditable
          suppressContentEditableWarning
          spellCheck
          onInput={onChange}
          onPaste={(e) => {
            // Pasted content is reduced to simple formatting before it reaches the document.
            e.preventDefault();
            const html = e.clipboardData.getData("text/html");
            const text = e.clipboardData.getData("text/plain");
            const safe = html ? sanitizeHtml(html) : text.split(/\n/).map((l) => l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")).join("<br>");
            document.execCommand("insertHTML", false, safe);
            onChange();
          }}
          className="l1-doc mx-auto min-h-[1000px] w-full max-w-[816px] border border-line bg-white px-[72px] py-[72px] text-[15px] leading-relaxed text-ink shadow-float outline-none focus-visible:ring-2 focus-visible:ring-teal [&_h1]:mb-3 [&_h1]:text-[26px] [&_h1]:font-semibold [&_h1]:text-navy [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:text-[19px] [&_h2]:font-semibold [&_h2]:text-navy [&_h3]:mt-4 [&_h3]:mb-1 [&_h3]:text-[16px] [&_h3]:font-semibold [&_h3]:text-navy [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-6"
        />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- Excel (demo) */

/** Demo spreadsheet: values only. Microsoft 365 replaces this with Excel for the web (formulas, formatting, sheets). */
function SheetEditor({ cells, setCells }: { cells: string[][]; setCells: (next: string[][]) => void }) {
  const [active, setActive] = useState<[number, number]>([0, 0]);
  const cols = Math.max(...cells.map((r) => r.length));
  const [ar, ac] = active;
  const update = (r: number, c: number, value: string) => setCells(cells.map((row, ri) => (ri === r ? Array.from({ length: cols }, (_, ci) => (ci === c ? value : row[ci] ?? "")) : row)));
  const focusCell = (r: number, c: number) => document.getElementById(`cell-${r}-${c}`)?.focus();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-2">
        <span className="w-14 border border-line bg-offwhite px-2 py-1.5 text-center text-sm font-medium text-navy tabular-nums" aria-label="Selected cell">{columnName(ac)}{ar + 1}</span>
        <Input aria-label={`Value of ${columnName(ac)}${ar + 1}`} className="h-9 min-w-56 flex-1" value={cells[ar]?.[ac] ?? ""} onChange={(e) => update(ar, ac, e.target.value)} />
        <Button size="sm" variant="secondary" onClick={() => setCells([...cells, Array.from({ length: cols }, () => "")])}><Plus /> Row</Button>
        <Button size="sm" variant="secondary" onClick={() => setCells(cells.map((r) => [...r, ""]))}><Plus /> Column</Button>
      </div>
      <div className="flex-1 overflow-auto bg-white">
        <table className="border-collapse text-sm" aria-label="Spreadsheet">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-20 w-12 border border-line bg-offwhite" aria-label="Row numbers" />
              {Array.from({ length: cols }, (_, c) => (
                <th key={c} scope="col" className={cn("sticky top-0 z-10 min-w-36 border border-line bg-offwhite px-2 py-1 text-xs font-medium text-slate", c === ac && "bg-mist text-teal-strong")}>{columnName(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, r) => (
              <tr key={r}>
                <th scope="row" className={cn("sticky left-0 z-10 border border-line bg-offwhite px-2 text-xs font-medium text-slate tabular-nums", r === ar && "bg-mist text-teal-strong")}>{r + 1}</th>
                {Array.from({ length: cols }, (_, c) => (
                  <td key={c} className={cn("border border-line p-0", r === ar && c === ac && "outline-2 -outline-offset-2 outline-teal")}>
                    <input
                      id={`cell-${r}-${c}`}
                      aria-label={`${columnName(c)}${r + 1}`}
                      className={cn("h-8 w-full min-w-36 bg-transparent px-2 text-ink outline-none", r === 0 && "font-semibold text-navy")}
                      value={row[c] ?? ""}
                      onFocus={() => setActive([r, c])}
                      onChange={(e) => update(r, c, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); focusCell(Math.min(r + 1, cells.length - 1), c); }
                        else if (e.key === "ArrowUp") { e.preventDefault(); focusCell(Math.max(r - 1, 0), c); }
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- Microsoft 365 */

/** Word or Excel for the web, embedded from SharePoint. Office saves changes itself. */
function OfficeFrame({ url, kind, name }: { url: string; kind: OfficeKind; name: string }) {
  return <iframe src={url} title={`${name} in ${OFFICE_APP[kind]} for the web`} className="min-h-0 w-full flex-1 border-0 bg-white" allow="clipboard-read; clipboard-write" />;
}

/* -------------------------------------------------------------------- page */

function SaveDialog({ onSave, onOpenChange, pending }: { onSave: (note: string) => void; onOpenChange: (o: boolean) => void; pending: boolean }) {
  const [note, setNote] = useState("");
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <form onSubmit={(e) => { e.preventDefault(); onSave(note); }}>
          <DialogHeader title="Save as a new version" description="The previous version stays in the version history." />
          <DialogBody>
            <FormField label="What changed? (optional)" htmlFor="ver-note"><Input id="ver-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Updated responsibilities" /></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={pending}><Save /> Save version</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditorWorkspace({ doc }: { doc: DocumentRecord }) {
  const router = useRouter();
  const session = useQuery({ queryKey: ["documents", "office-session", doc.id, latest(doc)?.version], queryFn: () => repositories.office.openForEditing(doc.id) });
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [dirty, setDirty] = useState(false);
  const [cells, setCellsState] = useState<string[][] | null>(null);
  const [saving, setSaving] = useState(false);
  const folderHref = doc.folderId ? `/documents/${doc.folderId}` : "/documents";
  // Window mode keeps the Save dialog, menus and tooltips visible while expanded.
  const { attach: attachView, expanded: viewExpanded, toggle: toggleView, expandedClassName: viewExpandedClass } = useExpandable({ mode: "window" });

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const s = session.data;
  const sheet = cells ?? (s?.mode === "demo" && s.content.kind === "excel" ? s.content.cells : blankSheet());
  const setCells = (next: string[][]) => { setCellsState(next); setDirty(true); };

  const currentContent = (): OfficeContent | null => {
    if (!s || s.mode !== "demo") return null;
    return s.kind === "word" ? { kind: "word", html: editorRef.current?.innerHTML ?? "" } : { kind: "excel", cells: sheet };
  };

  const save = useAppMutation({
    mutationFn: (note: string) => repositories.office.saveEdit(doc.id, currentContent()!, note),
    invalidate: ["documents"],
    success: (d) => `Saved as version ${latest(d)?.version}`,
    onSuccess: () => { setDirty(false); setCellsState(null); setSaving(false); },
  });
  const convert = useAppMutation({
    mutationFn: () => repositories.office.convertToPdf(doc.id),
    invalidate: ["documents"],
    success: (pdf) => `${pdf.name} created`,
    onSuccess: (pdf) => router.push(`${folderHref}?doc=${pdf.id}`),
  });

  if (session.isPending) return <div className="space-y-3 p-6" role="status" aria-label="Loading"><Skeleton className="h-10" /><Skeleton className="h-[60vh]" /></div>;
  if (session.isError || !s) return <EmptyState title="This document can't be opened for editing" description={session.error instanceof Error ? session.error.message : "Please try again."} action={<Button asChild variant="secondary"><Link href={folderHref}>Back to Documents</Link></Button>} />;

  const app = OFFICE_APP[s.kind];
  return (
    <div ref={attachView} className={cn("flex flex-col border border-line bg-white", viewExpanded ? "h-dvh border-0" : "h-[calc(100dvh-140px)] min-h-[560px]", viewExpandedClass)}>
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <Link href={folderHref} className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-navy" aria-label="Back to Documents"><ArrowLeft className="size-4" /> Documents</Link>
        <span aria-hidden className="h-6 w-px bg-line" />
        <FileTypeIcon name={doc.name} />
        <div className="min-w-0">
          <h1 className="truncate text-[17px] text-navy">{doc.name}</h1>
          <p className="text-xs text-slate">Version {s.version}{dirty ? " · Unsaved changes" : ""}</p>
        </div>
        <Badge tone={s.mode === "microsoft365" ? "teal" : "info"}>{s.mode === "microsoft365" ? `${app} for the web` : `${app} demo editor`}</Badge>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ExpandButton expanded={viewExpanded} onToggle={toggleView} label="editor" variant="ghost" />
          <Button variant="secondary" size="sm" pending={convert.isPending} disabled={dirty} title={dirty ? "Save your changes before converting" : undefined} onClick={() => convert.mutate()}><FileDown /> Convert to PDF</Button>
          {s.mode === "demo" ? (
            <>
              <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => { setDirty(false); setCellsState(null); void session.refetch(); if (editorRef.current && s.content.kind === "word") editorRef.current.innerHTML = sanitizeHtml(s.content.html); }}>Discard changes</Button>
              <Button size="sm" disabled={!dirty} onClick={() => setSaving(true)}><Save /> Save version</Button>
            </>
          ) : null}
        </div>
      </header>
      {s.mode === "demo" ? (
        <p className="flex items-start gap-2 border-b border-line bg-info-bg px-4 py-2 text-xs text-info-fg">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Demo mode: Microsoft 365 is not connected, so this editor works on a demo copy and keeps simple formatting only. When Microsoft 365 is connected, the real {app} file opens here in {app} for the web.
        </p>
      ) : null}
      {s.mode === "microsoft365" ? (
        <OfficeFrame url={s.editUrl} kind={s.kind} name={doc.name} />
      ) : s.content.kind === "word" ? (
        <WordEditor initialHtml={s.content.html} onChange={() => setDirty(true)} editorRef={editorRef} />
      ) : (
        <SheetEditor cells={sheet} setCells={setCells} />
      )}
      {saving ? <SaveDialog pending={save.isPending} onOpenChange={setSaving} onSave={(note) => save.mutate(note)} /> : null}
    </div>
  );
}

export function OfficeEditorPage({ documentId }: { documentId: string }) {
  const documents = useDocuments();
  const { can, loading } = usePermissions();
  if (documents.isPending || loading) return <div className="space-y-3" role="status" aria-label="Loading"><Skeleton className="h-12" /><Skeleton className="h-[60vh]" /></div>;
  const doc = documents.data?.find((d) => d.id === documentId && !d.deletedAt);
  const version = doc ? latest(doc) : undefined;
  if (!doc || !version) return <EmptyState title="Document not found" description="It may have been moved to the Recycle Bin." action={<Button asChild variant="secondary"><Link href="/documents">Back to Documents</Link></Button>} />;
  if (!officeKind(version.fileName)) return <EmptyState title="This file type can't be edited here" description="Word and Excel documents can be edited in LOGIC ONE." action={<Button asChild variant="secondary"><Link href="/documents">Back to Documents</Link></Button>} />;
  if (!can("documents.manage")) return <EmptyState title="Editing needs document permissions" description="Ask a document administrator for access. You can still preview and download documents." action={<Button asChild variant="secondary"><Link href="/documents">Back to Documents</Link></Button>} />;
  return <EditorWorkspace key={`${doc.id}-${version.version}`} doc={doc} />;
}

"use client";

import { isWithinInterval } from "date-fns";
import { AlertOctagon, CheckCircle2, Download, History, MessageSquarePlus, NotebookPen, Trophy } from "lucide-react";
import { useState } from "react";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, ListSkeleton, NoResults, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Input, Select } from "@/components/ui/form-controls";
import { useWorkAchievements, useWorkEntries, useWorkItems, useWorkLinks } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { downloadTextFile, toCsv } from "@/lib/utils";
import type { WorkAchievement, WorkEntry, WorkItem, WorkRecordType } from "@/types/domain";
import { useLockedIds } from "../hooks/use-work";
import { ENTRY_CATEGORY_LABEL, periodRange, type HistoryPeriod } from "../services/work-logic";
import { CorrectionDialog, objectiveTitle, RecordMeta, RevisionsDialog, useLinkableObjectives } from "./kpi-link-dialog";

type Kind = "completed" | "entry" | "achievement" | "blocker";
interface Row {
  key: string;
  kind: Kind;
  recordType: WorkRecordType;
  date: string;
  title: string;
  detail: string;
  label: string;
  record: WorkItem | WorkEntry | WorkAchievement;
}

const ICON = { completed: CheckCircle2, entry: NotebookPen, achievement: Trophy, blocker: AlertOctagon };

function buildRows(items: WorkItem[], entries: WorkEntry[], achievements: WorkAchievement[]): Row[] {
  return [
    ...items.filter((t) => t.status === "completed" && t.completedAt).map((t) => ({ key: `t-${t.id}`, kind: "completed" as const, recordType: "task" as const, date: t.completedAt!, title: t.title, detail: t.description, label: "Completed task", record: t })),
    ...items.filter((t) => t.blocker).map((t) => ({ key: `b-${t.id}`, kind: "blocker" as const, recordType: "task" as const, date: t.plannedDate, title: t.title, detail: t.blocker ?? "", label: t.status === "blocked" ? "Blocker (open)" : "Blocker (resolved)", record: t })),
    ...entries.map((e) => ({ key: `e-${e.id}`, kind: (e.category === "escalation" || e.category === "challenge" ? "blocker" : "entry") as Kind, recordType: "entry" as const, date: e.date, title: e.title, detail: e.description, label: ENTRY_CATEGORY_LABEL[e.category], record: e })),
    ...achievements.map((a) => ({ key: `a-${a.id}`, kind: "achievement" as const, recordType: "achievement" as const, date: a.date, title: a.title, detail: `${a.description} Impact: ${a.impact}`, label: "Achievement", record: a })),
  ];
}

export function WorkHistory() {
  const items = useWorkItems();
  const entries = useWorkEntries();
  const achievements = useWorkAchievements();
  const links = useWorkLinks();
  const locked = useLockedIds();
  const { all } = useLinkableObjectives();
  const [period, setPeriod] = useState<HistoryPeriod>("quarter");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState<"" | Kind>("");
  const [objectiveId, setObjectiveId] = useState("");
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<Row["record"] | null>(null);
  const [correction, setCorrection] = useState<{ recordType: WorkRecordType; recordId: string; title: string } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
        <SearchField className="xl:w-72" value={query} onChange={setQuery} label="Search work history" placeholder="Search work history..." />
        <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-5">
          <Select aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value as HistoryPeriod)}>
            <option value="week">This week</option><option value="month">This month</option><option value="quarter">This quarter</option><option value="year">This year</option><option value="custom">Custom range</option>
          </Select>
          {period === "custom" ? (
            <>
              <Input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <Input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </>
          ) : null}
          <Select aria-label="Record type" value={kind} onChange={(e) => setKind(e.target.value as Kind | "")}><option value="">All records</option><option value="completed">Completed tasks</option><option value="entry">Work log</option><option value="achievement">Achievements</option><option value="blocker">Blockers & escalations</option></Select>
          <Select aria-label="KPI objective" value={objectiveId} onChange={(e) => setObjectiveId(e.target.value)}>
            <option value="">All KPIs</option>
            {Array.from(new Set((links.data ?? []).map((l) => l.objectiveId))).map((id) => <option key={id} value={id}>{objectiveTitle(all, id)}</option>)}
          </Select>
        </div>
      </div>
      <QueryBoundary queries={[items, entries, achievements, links]} skeleton={<ListSkeleton rows={6} className="border border-line p-5" />}>
        {() => {
          const range = periodRange(period, new Date(), { from, to });
          const objectivesFor = (id: string) => (links.data ?? []).filter((l) => l.recordId === id).map((l) => l.objectiveId);
          const rows = buildRows(items.data!.filter((t) => !t.personal), entries.data!, achievements.data!)
            .filter((r) => isWithinInterval(new Date(r.date), range) && (!kind || r.kind === kind) && (!objectiveId || objectivesFor(r.record.id).includes(objectiveId)) && (!query || `${r.title} ${r.detail}`.toLowerCase().includes(query.toLowerCase())))
            .sort((a, b) => b.date.localeCompare(a.date));
          const exportCsv = () =>
            downloadTextFile(
              `my-work-history-${formatDate(new Date(), "yyyy-MM-dd")}.csv`,
              toCsv(rows.map((r) => ({ Date: formatDate(r.date, "yyyy-MM-dd"), Type: r.label, Title: r.title, Detail: r.detail, KPIs: objectivesFor(r.record.id).map((id) => objectiveTitle(all, id)).join("; "), Created: r.record.createdAt, Revisions: r.record.revisions.length, Corrections: r.record.corrections.map((c) => c.text).join(" | ") }))),
            );
          return (
            <section aria-label="Work history" className="border border-line bg-white">
              <header className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="text-sm text-slate">{rows.length} record{rows.length === 1 ? "" : "s"} · {formatDate(range.start)} – {formatDate(range.end)}</p>
                <Button size="sm" variant="secondary" disabled={!rows.length} onClick={exportCsv}><Download /> Export</Button>
              </header>
              {rows.length === 0 ? (
                kind || objectiveId || query ? <NoResults onReset={() => { setKind(""); setObjectiveId(""); setQuery(""); }} /> : <EmptyState icon={History} title="No work records in this period" description="Try a longer period, or start logging work and achievements." />
              ) : (
                <ol className="relative">
                  {rows.map((r) => {
                    const Icon = ICON[r.kind];
                    const isLocked = locked.has(r.record.id);
                    return (
                      <li key={r.key} className="flex gap-4 border-b border-line px-4 py-3.5 last:border-b-0">
                        <span className="flex size-9 shrink-0 items-center justify-center bg-mist"><Icon className="size-4 text-teal-strong" aria-hidden /></span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-[15px] text-navy">{r.title} <Badge tone={r.kind === "blocker" ? "amber" : r.kind === "achievement" ? "teal" : "neutral"}>{r.label}</Badge></p>
                          {r.detail ? <p className="mt-0.5 text-[13px] text-graphite">{r.detail}</p> : null}
                          {r.record.corrections.map((c) => <p key={c.id} className="mt-1 border-l-[3px] border-teal pl-2 text-xs text-graphite">Correction ({formatDateTime(c.at)}): {c.text}</p>)}
                          <RecordMeta recordId={r.record.id} locked={isLocked} />
                          <p className="mt-1 text-[11px] text-slate">{formatDate(r.date, "EEE dd MMM yyyy")} · created {formatDateTime(r.record.createdAt)}{r.record.revisions.length ? ` · ${r.record.revisions.length} revision(s)` : ""}</p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button size="icon-sm" variant="ghost" aria-label={`History of ${r.title}`} onClick={() => setHistory(r.record)}><History /></Button>
                          <Button size="icon-sm" variant="ghost" aria-label={`Add correction to ${r.title}`} onClick={() => setCorrection({ recordType: r.recordType, recordId: r.record.id, title: r.title })}><MessageSquarePlus /></Button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          );
        }}
      </QueryBoundary>
      <RevisionsDialog record={history ? { title: "title" in history ? history.title : "", createdAt: history.createdAt, revisions: history.revisions, corrections: history.corrections } : null} onOpenChange={(o) => !o && setHistory(null)} />
      <CorrectionDialog target={correction} onOpenChange={(o) => !o && setCorrection(null)} />
    </div>
  );
}

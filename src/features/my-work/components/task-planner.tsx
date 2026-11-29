"use client";

import { CalendarCheck2, CornerDownLeft, Plus, Redo2 } from "lucide-react";
import { useState } from "react";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { EmptyState, ListSkeleton, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { useAppMutation, useWorkItems } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { TaskStatus, WorkItem } from "@/types/domain";
import { overdueUnfinished, tasksInView, TASK_STATUS_LABEL, viewRange, type PlannerView } from "../services/work-logic";
import { TaskFormDialog } from "./task-form";
import { TaskList } from "./task-list";

const ORDER: Record<TaskStatus, number> = { blocked: 0, "in-progress": 1, "not-started": 2, completed: 3, cancelled: 4 };
const PRIORITY: Record<WorkItem["priority"], number> = { high: 0, medium: 1, low: 2 };

function sortTasks(list: WorkItem[]) {
  return [...list].sort((a, b) => ORDER[a.status] - ORDER[b.status] || PRIORITY[a.priority] - PRIORITY[b.priority] || a.plannedDate.localeCompare(b.plannedDate));
}

export function TaskPlanner() {
  const items = useWorkItems();
  const [view, setView] = useState<PlannerView>("today");
  const [status, setStatus] = useState<"" | TaskStatus>("");
  const [quick, setQuick] = useState("");
  const [creating, setCreating] = useState(false);

  const quickAdd = useAppMutation({
    mutationFn: (title: string) =>
      repositories.work.createItem({ title, description: "", priority: "medium", status: "not-started", plannedDate: new Date(new Date().setHours(9, 0, 0, 0)).toISOString(), dueDate: null, blocker: null, personal: false }),
    invalidate: ["work"],
    success: (t) => `Added “${t.title}” to today`,
    onSuccess: () => setQuick(""),
  });
  const carry = useAppMutation({
    mutationFn: (ids: string[]) => repositories.work.carryForward(ids, new Date(new Date().setHours(9, 0, 0, 0)).toISOString()),
    invalidate: ["work"],
    success: (moved) => `${moved.length} task${moved.length === 1 ? "" : "s"} carried forward to today`,
  });

  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (quick.trim().length >= 2) quickAdd.mutate(quick.trim());
        }}
      >
        <label htmlFor="quick-add" className="sr-only">Quick add a task for today</label>
        <div className="relative flex-1">
          <Plus className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-teal" aria-hidden />
          <input
            id="quick-add"
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            placeholder="Add a task for today and press Enter"
            className="h-12 w-full border border-line bg-white pr-12 pl-10 text-[15px] text-graphite placeholder:text-steel transition-colors hover:border-steel focus-visible:border-teal focus-visible:ring-2 focus-visible:ring-teal/25 focus-visible:outline-none"
          />
          <CornerDownLeft className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-steel" aria-hidden />
        </div>
        <Button type="submit" className="h-12" disabled={quick.trim().length < 2} pending={quickAdd.isPending}>Add</Button>
        <Button type="button" variant="secondary" className="h-12" onClick={() => setCreating(true)}>Detailed task</Button>
      </form>

      <QueryBoundary queries={[items]} skeleton={<ListSkeleton rows={5} className="border border-line p-5" />}>
        {() => {
          const all = items.data!;
          const range = viewRange(view);
          const inView = tasksInView(all, view).filter((t) => !status || t.status === status);
          const overdue = overdueUnfinished(all);
          const counts = (v: PlannerView) => tasksInView(all, v).filter((t) => t.status !== "completed" && t.status !== "cancelled").length;
          const groups =
            view === "today"
              ? [{ label: null as string | null, tasks: sortTasks(inView) }]
              : Array.from(new Set(sortTasks(inView).map((t) => formatDate(t.plannedDate, "yyyy-MM-dd"))))
                  .sort()
                  .map((day) => ({ label: formatDate(day, view === "week" ? "EEEE, dd MMM" : "EEE dd MMM"), tasks: sortTasks(inView.filter((t) => formatDate(t.plannedDate, "yyyy-MM-dd") === day)) }));
          return (
            <>
              {overdue.length ? (
                <div className="flex flex-col gap-3 border border-amber-fg/40 bg-amber-bg/50 px-4 py-3 sm:flex-row sm:items-center" role="status">
                  <Redo2 className="size-5 text-amber-fg" aria-hidden />
                  <p className="flex-1 text-sm text-amber-fg">{overdue.length} unfinished task{overdue.length === 1 ? "" : "s"} from earlier days.</p>
                  <Button size="sm" variant="secondary" pending={carry.isPending} onClick={() => carry.mutate(overdue.map((t) => t.id))}>Carry forward to today</Button>
                </div>
              ) : null}
              <div className="flex flex-col gap-3 border-b border-line sm:flex-row sm:items-end sm:justify-between">
                <AnimatedTabs
                  label="Planner view"
                  items={[
                    { label: "Today", value: "today", count: counts("today") },
                    { label: "This Week", value: "week", count: counts("week") },
                    { label: "This Month", value: "month", count: counts("month") },
                  ]}
                  active={view}
                  onChange={(v) => setView(v as PlannerView)}
                />
                <div className="flex items-center gap-3 pb-3">
                  <span className="text-xs text-slate">{formatDate(range.start, "dd MMM")}{view !== "today" ? ` – ${formatDate(range.end, "dd MMM")}` : ""}</span>
                  <Select aria-label="Filter tasks by status" className="w-40" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus | "")}>
                    <option value="">All statuses</option>
                    {Object.entries(TASK_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                </div>
              </div>
              <section aria-label="Tasks" className="border border-line bg-white">
                {inView.length === 0 ? (
                  <EmptyState
                    icon={CalendarCheck2}
                    title={status ? "No tasks with this status" : view === "today" ? "Nothing planned for today" : "Nothing planned in this period"}
                    description="Use the quick-add box to plan your day. Tasks appear in Today, This Week and This Month by date — never duplicated."
                    action={status ? <Button size="sm" variant="secondary" onClick={() => setStatus("")}>Clear filter</Button> : undefined}
                  />
                ) : (
                  groups.map((g) => (
                    <div key={g.label ?? "today"}>
                      {g.label ? (
                        <h3 className="flex items-center gap-2 border-b border-line bg-offwhite px-4 py-2 text-xs font-medium tracking-wider text-slate uppercase">
                          {g.label} <Badge className="h-5 text-[11px]">{g.tasks.length}</Badge>
                        </h3>
                      ) : null}
                      <TaskList tasks={g.tasks} />
                    </div>
                  ))
                )}
              </section>
            </>
          );
        }}
      </QueryBoundary>
      {creating ? <TaskFormDialog open onOpenChange={setCreating} /> : null}
    </div>
  );
}

"use client";

import { BookOpen, Briefcase, Box, GraduationCap, LayoutGrid, Layers, List, PlayCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SearchField } from "@/components/common/search-field";
import { StatusBadge } from "@/components/common/section";
import { NoResults, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { useCourses, usePermissions } from "@/hooks/use-data";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import type { Course, LearningCollection } from "@/types/domain";
import { courseDuration, formatDuration } from "../services/selectors";
import { COLLECTION_LABELS, CourseDialog } from "./course-dialogs";
import { CourseCover } from "./course-cover";
import { LearningShell } from "./learning-shell";

const SECTIONS: { key: LearningCollection; description: string; icon: typeof Layers }[] = [
  { key: "products", description: "Learn how to use and get the most from our platforms.", icon: Layers },
  { key: "commercial", description: "Understand our retainer models, scope, delivery and client experience.", icon: Briefcase },
  { key: "services", description: "Learn about our core consulting and creative service offerings.", icon: Box },
  { key: "foundations", description: "Essential learning for all LOGIC ONE users.", icon: GraduationCap },
];

function CourseTile({ course, compact }: { course: Course; compact: boolean }) {
  const modules = course.modules.length;
  return (
    <Link href={`/learning/library/${course.id}`} className="group flex h-full border border-line bg-white transition-colors duration-200 hover:border-teal">
      {!compact ? <CourseCover seed={course.coverSeed} className="w-[38%] shrink-0" /> : null}
      <span className="flex min-w-0 flex-1 flex-col p-4">
        <span className="flex items-start justify-between gap-2">
          <span className="text-[15px] font-medium text-navy group-hover:text-teal-strong">{course.title}</span>
          {course.status !== "published" ? <StatusBadge status={course.status} /> : null}
        </span>
        <span className="mt-1 line-clamp-2 text-[13px] text-slate">{course.summary}</span>
        <span className="mt-auto flex items-center gap-2 pt-3 text-xs text-graphite">
          <BookOpen className="size-3.5" aria-hidden /> {modules} module{modules === 1 ? "" : "s"}
          <span className="text-line">|</span> {formatDuration(courseDuration(course))}
          <PlayCircle className="ml-auto size-6 text-teal" strokeWidth={1.4} aria-hidden />
        </span>
      </span>
    </Link>
  );
}

export function LearningLibrary() {
  const courses = useCourses();
  const { can } = usePermissions();
  const author = can("learning.author");
  const layout = useUiStore((s) => s.libraryView);
  const setLayout = useUiStore((s) => s.setLibraryView);
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState<"" | LearningCollection>("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState(author ? "" : "published");
  const [expanded, setExpanded] = useState<Set<LearningCollection>>(new Set());
  const [creating, setCreating] = useState(false);

  const reset = () => {
    setQuery("");
    setCollection("");
    setLevel("");
    setStatus(author ? "" : "published");
  };

  return (
    <LearningShell
      title="Learning Library"
      description="All LOGIC ONE learning content in one place — products, commercial offerings, services and core enablement."
      actions={
        author ? (
          <Button onClick={() => setCreating(true)}>
            <Plus /> New Course
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3 lg:flex-row">
        <SearchField className="flex-1" value={query} onChange={setQuery} label="Search the learning library" placeholder="Search the learning library..." />
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Select aria-label="Filter by category" value={collection} onChange={(e) => setCollection(e.target.value as LearningCollection | "")} className="sm:w-48">
            <option value="">All Categories</option>
            {Object.entries(COLLECTION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Select aria-label="Filter by level" value={level} onChange={(e) => setLevel(e.target.value)} className="sm:w-40">
            <option value="">All Levels</option>
            <option>Foundation</option>
            <option>Intermediate</option>
            <option>Advanced</option>
          </Select>
          {author ? (
            <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
              <option value="">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </Select>
          ) : null}
          <div className="flex border border-line" role="group" aria-label="Layout">
            <button type="button" aria-label="Grid view" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")} className={cn("p-2.5", layout === "grid" ? "bg-mist text-teal-strong" : "text-slate")}>
              <LayoutGrid className="size-4" />
            </button>
            <button type="button" aria-label="List view" aria-pressed={layout === "list"} onClick={() => setLayout("list")} className={cn("p-2.5", layout === "list" ? "bg-mist text-teal-strong" : "text-slate")}>
              <List className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <QueryBoundary
        queries={[courses]}
        skeleton={
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-[104px]" />
            ))}
          </div>
        }
      >
        {() => {
          const q = query.trim().toLowerCase();
          const visible = courses.data!.filter(
            (c) =>
              (author || c.status === "published") &&
              (!status || c.status === status) &&
              (!collection || c.collection === collection) &&
              (!level || c.level === level) &&
              (!q || c.title.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q) || c.tags.some((t) => t.toLowerCase().includes(q))),
          );
          if (visible.length === 0) return <div className="border border-line bg-white"><NoResults onReset={reset} /></div>;
          return (
            <div className="space-y-7">
              {SECTIONS.filter((s) => visible.some((c) => c.collection === s.key)).map(({ key, description, icon: Icon }) => {
                const list = visible.filter((c) => c.collection === key);
                const open = expanded.has(key) || !!q || !!collection;
                const shown = open ? list : list.slice(0, 4);
                return (
                  <section key={key} aria-label={COLLECTION_LABELS[key]}>
                    <header className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                      <Icon className="size-7 text-navy" strokeWidth={1.3} aria-hidden />
                      <h2 className="text-[22px] font-normal text-navy">{COLLECTION_LABELS[key]}</h2>
                      <p className="text-sm text-slate">{description}</p>
                      {list.length > 4 && !q && !collection ? (
                        <button
                          type="button"
                          className="ml-auto text-sm font-medium text-teal-strong hover:text-navy"
                          onClick={() => setExpanded((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; })}
                          aria-expanded={open}
                        >
                          {open ? "Show less" : `View All (${list.length}) →`}
                        </button>
                      ) : null}
                    </header>
                    <ul className={layout === "grid" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-4" : "grid gap-2"}>
                      {shown.map((c) => (
                        <li key={c.id} className={layout === "grid" ? "h-[112px]" : undefined}>
                          <CourseTile course={c} compact={layout === "list"} />
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          );
        }}
      </QueryBoundary>
      <CourseDialog open={creating} onOpenChange={setCreating} />
    </LearningShell>
  );
}

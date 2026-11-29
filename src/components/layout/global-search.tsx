"use client";

import { FileText, PlayCircle, Search, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCourses, useDocuments, usePolicies } from "@/hooks/use-data";
import { cn } from "@/lib/utils";

interface Result {
  id: string;
  label: string;
  meta: string;
  href: string;
  group: "Documents" | "Learning" | "Policies";
}

const ICONS = { Documents: FileText, Learning: PlayCircle, Policies: ShieldCheck };

/** Searches documents, learning and policies across the platform. Press "/" to focus. */
export function GlobalSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const documents = useDocuments();
  const courses = useCourses();
  const policies = usePolicies();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && !target.isContentEditable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const docs = (documents.data ?? [])
      .filter((d) => !d.deletedAt && d.name.toLowerCase().includes(q))
      .slice(0, 5)
      .map((d) => ({ id: d.id, label: d.name, meta: `${d.category} · ${d.ownerTeam}`, href: d.folderId ? `/documents/${d.folderId}?doc=${d.id}` : `/documents?doc=${d.id}`, group: "Documents" as const }));
    const learn = (courses.data ?? [])
      .filter((c) => c.status === "published" && (c.title.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q)))
      .slice(0, 5)
      .map((c) => ({ id: c.id, label: c.title, meta: c.summary, href: `/learning/library/${c.id}`, group: "Learning" as const }));
    const pols = (policies.data ?? [])
      .filter((p) => p.status !== "archived" && (p.title.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)))
      .slice(0, 5)
      .map((p) => ({ id: p.id, label: p.title, meta: `${p.code} · ${p.domain}`, href: `/compliance/policies?policy=${p.id}`, group: "Policies" as const }));
    return [...docs, ...learn, ...pols];
  }, [query, documents.data, courses.data, policies.data]);

  const go = (result: Result) => {
    setOpen(false);
    setQuery("");
    router.push(result.href);
  };

  const showPanel = open && query.trim().length >= 2;

  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-navy" aria-hidden />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="Search documents, learning and policies"
        placeholder="Search for documents, learning, policies and more..."
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setHighlight(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlight((h) => Math.min(h + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlight((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter" && results[highlight]) {
            e.preventDefault();
            go(results[highlight]);
          } else if (e.key === "Escape") {
            setOpen(false);
            inputRef.current?.blur();
          }
        }}
        className="h-12 w-full border border-line bg-white pr-4 pl-12 text-sm text-graphite placeholder:text-slate transition-colors hover:border-steel focus-visible:border-teal focus-visible:ring-2 focus-visible:ring-teal/20 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {showPanel ? (
        <div id={listId} role="listbox" aria-label="Search results" className="l1-menu absolute top-[calc(100%+6px)] right-0 left-0 z-50 max-h-[420px] overflow-y-auto border border-line bg-white py-2 shadow-pop">
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate">No documents, courses or policies match “{query.trim()}”.</p>
          ) : (
            results.map((result, index) => {
              const Icon = ICONS[result.group];
              const first = index === 0 || results[index - 1]?.group !== result.group;
              return (
                <div key={`${result.group}-${result.id}`}>
                  {first ? <p className="px-4 pt-2 pb-1 text-[11px] font-medium tracking-wider text-steel uppercase">{result.group}</p> : null}
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === highlight}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(result)}
                    onMouseEnter={() => setHighlight(index)}
                    className={cn("flex w-full items-center gap-3 px-4 py-2 text-left", index === highlight && "bg-offwhite")}
                  >
                    <Icon className="size-4 shrink-0 text-teal" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-navy">{result.label}</span>
                      <span className="block truncate text-xs text-slate">{result.meta}</span>
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}

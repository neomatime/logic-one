"use client";

import { FileText, Gauge, Lightbulb, Search, ShieldAlert, Table2 } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { AccountMenu } from "@/components/explore/experience-switcher";
import { AppSwitcher, HelpButton, Notifications } from "@/components/layout/app-header";
import { LogicOneLogo } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Skeleton } from "@/components/ui/display";
import { useDashboards, useDatasets, useInsights, useReports } from "@/features/intelligence/hooks";
import { usePermissions } from "@/hooks/use-data";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";

export const HUB_TABS = [
  { label: "Overview", href: "/intelligence" },
  { label: "Dashboards", href: "/intelligence/dashboards" },
  { label: "Reports", href: "/intelligence/reports" },
  { label: "Data Library", href: "/intelligence/data" },
  { label: "Business Insights", href: "/intelligence/insights" },
  { label: "Data Sources", href: "/intelligence/sources" },
  { label: "Scheduled Reports", href: "/intelligence/schedules" },
];

function useHydrated() {
  return useSyncExternalStore(
    (cb) => useSessionStore.persist.onFinishHydration(cb),
    () => useSessionStore.persist.hasHydrated(),
    () => false,
  );
}

/** Horizontal section navigation. Overview is active only on its own page. */
function HubNav() {
  const pathname = usePathname();
  const layoutId = useId();
  const isActive = (href: string) => (href === "/intelligence" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Intelligence Hub" className="-mb-px overflow-x-auto px-4 [scrollbar-width:none] md:px-8 lg:px-11 [&::-webkit-scrollbar]:hidden">
      <ul className="flex min-w-max items-end gap-1">
        {HUB_TABS.map((t) => {
          const selected = isActive(t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={selected ? "page" : undefined} className={cn("relative flex h-12 items-center px-4 text-[15px] whitespace-nowrap transition-colors", selected ? "font-medium text-teal-strong" : "text-graphite hover:text-navy")}>
                {t.label}
                {selected ? <motion.span layoutId={layoutId} className="absolute inset-x-2 -bottom-px h-[3px] bg-teal" transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Searches only what the viewer may see: the lists are already filtered by the data layer. */
function HubSearch({ className }: { className?: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const router = useRouter();
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const dashboards = useDashboards();
  const reports = useReports();
  const datasets = useDatasets();
  const insights = useInsights();
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    const hit = (s: string) => s.toLowerCase().includes(term);
    return [
      ...(dashboards.data ?? []).filter((d) => hit(`${d.title} ${d.description}`)).map((d) => ({ id: d.id, label: d.title, kind: "Dashboard", icon: Gauge, href: `/intelligence/dashboards/${d.id}` })),
      ...(reports.data ?? []).filter((r) => hit(`${r.title} ${r.description} ${r.period}`)).map((r) => ({ id: r.id, label: `${r.title} · ${r.period}`, kind: "Report", icon: FileText, href: `/intelligence/reports/${r.id}` })),
      ...(datasets.data ?? []).filter((d) => hit(`${d.name} ${d.description}`)).map((d) => ({ id: d.id, label: d.name, kind: "Dataset", icon: Table2, href: `/intelligence/data/${d.id}` })),
      ...(insights.data ?? []).filter((i) => hit(`${i.title} ${i.whatHappened}`)).map((i) => ({ id: i.id, label: i.title, kind: "Insight", icon: Lightbulb, href: `/intelligence/insights/${i.id}` })),
    ].slice(0, 8);
  }, [q, dashboards.data, reports.data, datasets.data, insights.data]);
  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };
  return (
    <div ref={box} className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-slate" aria-hidden />
      <input
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="Search the Intelligence Hub"
        placeholder="Search for reports, dashboards, datasets and insights..."
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          }
          if (e.key === "Enter" && results[active]) go(results[active].href);
          if (e.key === "Escape") setOpen(false);
        }}
        className="h-12 w-full border border-line bg-white pr-4 pl-11 text-[15px] text-graphite placeholder:text-slate focus-visible:border-teal focus-visible:ring-2 focus-visible:ring-teal/25 focus-visible:outline-none"
      />
      {open && q.trim().length >= 2 ? (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-50 mt-1 max-h-96 overflow-auto border border-line bg-white shadow-pop">
          {results.length ? (
            results.map((r, i) => (
              <li key={`${r.kind}-${r.id}`} role="option" aria-selected={i === active}>
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(r.href)} className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm", i === active ? "bg-mist-soft" : "")}>
                  <r.icon className="size-4 shrink-0 text-teal-strong" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-navy">{r.label}</span>
                  <span className="text-xs text-slate">{r.kind}</span>
                </button>
              </li>
            ))
          ) : (
            <li className="px-4 py-3 text-sm text-slate">No matches you have access to.</li>
          )}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Intelligence Hub: a separate full-width workspace (like Explore Organisation) with
 * horizontal navigation and no sidebar. Sign-in and permissions are shared with LOGIC ONE.
 */
export function HubLayout({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const userId = useSessionStore((s) => s.userId);
  const router = useRouter();
  const permissions = usePermissions();
  useEffect(() => {
    if (hydrated && !userId) router.replace("/");
  }, [hydrated, userId, router]);

  if (hydrated && userId && !permissions.loading && !permissions.can("intelligence.access")) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-white p-6">
        <div className="max-w-md border border-line p-8 text-center">
          <ShieldAlert className="mx-auto size-10 text-teal-strong" strokeWidth={1.5} aria-hidden />
          <h1 className="mt-4 text-2xl font-light text-navy">The Intelligence Hub is for executives and administrators</h1>
          <p className="mt-2 text-sm text-slate">Your role doesn&apos;t include access. If you need it, ask a system administrator to add “Intelligence Hub: access” to your role.</p>
          <Link href="/overview" className="mt-5 inline-flex h-10 items-center bg-navy px-5 text-sm text-white hover:bg-teal-strong">Back to Workspace</Link>
        </div>
      </div>
    );
  }
  if (!hydrated || !userId || permissions.loading) {
    return (
      <div className="min-h-dvh" role="status" aria-label="Loading the Intelligence Hub">
        <div className="flex h-20 items-center gap-6 border-b border-line px-11"><Skeleton className="h-7 w-64" /><Skeleton className="ml-auto h-12 w-[420px]" /></div>
        <div className="px-5 pt-5"><Skeleton className="h-[200px]" /></div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="flex h-[72px] items-center gap-3 px-4 md:h-20 md:px-8 lg:px-11">
          <Link href="/intelligence" aria-label="Intelligence Hub overview" className="flex shrink-0 items-center gap-5">
            <LogicOneLogo className="h-[22px] md:h-[26px]" />
            <span aria-hidden className="hidden h-7 w-px bg-line sm:block" />
            <span className="tracking-label hidden text-[11px] font-medium text-navy sm:block">INTELLIGENCE HUB</span>
          </Link>
          <div className="flex flex-1 justify-end">
            <HubSearch className="hidden w-full max-w-[520px] md:block" />
          </div>
          <div className="flex items-center gap-1 md:ml-8">
            <ThemeToggle />
            <Notifications />
            <HelpButton />
            <AppSwitcher />
            <span aria-hidden className="mx-3 hidden h-9 w-px bg-line sm:block" />
            <AccountMenu />
          </div>
        </div>
        <div className="border-t border-line px-4 py-2 md:hidden"><HubSearch /></div>
        <HubNav />
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1600px] px-4 pt-5 pb-16 md:px-8 lg:px-11">
        {children}
      </main>
    </div>
  );
}

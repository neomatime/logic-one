"use client";

import { ArrowRight, Award, CalendarDays, GraduationCap, Layers } from "lucide-react";
import Link from "next/link";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { PageHero } from "@/components/layout/page-hero";
import { cn } from "@/lib/utils";

export const LEARNING_TABS = [
  { label: "My Learning", href: "/learning" },
  { label: "Learning Library", href: "/learning/library" },
  { label: "Certifications", href: "/learning/certifications" },
  { label: "Training Calendar", href: "/learning/calendar" },
];

const SHORTCUTS = [
  { title: "My Learning", text: "Continue your courses and training.", href: "/learning", icon: GraduationCap },
  { title: "Learning Library", text: "Browse all available courses and resources.", href: "/learning/library", icon: Layers },
  { title: "Training Calendar", text: "View upcoming sessions and register.", href: "/learning/calendar", icon: CalendarDays },
  { title: "My Certifications", text: "Manage your achievements and expiry dates.", href: "/learning/certifications", icon: Award },
];

export function LearningShell({ title, description, children, actions, showShortcuts }: { title: string; description: string; children: React.ReactNode; actions?: React.ReactNode; showShortcuts?: boolean }) {
  return (
    <div className="space-y-5">
      <PageHero title={title} description={description} />
      {showShortcuts ? (
        <nav aria-label="Learning shortcuts" className="grid border border-line sm:grid-cols-2 xl:grid-cols-4">
          {SHORTCUTS.map(({ title: t, text, href, icon: Icon }, i) => (
            <Link key={href + t} href={href} className={cn("group relative flex gap-4 bg-white p-5 pr-12 transition-colors hover:bg-mist-soft", i > 0 && "border-t border-line sm:border-t-0", i % 2 === 1 && "sm:border-l", i >= 2 && "sm:border-t xl:border-t-0 xl:border-l")}>
              <Icon className="size-8 shrink-0 text-navy" strokeWidth={1.3} aria-hidden />
              <span>
                <span className="block text-lg text-navy">{t}</span>
                <span className="mt-1 block text-[13px] text-slate">{text}</span>
              </span>
              <ArrowRight className="absolute right-5 bottom-5 size-5 text-teal transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="flex flex-col gap-3 border-b border-line md:flex-row md:items-end md:justify-between">
        <AnimatedTabs label="Learning sections" items={LEARNING_TABS} />
        {actions ? <div className="flex flex-wrap gap-3 pb-3">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

/** Minimal formatter for lesson and policy text: headings, bullet lists and paragraphs. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`l${blocks.length}`} className="list-disc space-y-1 pl-5">
          {list.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  text.split("\n").forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith("- ")) return list.push(t.slice(2));
    flush();
    if (!t) return;
    if (t.startsWith("### ")) blocks.push(<h4 key={i} className="pt-2 text-[15px] font-medium text-navy">{t.slice(4)}</h4>);
    else if (t.startsWith("## ")) blocks.push(<h3 key={i} className="text-lg font-normal text-navy">{t.slice(3)}</h3>);
    else blocks.push(<p key={i}>{t}</p>);
  });
  flush();
  return <div className={cn("space-y-3 text-[15px] leading-relaxed text-graphite", className)}>{blocks}</div>;
}

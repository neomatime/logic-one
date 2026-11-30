"use client";

import { ArrowRight, BarChart3, BookOpen, CalendarDays, CalendarRange, CheckCircle2, Circle, FileText, GraduationCap, Headphones, Layers, PlayCircle, ShieldCheck, Target, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ProgressRing } from "@/components/charts/charts";
import { QueryBoundary } from "@/components/common/states";
import { SectionCard, StatusBadge } from "@/components/common/section";
import { PageHero } from "@/components/layout/page-hero";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Badge, ProgressBar } from "@/components/ui/display";
import { myComplianceSummary } from "@/features/compliance/services/selectors";
import { CourseCover } from "@/features/learning/components/course-cover";
import { myLearning, sortForContinue } from "@/features/learning/services/selectors";
import { agreementScore, currentAgreements, STATUS_LABEL } from "@/features/kpis/services/kpi-logic";
import {
  useAcknowledgements,
  useAssessments,
  useAssignments,
  useCompetence,
  useCourses,
  useCurrentUser,
  useDeclarations,
  useDevelopmentPlans,
  useKpiAgreements,
  useObligations,
  usePolicies,
  useProgress,
} from "@/hooks/use-data";
import { greeting, quarterLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

const MODULES = [
  { title: "Documents", text: "Store, organise and manage information.", href: "/documents", icon: FileText },
  { title: "Learning", text: "Training, product knowledge and assessments.", href: "/learning", icon: PlayCircle },
  { title: "Compliance", text: "Policies, declarations and obligations.", href: "/compliance", icon: ShieldCheck },
  { title: "Performance", text: "KPIs, reviews and professional development.", href: "/performance", icon: BarChart3 },
  { title: "Generate", text: "Create documents from approved templates.", href: "/generate", icon: Layers, future: true },
];

function ModuleCards() {
  return (
    <nav aria-label="Modules" className="grid grid-cols-1 border border-line sm:grid-cols-2 xl:grid-cols-5">
      {MODULES.map(({ title, text, href, icon: Icon, future }, i) => (
        <Link
          key={href}
          href={href}
          className={cn(
            "group relative flex min-h-[136px] gap-4 bg-white p-5 transition-colors duration-200 hover:bg-mist-soft",
            i > 0 && "border-t border-line sm:border-t-0 xl:border-l",
            i % 2 === 1 && "sm:border-l",
            i >= 2 && "sm:border-t xl:border-t-0",
          )}
        >
          <Icon className="mt-0.5 size-8 shrink-0 text-navy" strokeWidth={1.3} aria-hidden />
          <span className="flex-1">
            <span className="flex items-center gap-2">
              <span className="text-lg font-normal text-navy">{title}</span>
              {future ? (
                <Badge tone="teal" className="h-5 text-[11px] font-normal">
                  Future
                </Badge>
              ) : null}
            </span>
            <span className="mt-1.5 block max-w-[190px] text-[13px] leading-snug text-slate">{text}</span>
          </span>
          <ArrowRight className="absolute right-5 bottom-5 size-5 text-teal transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
        </Link>
      ))}
    </nav>
  );
}

function ContinueLearning({ userId }: { userId: string }) {
  const courses = useCourses();
  const assignments = useAssignments();
  const progress = useProgress();
  const assessments = useAssessments();
  const competence = useCompetence();
  return (
    <SectionCard title="Continue Learning" href="/learning" linkLabel="View Learning">
      <QueryBoundary queries={[courses, assignments, progress, assessments, competence]}>
        {() => {
          const items = sortForContinue(myLearning(userId, courses.data!, assignments.data!, progress.data!, { assessments: assessments.data!, competence: competence.data! })).filter((i) => i.summary.status !== "completed");
          const [first, ...rest] = items;
          if (!first) return <p className="py-8 text-center text-sm text-slate">You are up to date with all assigned learning.</p>;
          return (
            <div>
              <Link href={`/learning/library/${first.course.id}`} className="group flex gap-4 border-b border-line pb-4">
                <span className="relative h-[68px] w-[104px] shrink-0 overflow-hidden">
                  <CourseCover seed={first.course.coverSeed} className="size-full" />
                  <PlayCircle className="absolute inset-0 m-auto size-8 text-white/90 transition-transform group-hover:scale-105" strokeWidth={1.3} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-navy group-hover:text-teal-strong">{first.course.title}</span>
                  <span className="block truncate text-[13px] text-slate">{first.summary.currentModule?.title ?? "Start the first module"}</span>
                  <span className="mt-2.5 flex items-center gap-3">
                    <ProgressBar value={first.summary.percent} label={`${first.course.title} progress`} />
                    <span className="text-sm text-navy tabular">{first.summary.percent}%</span>
                  </span>
                </span>
              </Link>
              <ul className="divide-y divide-line">
                {rest.slice(0, 2).map((item) => (
                  <li key={item.course.id}>
                    <Link href={`/learning/library/${item.course.id}`} className="flex items-center gap-3 py-3 text-sm text-graphite hover:text-teal-strong">
                      <PlayCircle className="size-5 shrink-0 text-teal" strokeWidth={1.5} aria-hidden />
                      <span className="flex-1 truncate">{item.course.title}</span>
                      <StatusBadge status={item.summary.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        }}
      </QueryBoundary>
    </SectionCard>
  );
}

function MyPerformance({ userId }: { userId: string }) {
  const agreements = useKpiAgreements();
  const plans = useDevelopmentPlans();
  return (
    <SectionCard title="My Performance" href="/performance" linkLabel="View Performance">
      <QueryBoundary queries={[agreements, plans]}>
        {() => {
          const agreement = currentAgreements(agreements.data!).find((a) => a.employeeId === userId);
          const achievement = agreement ? agreementScore(agreement) : 0;
          const period = quarterLabel();
          const plan = plans.data!.find((p) => p.userId === userId && p.status !== "archived");
          return (
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <ProgressRing value={achievement} size={146} stroke={13} sublabel="KPI Achievement" />
              <ul className="w-full flex-1 divide-y divide-line sm:border-l sm:border-line sm:pl-5">
                <li className="flex items-center gap-3 py-3 text-sm">
                  <Target className="size-5 text-teal" strokeWidth={1.5} aria-hidden />
                  <span className="flex-1 text-graphite">Current Period</span>
                  <span className="font-medium text-navy">{period}</span>
                </li>
                <li className="flex items-center gap-3 py-3 text-sm">
                  <CalendarDays className="size-5 text-teal" strokeWidth={1.5} aria-hidden />
                  <Link href="/kpis" className="flex-1 text-graphite hover:text-teal-strong">KPI Agreement</Link>
                  {agreement ? <Badge tone="teal">{STATUS_LABEL[agreement.status]}</Badge> : <Badge>None</Badge>}
                </li>
                <li className="flex items-center gap-3 py-3 text-sm">
                  <TrendingUp className="size-5 text-teal" strokeWidth={1.5} aria-hidden />
                  <span className="flex-1 text-graphite">Development Plan</span>
                  {plan ? <StatusBadge status={plan.status} /> : <Badge>None</Badge>}
                </li>
              </ul>
            </div>
          );
        }}
      </QueryBoundary>
    </SectionCard>
  );
}

function MyCompliance({ userId }: { userId: string }) {
  const policies = usePolicies();
  const acks = useAcknowledgements();
  const declarations = useDeclarations();
  const obligations = useObligations();
  return (
    <SectionCard title="My Compliance" href="/compliance" linkLabel="View Compliance">
      <QueryBoundary queries={[policies, acks, declarations, obligations]}>
        {() => (
          <ul className="divide-y divide-line">
            {myComplianceSummary(userId, policies.data!, acks.data!, declarations.data!, obligations.data!).map((item) => (
              <li key={item.key}>
                <Link href={item.href} className="flex items-center gap-3 py-3 text-sm text-graphite hover:text-teal-strong">
                  {item.done ? <CheckCircle2 className="size-5 shrink-0 text-teal" aria-label="Done" /> : <Circle className="size-5 shrink-0 text-steel" aria-label="Outstanding" />}
                  <span className="flex-1">{item.label}</span>
                  <Badge tone={item.tone}>{item.status}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
    </SectionCard>
  );
}

function QuickLinks() {
  const [support, setSupport] = useState(false);
  const links = [
    { label: "Employee Resources", href: "/documents/f-hr", icon: Users },
    { label: "HIMARK Learning Paths", href: "/learning/library", icon: BookOpen },
    { label: "My Qualifications & Studies", href: "/performance/individual-development", icon: GraduationCap },
    { label: "Company Policies", href: "/compliance/policies", icon: CalendarRange },
  ];
  const item = "flex items-center gap-3 px-4 py-3 text-sm text-graphite transition-colors hover:text-teal-strong lg:justify-center";
  return (
    <nav aria-label="Quick links" className="flex flex-col border border-line bg-white lg:flex-row lg:items-center">
      <h2 className="px-5 py-4 text-xl font-normal text-navy lg:border-r lg:border-line lg:pr-10">Quick Links</h2>
      <ul className="grid flex-1 grid-cols-1 sm:grid-cols-2 lg:flex lg:divide-x lg:divide-line">
        {links.map(({ label, href, icon: Icon }) => (
          <li key={href} className="lg:flex-1">
            <Link href={href} className={item}>
              <Icon className="size-6 shrink-0 text-teal" strokeWidth={1.4} aria-hidden /> {label}
            </Link>
          </li>
        ))}
        <li className="lg:flex-1">
          <button type="button" className={cn(item, "w-full")} onClick={() => setSupport(true)}>
            <Headphones className="size-6 shrink-0 text-teal" strokeWidth={1.4} aria-hidden /> Support
          </button>
        </li>
      </ul>
      <Dialog open={support} onOpenChange={setSupport}>
        <DialogContent size="sm">
          <DialogHeader title="Support" description="Who to contact for help." />
          <DialogBody>
            <dl className="divide-y divide-line text-sm">
              {[
                ["LOGIC ONE platform", "IT Service Desk · ext. 2100"],
                ["Policies & declarations", "Compliance Office · ext. 2140"],
                ["Learning & development", "People Team · ext. 2160"],
                ["Report a safety or ethics concern", "Use Compliance > Incidents"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-3">
                  <dt className="text-slate">{k}</dt>
                  <dd className="text-right text-navy">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-steel">Demo contact details. Ticketing integration is planned for the backend phase.</p>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </nav>
  );
}

export function OverviewDashboard() {
  const { data: user } = useCurrentUser();
  return (
    <div className="space-y-5">
      <PageHero
        size="lg"
        title={`${greeting()}, ${user?.firstName ?? "there"}.`}
        description={
          <>
            Welcome to LOGIC ONE, HIMARK&apos;s knowledge, learning and
            <br className="hidden md:block" /> compliance platform.
          </>
        }
      />
      <ModuleCards />
      {user ? (
        <div className="grid gap-5 xl:grid-cols-3">
          <ContinueLearning userId={user.id} />
          <MyPerformance userId={user.id} />
          <MyCompliance userId={user.id} />
        </div>
      ) : null}
      <QuickLinks />
    </div>
  );
}

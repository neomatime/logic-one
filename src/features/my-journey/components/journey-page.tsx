"use client";

import { CalendarDays, FolderOpen, Route, ShieldCheck, Target, Trophy } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { CardSkeleton, ErrorState } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { useExploreConfig } from "@/features/explore/hooks";
import { useJourneySources } from "../hooks";
import { AchievementsTab } from "./achievements-tab";
import { SharingDialog } from "./journey-dialogs";
import { JourneyTabs, type JourneyTab } from "./journey-ui";
import { PortfolioTab } from "./portfolio-tab";
import { RoadmapTab } from "./roadmap-tab";
import { TimelineTab } from "./timeline-tab";
import { VisionTab } from "./vision-tab";

const TABS: JourneyTab[] = [
  { value: "vision", label: "My Vision", icon: Target },
  { value: "roadmap", label: "Career Roadmap", icon: Route },
  { value: "portfolio", label: "My Portfolio", icon: FolderOpen },
  { value: "achievements", label: "My Achievements", icon: Trophy },
  { value: "timeline", label: "My Timeline", icon: CalendarDays },
];

/** An employee's professional growth workspace. HiVE manages the work; My Journey manages the growth. */
export function JourneyPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab = TABS.some((t) => t.value === raw) ? raw! : "vision";
  const goTab = (v: string) => {
    router.replace(`${pathname}?tab=${v}`, { scroll: false });
  };
  const data = useJourneySources();
  const orgName = useExploreConfig().data?.shortName ?? "your organisation";
  const [sharing, setSharing] = useState(false);
  const shared = data.profile ? Object.entries(data.profile.sharing).filter(([, v]) => v).length : 0;
  const manager = data.users.find((u) => u.id === data.user?.managerId);

  return (
    <div className="space-y-5">
      <PageHero title="My Journey" description="Own your growth, celebrate your achievements and shape your future." />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="flex max-w-3xl items-start gap-2 text-[13px] text-slate">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
          Private by default. {manager ? (shared ? `You share ${shared} of 4 sections with ${manager.firstName}.` : `Nothing is shared with ${manager.firstName}.`) : "You don't have a manager on record."} My Journey is never used as a performance score.
        </p>
        {data.profile ? <Button size="sm" variant="ghost" onClick={() => setSharing(true)}>What my manager can see</Button> : null}
      </div>
      <JourneyTabs tabs={TABS} active={tab} onChange={goTab} />
      <div role="tabpanel" id="journey-panel" aria-labelledby={`journey-tab-${tab}`}>
        {data.error ? (
          <ErrorState message="My Journey couldn't load." onRetry={data.retry} />
        ) : !data.sources || !data.profile || !data.user ? (
          <div className="space-y-5" role="status" aria-label="Loading My Journey">
            <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]"><CardSkeleton className="h-48" /><CardSkeleton className="h-48" /></div>
            <div className="grid gap-5 lg:grid-cols-3"><CardSkeleton className="h-64" /><CardSkeleton className="h-64" /><CardSkeleton className="h-64" /></div>
          </div>
        ) : tab === "vision" ? (
          <VisionTab sources={data.sources} profile={data.profile} goTab={goTab} />
        ) : tab === "roadmap" ? (
          <RoadmapTab sources={data.sources} profile={data.profile} user={data.user} users={data.users} assignments={data.assignments} progress={data.progress} assessments={data.assessments} vacancies={data.vacancies} />
        ) : tab === "portfolio" ? (
          <PortfolioTab sources={data.sources} goTab={goTab} />
        ) : tab === "achievements" ? (
          <AchievementsTab sources={data.sources} />
        ) : (
          <TimelineTab sources={data.sources} employmentStart={data.user.employmentStartDate} orgName={orgName} />
        )}
      </div>
      {sharing && data.profile ? <SharingDialog profile={data.profile} managerName={manager ? `${manager.firstName} ${manager.lastName}` : null} onOpenChange={setSharing} /> : null}
    </div>
  );
}

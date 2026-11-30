"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AppWindow,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarDays,
  Cake,
  GraduationCap,
  HardHat,
  Headphones,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Mail,
  Monitor,
  PartyPopper,
  PenLine,
  Settings2,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Avatar,
  Container,
  ExploreImage,
} from "@/components/explore/explore-ui";
import { Badge, Skeleton } from "@/components/ui/display";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";
import type {
  Celebration,
  HubIcon,
  HubSection,
  NewsArticle,
  OrganisationConfig,
  PeopleProfile,
  ResourceShortcut,
  SupportKind,
  SystemShortcut,
} from "@/types/explore";
import { useExploreAccess, useExploreNews, useExplorePeople } from "../hooks";

const ICONS: Record<HubIcon, typeof Layers> = {
  layers: Layers,
  users: Users,
  shield: ShieldCheck,
  hardhat: HardHat,
  office: AppWindow,
  wallet: Wallet,
  signature: PenLine,
  apps: LayoutGrid,
  image: ImageIcon,
  template: LayoutTemplate,
  book: BookOpen,
  graduation: GraduationCap,
};
const SUPPORT_ICON: Record<SupportKind, typeof Users> = {
  hr: Users,
  it: Monitor,
  finance: Wallet,
  facilities: Building2,
};
const SYSTEMS_SHOWN = 7;

export const HUB_ICON_OPTIONS = Object.keys(ICONS) as HubIcon[];

function useViewerKey() {
  return useSessionStore((s) => s.userId) ?? "public";
}
const useCelebrations = () =>
  useQuery({
    queryKey: ["explore", "celebrations", useViewerKey()],
    queryFn: () => repositories.explore.listCelebrations(30),
  });
const useUpcomingEvents = () =>
  useQuery({
    queryKey: ["explore", "events", useViewerKey()],
    queryFn: () => repositories.explore.listUpcomingEvents(4),
  });

/* --------------------------------------------------------------------- shared */

function IconTile({
  icon,
  className,
}: {
  icon: HubIcon | typeof Layers;
  className?: string;
}) {
  const Icon = typeof icon === "string" ? ICONS[icon] : icon;
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center bg-mist text-teal-strong",
        className,
      )}
    >
      <Icon className="size-5" strokeWidth={1.5} />
    </span>
  );
}

function HubHeading({
  id,
  title,
  intro,
  action,
}: {
  id: string;
  title: string;
  intro?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <h2
          id={id}
          className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.22em] text-navy uppercase"
        >
          <span aria-hidden className="h-px w-8 bg-teal" />
          {title}
        </h2>
        {intro ? <p className="mt-1.5 text-sm text-slate">{intro}</p> : null}
      </div>
      {action}
    </div>
  );
}

function ActionLink({
  href,
  onClick,
  children,
}: {
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const cls =
    "group inline-flex items-center gap-1.5 text-sm font-medium text-teal-strong hover:text-navy";
  const inner = (
    <>
      {children}{" "}
      <ArrowRight
        className="size-4 transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

function SidePanel({
  id,
  title,
  intro,
  icon,
  action,
  children,
}: {
  id: string;
  title: string;
  intro: string;
  icon: typeof Layers;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border border-line bg-white">
      <div className="flex flex-wrap items-start gap-3 border-b border-line p-4">
        <IconTile icon={icon} />
        <div className="min-w-0 flex-1">
          <h2
            id={id}
            className="text-lg leading-tight font-light whitespace-nowrap text-navy"
          >
            {title}
          </h2>
          <p className="text-xs text-slate">{intro}</p>
        </div>
        {action ? <div className="ml-auto shrink-0 pt-1">{action}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

const card =
  "group flex h-full items-center gap-3 border border-line bg-white p-3 transition-[border-color,background-color,transform] duration-200";
const cardLive =
  "hover:-translate-y-px hover:border-teal hover:bg-mist-soft focus-visible:outline-2 focus-visible:outline-teal";

/* --------------------------------------------------------------------- systems */

function SystemCard({ s }: { s: SystemShortcut }) {
  const body = (
    <>
      <IconTile icon={s.icon} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-navy">
          {s.name}
        </span>
        <span className="block truncate text-xs text-slate">
          {s.description}
        </span>
        {!s.url ? (
          <span className="mt-0.5 block text-[11px] text-slate">
            Not connected yet
          </span>
        ) : null}
      </span>
      {s.url || s.learnHref ? (
        <ArrowUpRight
          aria-hidden
          className="size-4 shrink-0 text-slate transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-strong"
        />
      ) : null}
    </>
  );
  if (s.url)
    return (
      <a
        href={s.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${s.name}, ${s.description} (opens in a new tab)`}
        className={cn(card, cardLive)}
      >
        {body}
      </a>
    );
  if (s.learnHref)
    return (
      <Link
        href={s.learnHref}
        aria-label={`${s.name}, not connected yet. Open its training course`}
        title="Not connected yet. Opens the training course."
        className={cn(card, cardLive)}
      >
        {body}
      </Link>
    );
  return (
    <div
      aria-label={`${s.name}, not connected yet`}
      className={cn(card, "bg-offwhite")}
    >
      {body}
    </div>
  );
}

function AllSystemsDialog({
  systems,
  canConfigure,
  onClose,
}: {
  systems: SystemShortcut[];
  canConfigure: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader
          title="All systems"
          description="Every application connected to your organisation. Systems that are not connected yet show where to learn about them."
        />
        <DialogBody>
          <ul className="grid gap-2 sm:grid-cols-2">
            {systems.map((s) => (
              <li key={s.id}>
                <SystemCard s={s} />
              </li>
            ))}
          </ul>
          {canConfigure ? (
            <p className="mt-4 text-sm text-slate">
              Add systems or set their links in{" "}
              <Link
                href="/settings/hub"
                className="text-teal-strong hover:underline"
              >
                Settings → Explore hub
              </Link>
              .
            </p>
          ) : null}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function YourSystems({
  config,
  canConfigure,
}: {
  config: OrganisationConfig;
  canConfigure: boolean;
}) {
  const [all, setAll] = useState(false);
  const systems = (config.hub?.systems ?? []).filter((s) => s.visible);
  return (
    <section aria-labelledby="hub-systems">
      <HubHeading
        id="hub-systems"
        title="Your systems"
        intro={`Quick access to the applications and tools you use at ${config.shortName}.`}
        action={
          systems.length ? (
            <ActionLink onClick={() => setAll(true)}>
              View all systems
            </ActionLink>
          ) : null
        }
      />
      {systems.length ? (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {systems.slice(0, SYSTEMS_SHOWN).map((s) => (
            <li key={s.id}>
              <SystemCard s={s} />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setAll(true)}
              className={cn(card, cardLive, "w-full text-left")}
            >
              <IconTile icon="apps" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-navy">
                  All systems
                </span>
                <span className="block text-xs text-slate">
                  Browse the full application directory
                </span>
              </span>
              <ArrowRight
                aria-hidden
                className="size-4 shrink-0 text-slate transition-transform group-hover:translate-x-0.5 group-hover:text-teal-strong"
              />
            </button>
          </li>
        </ul>
      ) : (
        <p className="border border-line bg-white p-4 text-sm text-slate">
          No systems have been added yet.
        </p>
      )}
      {all ? (
        <AllSystemsDialog
          systems={systems}
          canConfigure={canConfigure}
          onClose={() => setAll(false)}
        />
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------- resources */

function ResourceCard({ r }: { r: ResourceShortcut }) {
  const body = (
    <>
      <IconTile icon={r.icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-navy">
          {r.title}
        </span>
        <span className="block text-xs text-slate">
          {r.href ? r.description : "Not set up yet"}
        </span>
      </span>
      {r.href ? (
        <ArrowRight
          aria-hidden
          className="size-4 shrink-0 text-slate transition-transform group-hover:translate-x-0.5 group-hover:text-teal-strong"
        />
      ) : null}
    </>
  );
  return r.href ? (
    <Link href={r.href} className={cn(card, cardLive)}>
      {body}
    </Link>
  ) : (
    <div className={cn(card, "bg-offwhite")}>{body}</div>
  );
}

function ResourcesAndAssets({ config }: { config: OrganisationConfig }) {
  const [all, setAll] = useState(false);
  const resources = (config.hub?.resources ?? []).filter((r) => r.visible);
  return (
    <section aria-labelledby="hub-resources">
      <HubHeading
        id="hub-resources"
        title="Resources & assets"
        intro="Company assets, templates and key resources."
        action={
          resources.length ? (
            <ActionLink onClick={() => setAll(true)}>
              View all resources
            </ActionLink>
          ) : null
        }
      />
      {resources.length ? (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {resources.map((r) => (
            <li key={r.id}>
              <ResourceCard r={r} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="border border-line bg-white p-4 text-sm text-slate">
          No resources have been added yet.
        </p>
      )}
      {all ? (
        <Dialog open onOpenChange={(o) => !o && setAll(false)}>
          <DialogContent size="lg">
            <DialogHeader
              title="Resources & assets"
              description="Shortcuts into Documents and Learning. Nothing is copied: each one opens the existing library."
            />
            <DialogBody>
              <ul className="grid gap-px bg-line sm:grid-cols-2">
                {resources.map((r) => (
                  <li key={r.id} className="bg-white p-4">
                    <div className="flex items-center gap-3">
                      <IconTile icon={r.icon} />
                      <p className="text-[15px] font-medium text-navy">
                        {r.title}
                      </p>
                    </div>
                    <ul className="mt-3 space-y-1 text-sm text-graphite">
                      {r.includes.map((x) => (
                        <li key={x} className="flex gap-2">
                          <span
                            aria-hidden
                            className="mt-2 size-1 shrink-0 bg-teal"
                          />
                          {x}
                        </li>
                      ))}
                    </ul>
                    {r.href ? (
                      <div className="mt-3">
                        <ActionLink href={r.href}>Open</ActionLink>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate">Not set up yet.</p>
                    )}
                  </li>
                ))}
              </ul>
            </DialogBody>
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

/* --------------------------------------------------------------------- updates */

function OrganisationUpdates({
  config,
  articles,
  loading,
}: {
  config: OrganisationConfig;
  articles: NewsArticle[];
  loading: boolean;
}) {
  const published = articles
    .filter((n) => n.status === "published")
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  const featured =
    published.find((n) => n.id === config.hub?.featuredNewsId) ??
    published.find((n) => n.featured) ??
    published[0];
  const rest = published.filter((n) => n.id !== featured?.id).slice(0, 3);
  return (
    <section aria-labelledby="hub-updates">
      <HubHeading
        id="hub-updates"
        title="Organisation updates"
        intro={`The latest news, announcements and milestones at ${config.shortName}.`}
        action={<ActionLink href="/explore/news">View all updates</ActionLink>}
      />
      {loading ? (
        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-56" />
          <div className="space-y-3">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        </div>
      ) : featured ? (
        <div className="grid gap-x-6 gap-y-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Link
            href={`/explore/news/${featured.id}`}
            className="group grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:grid-cols-1 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
          >
            <span className="block aspect-[16/10] overflow-hidden border border-line">
              <ExploreImage
                image={featured.image}
                className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </span>
            <span className="block">
              <span className="block text-[11px] font-semibold tracking-[0.14em] text-teal-strong uppercase">
                {featured.category}
              </span>
              <span className="mt-1 block text-xl leading-snug font-light text-navy group-hover:text-teal-strong">
                {featured.title}
              </span>
              <span className="mt-2 line-clamp-3 block text-sm text-slate">
                {featured.summary}
              </span>
              {featured.publishedAt ? (
                <span className="mt-2 block text-xs text-slate">
                  {formatDate(featured.publishedAt)}
                </span>
              ) : null}
            </span>
          </Link>
          {rest.length ? (
            <ul className="divide-y divide-line md:border-l md:border-line md:pl-6">
              {rest.map((n) => (
                <li key={n.id} className="py-3 first:pt-0 last:pb-0">
                  <Link
                    href={`/explore/news/${n.id}`}
                    className="group flex gap-3"
                  >
                    <span className="block h-16 w-24 shrink-0 overflow-hidden border border-line">
                      <ExploreImage
                        image={n.image}
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] font-semibold tracking-[0.14em] text-teal-strong uppercase">
                        {n.category}
                      </span>
                      <span className="line-clamp-2 block text-sm font-medium text-navy group-hover:text-teal-strong">
                        {n.title}
                      </span>
                      {n.publishedAt ? (
                        <span className="block text-xs text-slate">
                          {formatDate(n.publishedAt)}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <p className="border border-line bg-white p-4 text-sm text-slate">
          No updates have been published yet.
        </p>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- celebrations */

function celebrationLabel(c: Celebration, shortName: string) {
  const today = new Date().toDateString() === new Date(c.date).toDateString();
  if (c.kind === "birthday")
    return {
      text: today
        ? "Birthday today"
        : `Birthday · ${formatDate(c.date, "d MMM")}`,
      today,
    };
  const what = `${c.years} ${c.years === 1 ? "year" : "years"} at ${shortName}`;
  return {
    text: today ? `${what} today` : `${what} · ${formatDate(c.date, "d MMM")}`,
    today,
  };
}

function CelebrationRow({
  c,
  person,
  shortName,
}: {
  c: Celebration;
  person: PeopleProfile;
  shortName: string;
}) {
  const { text, today } = celebrationLabel(c, shortName);
  const Icon = c.kind === "birthday" ? Cake : PartyPopper;
  return (
    <li className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <Link
        href={`/explore/people/${person.id}`}
        className="shrink-0"
        tabIndex={-1}
        aria-hidden
      >
        <Avatar
          name={person.name}
          image={person.photo}
          className="size-10 text-xs"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          href={`/explore/people/${person.id}`}
          className="block truncate text-sm font-medium text-navy hover:text-teal-strong hover:underline"
        >
          {person.name}
        </Link>
        <p className="flex items-center gap-1.5 text-xs text-slate">
          <Icon className="size-3.5 text-teal" aria-hidden />
          {text}
        </p>
      </div>
      {today ? <Badge tone="teal">Today</Badge> : null}
    </li>
  );
}

function Celebrations({ config }: { config: OrganisationConfig }) {
  const celebrations = useCelebrations();
  const people = useExplorePeople();
  const [all, setAll] = useState(false);
  const byId = new Map((people.data ?? []).map((p) => [p.id, p]));
  const list = (celebrations.data ?? []).filter((c) => byId.has(c.profileId));
  const rows = (items: Celebration[]) =>
    items.map((c) => (
      <CelebrationRow
        key={c.id}
        c={c}
        person={byId.get(c.profileId)!}
        shortName={config.shortName}
      />
    ));
  return (
    <SidePanel
      id="hub-celebrations"
      title="Celebrations"
      intro="Birthdays and work anniversaries."
      icon={Cake}
      action={
        list.length > 4 ? (
          <ActionLink onClick={() => setAll(true)}>View all</ActionLink>
        ) : null
      }
    >
      {celebrations.isPending || people.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : list.length ? (
        <ul className="divide-y divide-line">{rows(list.slice(0, 4))}</ul>
      ) : (
        <p className="text-sm text-slate">
          No birthdays or work anniversaries in the next 30 days.
        </p>
      )}
      {all ? (
        <Dialog open onOpenChange={(o) => !o && setAll(false)}>
          <DialogContent size="md">
            <DialogHeader
              title="Celebrations"
              description="The next 30 days. Birthdays appear only when colleagues choose to share them, and never with the year."
            />
            <DialogBody>
              <ul className="divide-y divide-line">{rows(list)}</ul>
            </DialogBody>
          </DialogContent>
        </Dialog>
      ) : null}
    </SidePanel>
  );
}

/* --------------------------------------------------------------------- support */

function FindSupport({ config }: { config: OrganisationConfig }) {
  const support = config.supportContacts ?? [];
  return (
    <SidePanel
      id="hub-support"
      title="Find support"
      intro="Get help from our internal support teams."
      icon={Headphones}
      action={<ActionLink href="/explore/people">View directory</ActionLink>}
    >
      {support.length ? (
        <ul className="divide-y divide-line">
          {support.map((s) => {
            const Icon = SUPPORT_ICON[s.kind];
            return (
              <li key={s.id} className="py-2.5 first:pt-0 last:pb-0">
                <a
                  href={`mailto:${s.email}`}
                  className="group flex gap-2.5"
                  aria-label={`Email ${s.label}: ${s.email}`}
                >
                  <Icon
                    aria-hidden
                    className="mt-0.5 size-5 shrink-0 text-teal-strong"
                    strokeWidth={1.5}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-navy group-hover:text-teal-strong">
                      {s.label}
                    </span>
                    <span className="block text-xs text-slate">
                      {s.description}
                    </span>
                    <span className="mt-1 flex items-center gap-1 text-xs break-all text-graphite">
                      <Mail className="size-3 shrink-0" aria-hidden />
                      {s.email}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-slate">
          No support teams have been set up yet.
        </p>
      )}
    </SidePanel>
  );
}

/* ---------------------------------------------------------------------- events */

function UpcomingEvents() {
  const events = useUpcomingEvents();
  const list = events.data ?? [];
  return (
    <SidePanel
      id="hub-events"
      title="Upcoming events"
      intro="Company events, training and key dates."
      icon={CalendarDays}
      action={<ActionLink href="/learning/calendar">View calendar</ActionLink>}
    >
      {events.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : list.length ? (
        <ul className="divide-y divide-line">
          {list.map((e) => (
            <li key={e.id} className="py-2.5 first:pt-0 last:pb-0">
              <Link href={e.href} className="group flex items-center gap-3">
                <span className="flex w-12 shrink-0 flex-col items-center bg-mist py-1.5 text-teal-strong">
                  <span className="text-lg leading-none font-light tabular-nums">
                    {formatDate(e.startsAt, "dd")}
                  </span>
                  <span className="text-[10px] font-semibold tracking-wider uppercase">
                    {formatDate(e.startsAt, "MMM")}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-navy group-hover:text-teal-strong">
                    {e.title}
                  </span>
                  <span className="block truncate text-xs text-slate">
                    {e.audience} · {e.location}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden
                  className="size-4 shrink-0 text-slate transition-transform group-hover:translate-x-0.5 group-hover:text-teal-strong"
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate">No upcoming events scheduled.</p>
      )}
    </SidePanel>
  );
}

/* ------------------------------------------------------------------------- hub */

/** Employee hub above Mission & Vision. Visitors see Organisation updates only. */
export function OrganisationHub({
  config,
  showNews,
}: {
  config: OrganisationConfig;
  showNews: boolean;
}) {
  const { signedIn, canConfigure } = useExploreAccess();
  const news = useExploreNews();
  const hidden = new Set<HubSection>(config.hub?.hiddenSections ?? []);
  const on = (s: HubSection) => !hidden.has(s);
  const left = [
    signedIn && on("systems") ? (
      <YourSystems key="systems" config={config} canConfigure={canConfigure} />
    ) : null,
    signedIn && on("resources") ? (
      <ResourcesAndAssets key="resources" config={config} />
    ) : null,
    showNews && on("updates") ? (
      <OrganisationUpdates
        key="updates"
        config={config}
        articles={news.data ?? []}
        loading={news.isPending}
      />
    ) : null,
  ].filter(Boolean);
  const right = signedIn
    ? [
        on("celebrations") ? <Celebrations key="c" config={config} /> : null,
        on("support") ? <FindSupport key="s" config={config} /> : null,
        on("events") ? <UpcomingEvents key="e" /> : null,
      ].filter(Boolean)
    : [];
  if (!left.length && !right.length) return null;
  return (
    <div className="border-b border-line">
      <Container className="max-w-[1440px] py-10 md:py-12">
        {canConfigure ? (
          <div className="mb-4 flex justify-end">
            <Link
              href="/settings/hub"
              className="inline-flex items-center gap-1.5 text-xs text-slate hover:text-teal-strong"
            >
              <Settings2 className="size-3.5" aria-hidden /> Manage hub
            </Link>
          </div>
        ) : null}
        <div
          className={cn(
            "grid gap-10",
            left.length &&
              right.length &&
              "lg:grid-cols-[minmax(0,68fr)_minmax(0,32fr)] lg:gap-8",
          )}
        >
          {left.length ? (
            <div className="min-w-0 space-y-10">{left}</div>
          ) : null}
          {right.length ? (
            <aside
              aria-label="Celebrations, support and events"
              className="min-w-0 space-y-5 lg:border-l lg:border-line lg:pl-8"
            >
              {right}
            </aside>
          ) : null}
        </div>
      </Container>
    </div>
  );
}

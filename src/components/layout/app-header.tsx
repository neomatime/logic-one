"use client";

import { formatDistanceToNow } from "date-fns";
import { Bell, ChartNoAxesCombined, CircleHelp, Compass, Grip, LayoutGrid, Menu } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
} from "@/components/ui/menus";
import { keys, useAppMutation, useNotifications, usePermissions } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import type { Notification } from "@/types/domain";
import { AccountMenu } from "@/components/explore/experience-switcher";
import { OrgWordmark } from "@/components/explore/explore-layout";
import { useExploreConfig } from "@/features/explore/hooks";
import { BrandLockup, LogicOneLogo } from "./brand";
import { GlobalSearch } from "./global-search";
import { ThemeToggle } from "./theme-toggle";

/**
 * Workspace brand. When the organisation has uploaded its own wordmark (Settings → Branding),
 * show it beside the LOGIC ONE product logo; otherwise keep the LOGIC ONE lockup.
 */
function WorkspaceBrand() {
  const config = useExploreConfig();
  const c = config.data;
  if (!c?.logo.uploads?.wordmarkBlobId) {
    return (
      <>
        <BrandLockup className="hidden md:flex" />
        <BrandLockup compact className="md:hidden" />
      </>
    );
  }
  return (
    <span className="flex items-center gap-4">
      <OrgWordmark config={c} className="h-6 max-w-[180px]" />
      <span aria-hidden className="hidden h-7 w-px bg-line md:block" />
      <LogicOneLogo className="hidden h-[18px] md:inline-block" />
    </span>
  );
}

export const iconButton = "relative inline-flex size-10 items-center justify-center text-navy transition-colors hover:bg-offwhite";

export function Notifications() {
  const router = useRouter();
  const client = useQueryClient();
  const { data = [] } = useNotifications();
  const unread = data.filter((n) => !n.read).length;
  const [open, setOpen] = useState(false);
  const markAll = useAppMutation({ mutationFn: () => repositories.system.markAllNotificationsRead(), invalidate: ["system"] });

  // Optimistic read state with rollback on failure.
  const markRead = async (n: Notification) => {
    const previous = client.getQueryData<Notification[]>(keys.notifications);
    client.setQueryData<Notification[]>(keys.notifications, (old) => old?.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    try {
      await repositories.system.markNotificationRead(n.id, true);
    } catch {
      client.setQueryData(keys.notifications, previous);
    }
  };

  const sorted = [...data].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip content="Notifications">
        <PopoverTrigger className={iconButton} aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <Bell className="size-[22px]" strokeWidth={1.6} />
          {unread > 0 ? <span className="absolute top-1.5 right-2 size-2.5 rounded-full border-2 border-white bg-cyan" aria-hidden /> : null}
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent className="w-[min(92vw,380px)]">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-[15px] text-navy">Notifications</p>
          <Button variant="link" size="sm" disabled={unread === 0} pending={markAll.isPending} onClick={() => markAll.mutate(undefined)}>
            Mark all as read
          </Button>
        </div>
        <ul className="max-h-[380px] divide-y divide-line overflow-y-auto">
          {sorted.length === 0 ? <li className="px-4 py-8 text-center text-sm text-slate">You&apos;re all caught up.</li> : null}
          {sorted.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  void markRead(n);
                  setOpen(false);
                  if (n.href) router.push(n.href);
                }}
                className="flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-offwhite"
              >
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-teal")} aria-hidden />
                <span className="min-w-0">
                  <span className={cn("block text-sm", n.read ? "text-slate" : "font-medium text-navy")}>{n.title}</span>
                  <span className="mt-0.5 block text-xs text-slate">{n.body}</span>
                  <span className="mt-1 block text-[11px] text-slate">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-4 py-2.5 text-[11px] text-slate">Demo notifications only. No emails are sent from this prototype.</p>
      </PopoverContent>
    </Popover>
  );
}

const SUITE = [
  { name: "HiVE", description: "Projects & delivery", course: "c-hive" },
  { name: "UNISON", description: "Client management", course: "c-unison" },
  { name: "TRACE", description: "Assessments & insights", course: "c-trace" },
  { name: "VESPER", description: "Mining operations", course: "c-vesper" },
];

const WORKSPACES = [
  { name: "Workspace", description: "Your day-to-day LOGIC ONE", href: "/overview", icon: LayoutGrid, permission: null },
  { name: "Explore Organisation", description: "Intranet and company news", href: "/explore", icon: Compass, permission: null },
  { name: "Intelligence Hub", description: "Dashboards, reports and insights", href: "/intelligence", icon: ChartNoAxesCombined, permission: "intelligence.access" as const },
];

/** Application launcher: LOGIC ONE workspaces first, then the HIMARK product suite. */
export function AppSwitcher() {
  const { can } = usePermissions();
  return (
    <Popover>
      <Tooltip content="Apps">
        <PopoverTrigger className={iconButton} aria-label="Apps">
          <Grip className="size-[22px]" strokeWidth={1.8} />
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent className="w-[340px] p-4">
        <p className="text-[15px] text-navy">LOGIC ONE workspaces</p>
        <ul className="mt-3 space-y-1">
          {WORKSPACES.filter((w) => !w.permission || can(w.permission)).map((w) => (
            <li key={w.href}>
              <Link href={w.href} className="flex items-center gap-3 border border-transparent p-2 transition-colors hover:border-teal hover:bg-mist-soft">
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center bg-mist text-teal-strong"><w.icon className="size-[18px]" strokeWidth={1.6} /></span>
                <span><span className="block text-sm font-medium text-navy">{w.name}</span><span className="block text-xs text-slate">{w.description}</span></span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t border-line pt-4 text-[15px] text-navy">HIMARK product suite</p>
        <p className="mt-1 text-xs text-slate">Direct app launching arrives with Microsoft 365 integration. For now, open each product&apos;s learning course.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {SUITE.map((app) => (
            <Link key={app.name} href={`/learning/library/${app.course}`} className="border border-line p-3 transition-colors hover:border-teal hover:bg-mist-soft">
              <span className="block text-sm font-medium text-navy">{app.name}</span>
              <span className="block text-xs text-slate">{app.description}</span>
            </Link>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function AppHeader() {
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="flex h-[72px] items-center gap-3 px-4 md:h-20 md:px-8 lg:px-11">
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}>
          <Menu className="size-5" />
        </Button>
        <Link href="/overview" aria-label="LOGIC ONE overview" className="shrink-0">
          <WorkspaceBrand />
        </Link>
        <div className="flex flex-1 justify-end">
          <GlobalSearch className="hidden w-full max-w-[500px] md:block" />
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
      <div className="border-t border-line px-4 py-2 md:hidden">
        <GlobalSearch />
      </div>
    </header>
  );
}

export function HelpButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip content="Help">
        <button type="button" className={iconButton} aria-label="Help" onClick={() => setOpen(true)}>
          <CircleHelp className="size-[22px]" strokeWidth={1.6} />
        </button>
      </Tooltip>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader title="Help" description="Getting around LOGIC ONE." />
          <DialogBody className="space-y-5 text-sm text-graphite">
            <div>
              <p className="font-medium text-navy">Keyboard shortcuts</p>
              <ul className="mt-2 space-y-1.5 text-slate">
                <li>
                  <kbd className="border border-line bg-offwhite px-1.5 py-0.5 font-mono text-xs">/</kbd> Focus global search
                </li>
                <li>
                  <kbd className="border border-line bg-offwhite px-1.5 py-0.5 font-mono text-xs">Esc</kbd> Close dialogs, menus and search
                </li>
                <li>
                  <kbd className="border border-line bg-offwhite px-1.5 py-0.5 font-mono text-xs">Tab</kbd> Move between controls
                </li>
              </ul>
            </div>
            <div>
              <p className="font-medium text-navy">About this prototype</p>
              <p className="mt-2 leading-relaxed text-slate">
                LOGIC ONE is running in demo mode. Records are fictional and stored only in this browser. Sign-in, email reminders, file storage and permissions
                are simulated and will be provided by the backend phase. You can restore the original demo data from Settings &gt; General.
              </p>
            </div>
            <div>
              <p className="font-medium text-navy">Need more help?</p>
              <p className="mt-2 text-slate">
                Start with the <Link className="text-teal-strong underline-offset-2 hover:underline" href="/learning/library/c-logic-one" onClick={() => setOpen(false)}>LOGIC ONE Fundamentals</Link> course.
              </p>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}


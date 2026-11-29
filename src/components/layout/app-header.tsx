"use client";

import { formatDistanceToNow } from "date-fns";
import { Bell, ChevronDown, CircleHelp, Grip, LogOut, Menu, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip,
} from "@/components/ui/menus";
import { keys, useAppMutation, useCurrentUser, useNotifications, useRoles } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUiStore } from "@/stores/ui-store";
import type { Notification, RoleKey } from "@/types/domain";
import { BrandLockup } from "./brand";
import { GlobalSearch } from "./global-search";

const iconButton = "relative inline-flex size-10 items-center justify-center text-navy transition-colors hover:bg-offwhite";

function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggle = useThemeStore((s) => s.toggle);
  const dark = theme === "dark";
  return (
    <Tooltip content={dark ? "Switch to light mode" : "Switch to dark mode"}>
      <button type="button" className={iconButton} onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} aria-pressed={dark}>
        {dark ? <Sun className="size-[22px]" strokeWidth={1.6} /> : <Moon className="size-[22px]" strokeWidth={1.6} />}
      </button>
    </Tooltip>
  );
}

function Notifications() {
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

function AppSwitcher() {
  return (
    <Popover>
      <Tooltip content="HIMARK apps">
        <PopoverTrigger className={iconButton} aria-label="HIMARK apps">
          <Grip className="size-[22px]" strokeWidth={1.8} />
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent className="w-[320px] p-4">
        <p className="text-[15px] text-navy">HIMARK product suite</p>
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

function ProfileMenu() {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const { data: roles = [] } = useRoles();
  const roleKey = useSessionStore((s) => s.roleKey);
  const setRole = useSessionStore((s) => s.setRole);
  const signOut = useSessionStore((s) => s.signOut);
  const name = user ? `${user.firstName} ${user.lastName}` : "Demo user";
  const initials = user ? `${user.firstName[0]}${user.lastName[0]}` : "··";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 pl-1 text-navy" aria-label="Open profile menu">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-navy text-[15px] font-medium text-white">{initials}</span>
        <ChevronDown className="hidden size-5 sm:block" strokeWidth={1.6} />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        <div className="px-3 py-2.5">
          <p className="text-sm font-medium text-navy">{name}</p>
          <p className="text-xs text-slate">{user?.jobTitle}</p>
          <p className="mt-0.5 truncate text-xs text-steel">{user?.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Demo role</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={roleKey} onValueChange={(v) => setRole(v as RoleKey)}>
          {roles.map((role) => (
            <DropdownMenuRadioItem key={role.key} value={role.key}>
              {role.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <p className="px-3 pb-2 text-[11px] leading-snug text-steel">Switching roles demonstrates conditional UI only. It is not a security control.</p>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            signOut();
            router.replace("/");
          }}
        >
          <LogOut /> Sign out of demo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
          <BrandLockup className="hidden md:flex" />
          <BrandLockup compact className="md:hidden" />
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
          <ProfileMenu />
        </div>
      </div>
      <div className="border-t border-line px-4 py-2 md:hidden">
        <GlobalSearch />
      </div>
    </header>
  );
}

function HelpButton() {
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


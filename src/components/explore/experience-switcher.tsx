"use client";

import { ChartNoAxesCombined, Check, ChevronDown, Compass, LayoutGrid, LogOut, Settings, UserRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { canAccessSettings } from "@/components/layout/navigation";
import { useCurrentUser, usePermissions } from "@/hooks/use-data";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";

export type Experience = "workspace" | "explore" | "intelligence";

export function useExperience(): Experience {
  const pathname = usePathname();
  return pathname.startsWith("/explore") ? "explore" : pathname.startsWith("/intelligence") ? "intelligence" : "workspace";
}

/**
 * Account menu shared by Workspace and Explore Organisation: employee details,
 * read-only role, experience switching (no re-authentication) and account actions.
 */
export function AccountMenu({ variant = "workspace" }: { variant?: Experience }) {
  const router = useRouter();
  const experience = useExperience();
  const { data: user } = useCurrentUser();
  const { role, can, loading } = usePermissions();
  const signOut = useSessionStore((s) => s.signOut);
  const name = user ? `${user.firstName} ${user.lastName}` : "Signed-in employee";
  const initials = user ? `${user.firstName[0]}${user.lastName[0]}` : "··";

  const item = (target: Experience, label: string, Icon: typeof LayoutGrid, href: string) => (
    <DropdownMenuItem
      onSelect={() => router.push(href)}
      aria-current={experience === target ? "true" : undefined}
      className={cn(experience === target && "bg-mist-soft font-medium text-navy")}
    >
      <Icon /> <span className="flex-1">{label}</span>
      {experience === target ? <Check className="!text-teal" aria-label="Current experience" /> : null}
    </DropdownMenuItem>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 pl-1 text-navy" aria-label="Open profile menu">
        <span className={cn("inline-flex items-center justify-center rounded-full bg-navy font-medium text-white", variant === "explore" ? "size-10 text-sm" : "size-12 text-[15px]")}>{initials}</span>
        <ChevronDown className="hidden size-5 sm:block" strokeWidth={1.6} />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        <div className="px-3 py-2.5">
          <p className="text-sm font-medium text-navy">{name}</p>
          <p className="text-xs text-slate">{user?.jobTitle}</p>
          <p className="mt-0.5 truncate text-xs text-slate">{user?.email}</p>
          {role ? <p className="mt-1.5 inline-flex bg-mist px-2 py-0.5 text-[11px] font-medium text-teal-strong">{role.name}</p> : null}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Switch experience</DropdownMenuLabel>
        {item("workspace", "Workspace", LayoutGrid, "/overview")}
        {item("explore", "Explore Organisation", Compass, "/explore")}
        {!loading && can("intelligence.access") ? item("intelligence", "Intelligence Hub", ChartNoAxesCombined, "/intelligence") : null}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Account</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => router.push("/explore/people/me")}>
          <UserRound /> My Profile
        </DropdownMenuItem>
        {!loading && canAccessSettings(can) ? (
          <DropdownMenuItem onSelect={() => router.push("/settings")}>
            <Settings /> Settings
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          onSelect={() => {
            signOut();
            router.replace("/");
          }}
        >
          <LogOut /> Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

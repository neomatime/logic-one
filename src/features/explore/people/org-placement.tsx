"use client";

import Link from "next/link";
import { Avatar } from "@/components/explore/explore-ui";
import { cn } from "@/lib/utils";
import type { OrgStructure, PeopleProfile } from "@/types/explore";

/** Where a profile sits in the organisation structure. Derived only from the configured chart. */
export interface Placement {
  /** The role in the chart, e.g. "Head of Engineering". */
  role: string;
  /** The unit, e.g. "Engineering" or "HIMARK Mining & Resources". */
  unit: string;
  reportsToId: string | null;
  /** Profiles that report to this person. */
  teamIds: string[];
  /** Label for the team list. */
  teamLabel: string;
  /** Role page for this placement, when the role has one. */
  roleId?: string;
}

const ids = (list: (string | null | undefined)[]) => list.filter((x): x is string => Boolean(x));

export function placementOf(s: OrgStructure | null | undefined, profileId: string): Placement | null {
  if (!s) return null;
  if (s.chief.profileId === profileId) {
    return { role: s.chief.title, unit: "Group", reportsToId: null, teamIds: ids([...s.executives.map((e) => e.profileId), ...s.divisions.map((d) => d.leadProfileId)]), teamLabel: "Direct reports" };
  }
  const exec = s.executives.find((e) => e.profileId === profileId);
  if (exec) return { role: exec.title, unit: "Group executive", reportsToId: s.chief.profileId ?? null, teamIds: [], teamLabel: "" };
  const division = s.divisions.find((d) => d.leadProfileId === profileId);
  if (division) return { role: division.lead, unit: division.name, reportsToId: s.chief.profileId ?? null, teamIds: [], teamLabel: "" };
  const headed = s.departments.find((d) => d.headProfileId === profileId);
  if (headed) {
    const holders = (headed.positions ?? []).map((p) => p.holderProfileId).filter((x): x is string => Boolean(x));
    return { role: headed.head, unit: headed.name, reportsToId: null, teamIds: [...new Set([...holders, ...(headed.memberProfileIds ?? [])])], teamLabel: `${headed.name} team`, roleId: `${headed.id}-head` };
  }
  const member = s.departments.find((d) => d.memberProfileIds?.includes(profileId));
  if (member) return { role: "Team member", unit: member.name, reportsToId: member.headProfileId ?? null, teamIds: [], teamLabel: "" };
  const holding = s.departments.find((d) => d.positions?.some((p) => p.holderProfileId === profileId));
  if (holding) {
    const position = holding.positions.find((p) => p.holderProfileId === profileId)!;
    return { role: position.title, unit: holding.name, reportsToId: holding.headProfileId ?? null, teamIds: [], teamLabel: "", roleId: position.id };
  }
  return null;
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
}

/** Compact, hard-edged person link: monogram, name and optional title. */
export function PersonChip({ person, showTitle = true, inverse, size = "sm", className }: { person: PeopleProfile; showTitle?: boolean; inverse?: boolean; size?: "sm" | "md" | "lg"; className?: string }) {
  const avatar = { sm: "size-9 text-[11px]", md: "size-12 text-sm", lg: "size-16 text-base" }[size];
  return (
    <Link href={`/explore/people/${person.id}`} className={cn("group flex min-w-0 items-center gap-3", className)}>
      <Avatar name={person.name} image={person.photo} className={cn(avatar, "transition-opacity group-hover:opacity-90")} />
      <span className="min-w-0">
        <span className={cn("block font-medium leading-snug group-hover:underline", size === "sm" ? "text-sm" : "text-[15px]", inverse ? "text-white" : "text-navy")}>{person.name}</span>
        {showTitle ? <span className={cn("block text-xs leading-snug", inverse ? "text-white/75" : "text-slate")}>{person.title}</span> : null}
      </span>
    </Link>
  );
}

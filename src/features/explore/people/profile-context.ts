import type { OrgChartDepartment, OrgStructure, PeopleProfile, Vacancy } from "@/types/explore";
import { departmentRoles, headRoleId } from "./org-roles";
import { placementOf } from "./org-placement";

/**
 * Everything the employee profile page derives from the organisation structure.
 * All relationships come from `OrgStructure`; only profiles the viewer may see are returned.
 */

export interface TeamMember {
  profile: PeopleProfile;
  /** Role in the team, e.g. "Head of Engineering", a position title, or "Team member". */
  teamRole: string;
}

export interface ProfileTeam {
  /** Department (team) the person belongs to, when they belong to one. */
  department: OrgChartDepartment | null;
  name: string;
  description: string | null;
  members: TeamMember[];
  /** Person the profile reports to, when visible. */
  manager: PeopleProfile | null;
  /** Role title the person reports to, e.g. "Head of Engineering". */
  reportsToRole: string | null;
  reportsToRoleId: string | null;
}

/** The department a profile belongs to: as head, position holder or member. */
export function departmentOf(s: OrgStructure | null | undefined, profileId: string): OrgChartDepartment | null {
  if (!s) return null;
  return (
    s.departments.find(
      (d) => d.headProfileId === profileId || (d.positions ?? []).some((p) => p.holderProfileId === profileId) || (d.memberProfileIds ?? []).includes(profileId),
    ) ?? null
  );
}

export function teamOf(s: OrgStructure | null | undefined, profile: PeopleProfile, visible: Map<string, PeopleProfile>): ProfileTeam {
  const dept = departmentOf(s, profile.id);
  if (s && dept) {
    const entries: [string | null | undefined, string][] = [
      [dept.headProfileId, dept.head],
      ...(dept.positions ?? []).map((p): [string | null | undefined, string] => [p.holderProfileId, p.title]),
      ...(dept.memberProfileIds ?? []).map((id): [string, string] => [id, "Team member"]),
    ];
    const seen = new Set<string>();
    const members: TeamMember[] = [];
    for (const [id, teamRole] of entries) {
      const p = id ? visible.get(id) : undefined;
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      members.push({ profile: p, teamRole });
    }
    const isHead = dept.headProfileId === profile.id;
    const executive = isHead && dept.reportsToExecutiveId ? s.executives.find((e) => e.id === dept.reportsToExecutiveId) : undefined;
    const managerId = isHead ? (executive?.profileId ?? null) : (dept.headProfileId ?? null);
    return {
      department: dept,
      name: dept.name,
      description: dept.headPurpose ?? null,
      members,
      manager: managerId && managerId !== profile.id ? (visible.get(managerId) ?? null) : null,
      reportsToRole: isHead ? (executive?.title ?? null) : dept.head,
      reportsToRoleId: isHead ? null : headRoleId(dept),
    };
  }
  // Leaders outside a department: direct reports from the chart, if any.
  const placement = placementOf(s, profile.id);
  const members = (placement?.teamIds ?? [])
    .map((id) => visible.get(id))
    .filter((p): p is PeopleProfile => Boolean(p))
    .map((p) => ({ profile: p, teamRole: "Direct report" }));
  return {
    department: null,
    name: placement?.unit ?? profile.department,
    description: null,
    members,
    manager: placement?.reportsToId ? (visible.get(placement.reportsToId) ?? null) : null,
    reportsToRole: placement?.reportsToId ? (s?.chief.title ?? null) : null,
    reportsToRoleId: null,
  };
}

export interface RoleSummary {
  roleTitle: string | null;
  roleId: string | null;
  overview: string | null;
  responsibilities: string[];
}

/** The profile's own words first; otherwise the role it holds in the organisation structure. Never invented. */
export function roleSummary(s: OrgStructure | null | undefined, profile: PeopleProfile): RoleSummary {
  // Head roles and positions alike.
  const role = s ? (s.departments.flatMap((d) => departmentRoles(s, d)).find((r) => r.holderId === profile.id) ?? null) : null;
  return {
    roleTitle: role?.title ?? null,
    roleId: role?.id ?? null,
    overview: profile.roleOverview?.trim() || role?.purpose?.trim() || null,
    responsibilities: profile.responsibilities?.length ? profile.responsibilities : (role?.responsibilities ?? []),
  };
}

/** Published vacancies in any of the given departments. */
export function openRolesFor(vacancies: Vacancy[], departmentNames: (string | null | undefined)[]): Vacancy[] {
  const names = new Set(departmentNames.filter((n): n is string => Boolean(n)));
  return vacancies.filter((v) => v.status === "published" && names.has(v.department));
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

/* Links ------------------------------------------------------------------- */

const fixed = (n: number) => n.toFixed(5);

/** OpenStreetMap embed with a pin at the office. */
export function osmEmbedUrl(lat: number, lng: number, span = 0.012) {
  const bbox = [lng - span, lat - span * 0.6, lng + span, lat + span * 0.6].map(fixed).join("%2C");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${fixed(lat)}%2C${fixed(lng)}`;
}

/** OpenStreetMap directions to the office (the visitor enters a starting point). */
export function osmDirectionsUrl(lat: number, lng: number) {
  return `https://www.openstreetmap.org/directions?route=%3B${fixed(lat)}%2C${fixed(lng)}`;
}

/** Microsoft Teams chat with a colleague. */
export function teamsChatUrl(email: string) {
  return `https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(email)}`;
}

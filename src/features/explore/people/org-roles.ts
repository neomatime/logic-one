import type { OrgChartDepartment, OrgStructure } from "@/types/explore";

/** A role in the organogram that has its own page: a department head or a position. */
export interface OrgRole {
  id: string;
  kind: "head" | "position";
  title: string;
  department: OrgChartDepartment;
  purpose: string;
  responsibilities: string[];
  holderId: string | null;
  /** Who the role reports to. `roleId` is set when that role has its own page. */
  reportsTo: { title: string; holderId: string | null; roleId: string | null } | null;
}

export const headRoleId = (d: Pick<OrgChartDepartment, "id">) => `${d.id}-head`;
export const rolePath = (roleId: string) => `/explore/people/roles/${roleId}`;

function headRole(s: OrgStructure, d: OrgChartDepartment): OrgRole {
  const exec = s.executives.find((e) => e.id === d.reportsToExecutiveId) ?? null;
  return {
    id: headRoleId(d),
    kind: "head",
    title: d.head,
    department: d,
    purpose: d.headPurpose ?? "",
    responsibilities: d.headResponsibilities ?? [],
    holderId: d.headProfileId ?? null,
    reportsTo: exec ? { title: exec.title, holderId: exec.profileId ?? null, roleId: null } : null,
  };
}

/** All roles in a department: the head first, then its positions in chart order. */
export function departmentRoles(s: OrgStructure, d: OrgChartDepartment): OrgRole[] {
  const head = headRole(s, d);
  return [
    head,
    ...(d.positions ?? []).map((p) => ({
      id: p.id,
      kind: "position" as const,
      title: p.title,
      department: d,
      purpose: p.purpose,
      responsibilities: p.responsibilities,
      holderId: p.holderProfileId ?? null,
      reportsTo: { title: d.head, holderId: d.headProfileId ?? null, roleId: head.id },
    })),
  ];
}

export function findRole(s: OrgStructure | null | undefined, roleId: string): OrgRole | null {
  if (!s) return null;
  for (const d of s.departments) {
    const role = departmentRoles(s, d).find((r) => r.id === roleId);
    if (role) return role;
  }
  return null;
}

/** Positions (not head roles) a profile holds. */
export function positionsHeldBy(s: OrgStructure | null | undefined, profileId: string): OrgRole[] {
  if (!s) return [];
  return s.departments.flatMap((d) => departmentRoles(s, d).filter((r) => r.kind === "position" && r.holderId === profileId));
}

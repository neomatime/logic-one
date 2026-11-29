"use client";

import { useDepartments, useKpiAgreements, useObligations, useOrganisation, usePermissions, useTeamSnapshot } from "@/hooks/use-data";
import type { User } from "@/types/domain";
import { memberCapacity, memberDelivery, memberKpi, memberObligations, openSupportActions, periodWindow, type MemberCapacity, type MemberDelivery, type MemberKpi, type PeriodKey } from "../services/capacity";

export interface TeamMemberRow {
  user: User;
  department: string;
  capacity: MemberCapacity;
  delivery: MemberDelivery;
  kpi: MemberKpi;
  obligations: { training: number; compliance: number };
  openActions: number;
  commitments: number;
}

/** Loads authorised team data and derives every dashboard value from records. */
export function useTeamData(period: PeriodKey) {
  const snapshot = useTeamSnapshot();
  const agreements = useKpiAgreements();
  const obligations = useObligations();
  const org = useOrganisation();
  const departments = useDepartments();
  const { can, loading } = usePermissions();
  const authorised = can("performance.manage-team") || can("kpi.manage-team");
  const queries = [snapshot, agreements, obligations, org, departments];
  const ready = queries.every((q) => q.isSuccess);
  const range = periodWindow(period);
  const rows: TeamMemberRow[] = ready
    ? snapshot.data!.members.map((user) => {
        const capacity = memberCapacity(user, { items: snapshot.data!.items, profiles: snapshot.data!.profiles, availability: snapshot.data!.availability }, range, org.data!);
        const delivery = memberDelivery(user.id, snapshot.data!.items, snapshot.data!.entries, range);
        return {
          user,
          department: departments.data!.find((d) => d.id === user.departmentId)?.name ?? "—",
          capacity,
          delivery,
          kpi: memberKpi(user.id, agreements.data!),
          obligations: memberObligations(user.id, obligations.data!),
          openActions: openSupportActions(snapshot.data!.supportActions, user.id).length,
          commitments: snapshot.data!.items.filter((t) => t.userId === user.id && ["not-started", "in-progress", "blocked"].includes(t.status)).length,
        };
      })
    : [];
  return { queries, ready, rows, range, snapshot: snapshot.data, org: org.data, departments: departments.data ?? [], authorised, permissionsLoading: loading };
}

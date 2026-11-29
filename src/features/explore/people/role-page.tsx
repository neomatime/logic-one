"use client";

import { ArrowLeft, ArrowRight, Briefcase, MapPin, Pencil } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/common/states";
import { Container, EmployeeGate, Eyebrow } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/display";
import { sectionVisible } from "@/lib/organisation-config";
import { cn } from "@/lib/utils";
import { useExploreAccess, useExploreConfig, useExplorePeople, useExploreVacancies } from "../hooks";
import { PersonChip } from "./org-placement";
import { departmentRoles, findRole, rolePath } from "./org-roles";

/**
 * Position profile: what a role is for, what it does, who it reports to and who holds it.
 * The holder is shown only when their people profile is visible to this viewer.
 */
export function RolePage({ roleId }: { roleId: string }) {
  const config = useExploreConfig();
  const people = useExplorePeople();
  const vacancies = useExploreVacancies();
  const { signedIn, canConfigure } = useExploreAccess();
  const c = config.data;
  if (!c || people.isPending) return <Container className="space-y-4 py-16" role="status" aria-label="Loading"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "people", signedIn)) return <EmployeeGate title="Our People" />;
  const s = c.structure && !c.structure.hidden ? c.structure : null;
  const role = findRole(s, roleId);
  if (!s || !role) return <Container className="py-20"><EmptyState title="Role not found" description="This role is not part of the current organisation structure." action={<Button asChild variant="secondary"><Link href="/explore/people">Our People</Link></Button>} /></Container>;

  const visible = new Map((people.data ?? []).filter((p) => p.status === "published").map((p) => [p.id, p]));
  const who = (id: string | null) => (id ? visible.get(id) : undefined);
  const holder = who(role.holderId);
  const manager = role.reportsTo ? who(role.reportsTo.holderId) : undefined;
  const siblings = departmentRoles(s, role.department).filter((r) => r.kind === "position" && r.id !== role.id);
  const openRoles = (vacancies.data ?? []).filter((v) => v.status === "published" && v.department === role.department.name);

  return (
    <Container className="py-14">
      <Link href="/explore/people" className="inline-flex items-center gap-2 text-sm text-slate hover:text-navy"><ArrowLeft className="size-4" /> Our People</Link>
      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_340px]">
        <article>
          <Eyebrow>{role.department.name}{role.kind === "head" ? " · Department head" : ""}</Eyebrow>
          <h1 className="text-4xl leading-[1.1] font-light tracking-[-0.02em] text-navy md:text-5xl">{role.title}</h1>
          {role.purpose ? <p className="mt-5 max-w-2xl text-[18px] leading-relaxed text-graphite">{role.purpose}</p> : null}
          {role.responsibilities.length ? (
            <>
              <h2 className="mt-10 text-xl font-light text-navy">Responsibilities</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] text-graphite marker:text-navy">{role.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul>
            </>
          ) : null}

          <section aria-label={role.kind === "head" ? "Positions in this department" : "Other positions in this department"} className="mt-12 border-t border-line pt-8">
            <h2 className="text-xl font-light text-navy">{role.kind === "head" ? `Positions in ${role.department.name}` : `Other positions in ${role.department.name}`}</h2>
            {siblings.length ? (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {siblings.map((r) => {
                  const h = who(r.holderId);
                  return (
                    <li key={r.id}>
                      <Link href={rolePath(r.id)} className="group flex h-full flex-col justify-between gap-3 border border-line bg-white p-4 transition-colors hover:border-steel">
                        <span className="flex items-start justify-between gap-3 text-[15px] text-navy group-hover:text-teal-strong">{r.title}<ArrowRight className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden /></span>
                        {h ? <span className="text-sm text-slate">{h.name}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-3 text-sm text-slate">No other positions are listed.</p>}
          </section>
        </article>

        <aside className="h-fit space-y-6 border border-line p-6 lg:sticky lg:top-24">
          <RoleFact label="Held by">
            {holder ? <PersonChip person={holder} size="md" /> : <p className="text-sm text-slate">{canConfigure ? "Not assigned. Link a profile in Settings." : "Not listed"}</p>}
          </RoleFact>
          {role.reportsTo ? (
            <RoleFact label="Reports to">
              {role.reportsTo.roleId ? <Link href={rolePath(role.reportsTo.roleId)} className="text-[15px] text-navy hover:text-teal-strong">{role.reportsTo.title}</Link> : <p className="text-[15px] text-navy">{role.reportsTo.title}</p>}
              {manager ? <PersonChip className="mt-2" person={manager} /> : null}
            </RoleFact>
          ) : null}
          <RoleFact label="Department">
            <p className="text-[15px] text-navy">{role.department.name}</p>
          </RoleFact>
          {openRoles.length ? (
            <RoleFact label="Open roles in this department">
              <ul className="space-y-2">
                {openRoles.slice(0, 3).map((v) => (
                  <li key={v.id}><Link href={`/explore/careers/${v.id}`} className="group block text-sm"><span className="flex items-center gap-1.5 text-navy group-hover:text-teal-strong"><Briefcase className="size-3.5" aria-hidden />{v.title}</span><span className="flex items-center gap-1.5 text-xs text-slate"><MapPin className="size-3" aria-hidden />{v.location}</span></Link></li>
                ))}
              </ul>
            </RoleFact>
          ) : null}
          {canConfigure ? <Button asChild variant="secondary" size="sm" className="w-full"><Link href="/settings/structure"><Pencil /> Edit in Settings</Link></Button> : null}
        </aside>
      </div>
    </Container>
  );
}

function RoleFact({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(className)}>
      <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-slate uppercase">{label}</p>
      {children}
    </div>
  );
}


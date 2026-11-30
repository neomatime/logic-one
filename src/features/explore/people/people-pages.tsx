"use client";

import { Lock, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, NoResults } from "@/components/common/states";
import { AdminControls, Container, EmployeeGate, Eyebrow, PageIntro, Portrait } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { sectionVisible } from "@/lib/organisation-config";
import { repositories } from "@/lib/repositories";
import type { PeopleProfile } from "@/types/explore";
import { useExploreAccess, useExploreConfig, useExplorePeople } from "../hooks";
import { Organogram } from "./organogram";
import { PersonDialog } from "./profile-dialogs";

function PersonCard({ p, admin, onEdit }: { p: PeopleProfile; admin: boolean; onEdit: () => void }) {
  const status = useAppMutation({ mutationFn: (s: PeopleProfile["status"]) => repositories.explore.setPersonStatus(p.id, s), invalidate: ["explore"], success: "Profile updated" });
  return (
    <li className="group">
      <Link href={`/explore/people/${p.id}`} className="block">
        <Portrait name={p.name} image={p.photo} className="transition-opacity duration-200 group-hover:opacity-90" />
        <p className="mt-3 text-[15px] text-navy group-hover:text-teal-strong">{p.name}</p>
        <p className="text-sm text-slate">{p.title}</p>
        <p className="text-xs text-slate">{p.department}</p>
      </Link>
      {admin ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <AdminControls status={p.status} label={p.name} onEdit={onEdit} onStatus={(s) => status.mutate(s as PeopleProfile["status"])} />
          {!p.visibleToPublic ? <Badge tone="info"><Lock className="size-3" /> Employees only</Badge> : null}
        </div>
      ) : null}
    </li>
  );
}

export function PeopleDirectory() {
  const config = useExploreConfig();
  const people = useExplorePeople();
  const { signedIn, canContent } = useExploreAccess();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [division, setDivision] = useState("");
  const [status, setStatus] = useState("published");
  const [editing, setEditing] = useState<{ person?: PeopleProfile } | null>(null);
  const c = config.data;
  if (!c) return <Container className="py-16"><Skeleton className="h-64" /></Container>;
  if (!sectionVisible(c, "people", signedIn)) return <EmployeeGate title="Our People" />;

  const all = people.data ?? [];
  const rows = all.filter(
    (p) =>
      (!canContent || !status || p.status === status) &&
      (!department || p.department === department) &&
      (!division || p.division === division) &&
      (!query || `${p.name} ${p.title} ${p.expertise.join(" ")}`.toLowerCase().includes(query.toLowerCase())),
  );
  const leaders = rows.filter((p) => p.isLeader).sort((a, b) => a.order - b.order);
  const others = rows.filter((p) => !p.isLeader).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

  return (
    <>
      <PageIntro eyebrow="Our people" title={`The people of ${c.shortName}`} description="Consultants, engineers, designers and specialists who share a commitment to doing excellent work.">
        {canContent ? <Button className="mt-6" onClick={() => setEditing({})}><Plus /> Add profile</Button> : null}
      </PageIntro>
      {c.structure && !c.structure.hidden ? <Organogram config={c} structure={c.structure} people={all.filter((p) => p.status === "published")} /> : null}
      <Container>
        <div className="mt-14"><Eyebrow>Directory</Eyebrow></div>
        <div className="flex flex-col gap-3 border-y border-line py-4 md:flex-row">
          <SearchField className="md:w-80" value={query} onChange={setQuery} label="Search people" placeholder="Search by name, role or expertise..." />
          <Select aria-label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="md:w-52"><option value="">All departments</option>{c.departments.map((d) => <option key={d}>{d}</option>)}</Select>
          <Select aria-label="Division" value={division} onChange={(e) => setDivision(e.target.value)} className="md:w-56"><option value="">All divisions</option>{c.divisions.map((d) => <option key={d.id}>{d.name}</option>)}</Select>
          {canContent ? <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="md:w-40"><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></Select> : null}
        </div>

        {people.isPending ? (
          <div className="grid gap-6 py-10 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-label="Loading">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>
        ) : rows.length === 0 ? (
          all.length ? <NoResults className="py-16" onReset={() => { setQuery(""); setDepartment(""); setDivision(""); }} /> : <EmptyState icon={Users} title="No profiles yet" />
        ) : (
          <>
            {leaders.length ? (
              <section aria-label="Leadership" className="py-12">
                <Eyebrow>Leadership</Eyebrow>
                <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{leaders.map((p) => <PersonCard key={p.id} p={p} admin={canContent} onEdit={() => setEditing({ person: p })} />)}</ul>
              </section>
            ) : null}
            {others.length ? (
              <section aria-label="Team" className="border-t border-line py-12">
                <Eyebrow>Our team</Eyebrow>
                <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{others.map((p) => <PersonCard key={p.id} p={p} admin={canContent} onEdit={() => setEditing({ person: p })} />)}</ul>
              </section>
            ) : null}
          </>
        )}
      </Container>
      {editing ? <PersonDialog config={c} person={editing.person} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </>
  );
}

export { PersonDetail } from "./person-profile";

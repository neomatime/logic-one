"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { Bell, Building2, GraduationCap, KeyRound, Layers, MoreHorizontal, Pencil, Plug, Plus, ScrollText, ShieldCheck, Trash2, UserPlus, Users, BarChart3 } from "lucide-react";
import { notFound } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { DataTable } from "@/components/common/data-table";
import { SearchField } from "@/components/common/search-field";
import { StatusBadge } from "@/components/common/section";
import { QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Switch } from "@/components/ui/menus";
import { KpiSettingsPanel } from "@/features/kpis/components/kpi-settings";
import { COLLECTION_LABELS } from "@/features/learning/components/course-dialogs";
import { useAppMutation, useAuditEvents, useCourses, useDepartments, useExternalTraining, useIntegrations, useOrganisation, usePermissions, usePreferences, useRoles, useUsers } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { Organisation, Permission, Role, RoleKey, User } from "@/types/domain";
import { SettingsPanel, SettingsShell } from "./settings-shell";
import { BrandingSettings } from "./branding-settings";
import { StructureSettings } from "./structure-settings";
import { HubSettings } from "./hub-settings";
import { DocumentSettings } from "./document-settings";

const PERMISSION_LABELS: Record<Permission, string> = {
  "documents.manage": "Manage documents & folders",
  "documents.purge": "Permanently delete documents",
  "learning.author": "Author courses & assessments",
  "learning.assign": "Assign learning & schedule sessions",
  "compliance.manage": "Manage policies & compliance records",
  "compliance.assign": "Assign compliance obligations",
  "performance.manage-team": "View team performance",
  "performance.review": "Conduct performance reviews",
  "people.manage": "Manage people records",
  "settings.manage": "Manage organisation settings",
  "audit.view": "View the audit log",
  "kpi.manage-team": "Create & approve team KPI agreements",
  "kpi.oversee": "Oversee KPI processes & disputes",
  "kpi.configure": "Configure KPI cycles & templates",
  "explore.content": "Edit Explore content (story, people, culture, news)",
  "explore.careers": "Manage vacancies",
  "explore.shop": "Manage shop products",
  "explore.awards": "Run awards, review nominations & announce winners",
  "explore.configure": "Configure organisation & Explore modules",
  "intelligence.access": "Intelligence Hub: access (executives & administrators)",
  "intelligence.finance": "Intelligence Hub: view financial data",
  "intelligence.workforce": "Intelligence Hub: view workforce data",
  "intelligence.publish": "Intelligence Hub: publish reports & record insights",
  "intelligence.data": "Intelligence Hub: manage datasets, sources & schedules",
};

/* People & Access ------------------------------------------------------------------ */

const userSchema = z.object({
  firstName: z.string().trim().min(1, "Required"),
  lastName: z.string().trim().min(1, "Required"),
  email: z.email("Enter a valid email address"),
  jobTitle: z.string().trim().min(2, "Required"),
  departmentId: z.string().min(1, "Choose a department"),
  roleKey: z.enum(["employee", "manager", "hr", "compliance-officer", "content-admin", "system-admin"]),
  employmentStartDate: z.string().min(1, "Enter the start date"),
});

function UserDialog({ open, onOpenChange, user, roles }: { open: boolean; onOpenChange: (o: boolean) => void; user?: User; roles: Role[] }) {
  const departments = useDepartments();
  const form = useForm<z.infer<typeof userSchema>>({
    resolver: zodResolver(userSchema),
    values: user
      ? { firstName: user.firstName, lastName: user.lastName, email: user.email, jobTitle: user.jobTitle, departmentId: user.departmentId, roleKey: user.roleKey, employmentStartDate: formatDate(user.employmentStartDate, "yyyy-MM-dd") }
      : { firstName: "", lastName: "", email: "", jobTitle: "", departmentId: "", roleKey: "employee", employmentStartDate: "" },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof userSchema>) => {
      const input = { ...v, employmentStartDate: new Date(v.employmentStartDate).toISOString() };
      return user ? repositories.organisation.updateUser(user.id, input) : repositories.organisation.createUser(input);
    },
    invalidate: ["organisation"],
    success: user ? "User updated" : "Demo user added",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={user ? "Edit user" : "Add demo user"} description="Fictional demo accounts only. Never enter real employee data in this prototype." />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="First name" htmlFor="u-first" error={e.firstName?.message}><Input id="u-first" {...form.register("firstName")} /></FormField>
            <FormField label="Last name" htmlFor="u-last" error={e.lastName?.message}><Input id="u-last" {...form.register("lastName")} /></FormField>
            <FormField label="Email" htmlFor="u-email" error={e.email?.message}><Input id="u-email" type="email" {...form.register("email")} /></FormField>
            <FormField label="Job title" htmlFor="u-title" error={e.jobTitle?.message}><Input id="u-title" {...form.register("jobTitle")} /></FormField>
            <FormField label="Department" htmlFor="u-dept" error={e.departmentId?.message}>
              <Select id="u-dept" {...form.register("departmentId")}><option value="">Choose a department</option>{(departments.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
            </FormField>
            <FormField label="Role" htmlFor="u-role"><Select id="u-role" {...form.register("roleKey")}>{roles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</Select></FormField>
            <FormField label="Employment start date" htmlFor="u-start" error={e.employmentStartDate?.message} hint="Drives the annual declaration due date."><Input id="u-start" type="date" {...form.register("employmentStartDate")} /></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={mutation.isPending}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PeopleSection() {
  const users = useUsers();
  const roles = useRoles();
  const departments = useDepartments();
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ user?: User } | null>(null);
  const [deactivating, setDeactivating] = useState<User | null>(null);
  const [newDept, setNewDept] = useState("");
  const [deletingDept, setDeletingDept] = useState<string | null>(null);
  const setStatus = useAppMutation({ mutationFn: (v: { id: string; status: User["status"] }) => repositories.organisation.updateUser(v.id, { status: v.status }), invalidate: ["organisation"], success: (u) => `${u.firstName} ${u.lastName} is now ${u.status}` });
  const setPerms = useAppMutation({ mutationFn: (v: { id: string; permissions: Permission[] }) => repositories.organisation.updateRolePermissions(v.id, v.permissions), invalidate: ["organisation"], success: "Role permissions updated" });
  const addDept = useAppMutation({ mutationFn: (name: string) => repositories.organisation.createDepartment(name), invalidate: ["organisation"], success: "Department added", onSuccess: () => setNewDept("") });
  const removeDept = useAppMutation({ mutationFn: (id: string) => repositories.organisation.deleteDepartment(id), invalidate: ["organisation"], success: "Department removed" });
  const dept = (id: string) => departments.data?.find((d) => d.id === id)?.name ?? "—";
  const role = (k: RoleKey) => roles.data?.find((r) => r.key === k)?.name ?? k;

  const columns: ColumnDef<User, unknown>[] = [
    { id: "name", header: "Name", accessorFn: (u) => `${u.firstName} ${u.lastName}`, cell: ({ row }) => <span><span className="block text-navy">{row.original.firstName} {row.original.lastName}</span><span className="block text-xs text-slate">{row.original.email}</span></span> },
    { id: "title", header: "Job title", accessorFn: (u) => u.jobTitle },
    { id: "dept", header: "Department", accessorFn: (u) => dept(u.departmentId) },
    { id: "role", header: "Role", accessorFn: (u) => role(u.roleKey), cell: ({ getValue }) => <Badge tone="teal">{getValue() as string}</Badge> },
    { id: "start", header: "Started", accessorFn: (u) => u.employmentStartDate, cell: ({ row }) => formatDate(row.original.employmentStartDate) },
    { id: "status", header: "Status", accessorFn: (u) => u.status, cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, size: 48,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Actions for ${row.original.firstName} ${row.original.lastName}`}><MoreHorizontal className="size-5" /></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => setDialog({ user: row.original })}><Pencil /> Edit</DropdownMenuItem>
            {row.original.status === "deactivated" ? (
              <DropdownMenuItem onSelect={() => setStatus.mutate({ id: row.original.id, status: "active" })}>Reactivate</DropdownMenuItem>
            ) : (
              <DropdownMenuItem destructive onSelect={() => setDeactivating(row.original)}><Trash2 /> Deactivate</DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <QueryBoundary queries={[users, roles, departments]} skeleton={<TableSkeleton />}>
      {() => (
        <div className="space-y-5">
          <SettingsPanel title="Users" description="Fictional demo accounts." icon={Users} action={<div className="flex gap-2"><SearchField className="w-56" value={query} onChange={setQuery} label="Search users" placeholder="Search users..." /><Button onClick={() => setDialog({})}><UserPlus /> Add user</Button></div>}>
            <DataTable caption="Users" data={users.data!.filter((u) => `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(query.toLowerCase()))} columns={columns} getRowId={(u) => u.id} initialSorting={[{ id: "name", desc: false }]} />
          </SettingsPanel>
          <div id="roles" className="scroll-mt-28">
            <SettingsPanel title="Roles & Permissions" description="Demonstrates conditional UI only. Real access control is enforced by the backend." icon={KeyRound}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                  <caption className="sr-only">Role permissions</caption>
                  <thead><tr className="border-b border-line bg-offwhite"><th scope="col" className="px-3 py-2.5 text-left text-[11px] font-medium tracking-wider text-slate uppercase">Permission</th>{roles.data!.map((r) => <th key={r.id} scope="col" className="px-2 py-2.5 text-center text-[11px] font-medium tracking-wider text-slate uppercase">{r.name}</th>)}</tr></thead>
                  <tbody>
                    {(Object.keys(PERMISSION_LABELS) as Permission[]).map((p) => (
                      <tr key={p} className="border-b border-line">
                        <th scope="row" className="px-3 py-2.5 text-left font-normal text-graphite">{PERMISSION_LABELS[p]}</th>
                        {roles.data!.map((r) => (
                          <td key={r.id} className="px-2 py-2.5 text-center">
                            <Checkbox
                              className="mx-auto"
                              aria-label={`${r.name}: ${PERMISSION_LABELS[p]}`}
                              checked={r.permissions.includes(p)}
                              disabled={r.key === "system-admin" || setPerms.isPending}
                              onCheckedChange={(v) => setPerms.mutate({ id: r.id, permissions: v ? [...r.permissions, p] : r.permissions.filter((x) => x !== p) })}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SettingsPanel>
          </div>
          <div id="departments" className="scroll-mt-28">
            <SettingsPanel title="Teams & Departments" icon={Building2}>
              <ul className="divide-y divide-line border border-line">
                {departments.data!.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="flex-1 text-navy">{d.name}</span>
                    <span className="text-xs text-slate">{users.data!.filter((u) => u.departmentId === d.id && u.status !== "deactivated").length} people</span>
                    <Button size="icon-sm" variant="ghost" aria-label={`Delete ${d.name}`} onClick={() => setDeletingDept(d.id)}><Trash2 /></Button>
                  </li>
                ))}
              </ul>
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newDept.trim().length >= 2) addDept.mutate(newDept.trim()); }}>
                <Input aria-label="New department name" placeholder="New department" value={newDept} onChange={(e) => setNewDept(e.target.value)} className="max-w-xs" />
                <Button type="submit" variant="secondary" disabled={newDept.trim().length < 2} pending={addDept.isPending}><Plus /> Add</Button>
              </form>
            </SettingsPanel>
          </div>
          <UserDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} user={dialog?.user} roles={roles.data!} />
          <ConfirmationDialog open={!!deactivating} onOpenChange={(o) => !o && setDeactivating(null)} destructive title="Deactivate user?" description={`${deactivating?.firstName} ${deactivating?.lastName} will no longer be counted as an active employee. Their records are kept.`} confirmLabel="Deactivate" onConfirm={() => setStatus.mutateAsync({ id: deactivating!.id, status: "deactivated" })} />
          <ConfirmationDialog open={!!deletingDept} onOpenChange={(o) => !o && setDeletingDept(null)} destructive title="Delete department?" description="Departments with active people cannot be deleted." confirmLabel="Delete" onConfirm={() => removeDept.mutateAsync(deletingDept!)} />
        </div>
      )}
    </QueryBoundary>
  );
}

/* Organisation-level option panels -------------------------------------------------- */

function useOrgSave() {
  return useAppMutation({ mutationFn: (patch: Partial<Organisation>) => repositories.organisation.updateOrganisation(patch), invalidate: ["organisation"], success: "Settings saved" });
}

function NumberSetting({ id, label, value, min, max, onSave, suffix, hint }: { id: string; label: string; value: number; min: number; max: number; onSave: (v: number) => void; suffix?: string; hint?: string }) {
  const [v, setV] = useState(String(value));
  const n = Number(v);
  const valid = v !== "" && Number.isFinite(n) && n >= min && n <= max;
  return (
    <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
      <FormField label={label} htmlFor={id} error={valid ? undefined : `Enter a value between ${min} and ${max}`} hint={hint}>
        <div className="flex items-center gap-2"><Input id={id} type="number" min={min} max={max} value={v} onChange={(e) => setV(e.target.value)} className="max-w-40" />{suffix ? <span className="text-sm text-slate">{suffix}</span> : null}</div>
      </FormField>
      <Button variant="secondary" disabled={!valid || n === value} onClick={() => onSave(n)}>Save</Button>
    </div>
  );
}

function LearningSection() {
  const org = useOrganisation();
  const courses = useCourses();
  const training = useExternalTraining();
  const save = useOrgSave();
  return (
    <QueryBoundary queries={[org, courses, training]}>
      {() => {
        const providers = Array.from(new Set(training.data!.map((t) => t.provider))).sort();
        return (
          <div className="grid gap-5 xl:grid-cols-3">
            <SettingsPanel title="Learning Categories" description="Library collections and their published courses." icon={Layers}>
              <ul className="divide-y divide-line">
                {Object.entries(COLLECTION_LABELS).map(([k, label]) => (
                  <li key={k} className="flex justify-between py-2.5 text-sm"><span className="text-navy">{label}</span><Badge tone="teal">{courses.data!.filter((c) => c.collection === k && c.status === "published").length} courses</Badge></li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-slate">Courses are added to categories from the Learning Library.</p>
            </SettingsPanel>
            <div id="providers" className="scroll-mt-28">
              <SettingsPanel title="External Training Providers" description="Providers used in development records." icon={GraduationCap}>
                <ul className="max-h-72 divide-y divide-line overflow-y-auto text-sm">{providers.map((p) => <li key={p} className="py-2 text-graphite">{p}</li>)}</ul>
              </SettingsPanel>
            </div>
            <div id="assessments" className="scroll-mt-28">
              <SettingsPanel title="Assessment Rules" description="Defaults for new assessments." icon={ShieldCheck}>
                <div className="space-y-4">
                  <NumberSetting id="pass-mark" label="Default pass mark" suffix="%" value={org.data!.assessmentPassMark} min={1} max={100} onSave={(v) => save.mutate({ assessmentPassMark: v })} />
                  <NumberSetting id="attempts" label="Default maximum attempts" value={org.data!.assessmentMaxAttempts} min={1} max={10} onSave={(v) => save.mutate({ assessmentMaxAttempts: v })} />
                </div>
              </SettingsPanel>
            </div>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

function PerformanceSection() {
  const org = useOrganisation();
  const save = useOrgSave();
  return (
    <QueryBoundary queries={[org]}>
      {() => (
        <div className="grid gap-5 xl:grid-cols-2">
          <SettingsPanel title="Review Cycles & Goals" icon={BarChart3}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Performance cycle" htmlFor="cycle"><Select id="cycle" value={org.data!.performanceCycle} onChange={(e) => save.mutate({ performanceCycle: e.target.value as Organisation["performanceCycle"] })}><option value="annual">Annual</option><option value="biannual">Biannual</option><option value="quarterly">Quarterly</option></Select></FormField>
              <FormField label="Goal framework" htmlFor="framework"><Select id="framework" value={org.data!.goalFramework} onChange={(e) => save.mutate({ goalFramework: e.target.value as Organisation["goalFramework"] })}><option>OKRs</option><option>KPIs</option></Select></FormField>
            </div>
          </SettingsPanel>
          <SettingsPanel title="Development Configuration" icon={GraduationCap}>
            <NumberSetting id="budget" label="Annual external learning budget" suffix="ZAR" value={org.data!.externalLearningBudget} min={0} max={50_000_000} onSave={(v) => save.mutate({ externalLearningBudget: v })} hint="Used by the External Learning Budget card." />
          </SettingsPanel>
          <div className="xl:col-span-2">
            <KpiSettingsPanel />
          </div>
        </div>
      )}
    </QueryBoundary>
  );
}

function ComplianceSection() {
  const org = useOrganisation();
  const save = useOrgSave();
  return (
    <QueryBoundary queries={[org]}>
      {() => (
        <div className="grid gap-5 xl:grid-cols-2">
          <SettingsPanel title="Declarations & Cadence" icon={ShieldCheck}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Declaration due date" htmlFor="decl" hint="Anniversary-based declarations are recommended."><Select id="decl" value={org.data!.declarationCadence} onChange={(e) => save.mutate({ declarationCadence: e.target.value as Organisation["declarationCadence"] })}><option value="employment-anniversary">Employment anniversary</option><option value="calendar-year">Calendar year end</option></Select></FormField>
              <FormField label="Compliance cadence" htmlFor="cadence"><Select id="cadence" value={org.data!.complianceCadence} onChange={(e) => save.mutate({ complianceCadence: e.target.value as Organisation["complianceCadence"] })}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="annual">Annual</option></Select></FormField>
            </div>
          </SettingsPanel>
          <SettingsPanel title="Reminder Preferences" icon={Bell}>
            <NumberSetting id="lead" label="Remind employees before due dates" suffix="days" value={org.data!.reminderLeadDays} min={1} max={60} onSave={(v) => save.mutate({ reminderLeadDays: v })} hint="Reminders appear in-app. Scheduled email delivery is part of the backend phase." />
          </SettingsPanel>
        </div>
      )}
    </QueryBoundary>
  );
}

function NotificationsSection() {
  const prefs = usePreferences();
  const update = useAppMutation({ mutationFn: (patch: Parameters<typeof repositories.system.updatePreferences>[0]) => repositories.system.updatePreferences(patch), invalidate: ["system"], success: "Preference saved" });
  return (
    <QueryBoundary queries={[prefs]}>
      {() => (
        <SettingsPanel title="In-app Notifications" description="Choose which alerts appear in your notification centre. Demo only: no emails are sent." icon={Bell}>
          <ul className="divide-y divide-line">
            {([["learningUpdates", "Learning & certification updates"], ["performanceReminders", "Performance review reminders"], ["complianceAlerts", "Compliance & policy alerts"], ["documentActivity", "Document activity in folders I own"]] as const).map(([key, label]) => (
              <li key={key} className="flex items-center justify-between py-3 text-sm">
                <label htmlFor={`n-${key}`} className="text-graphite">{label}</label>
                <Switch id={`n-${key}`} checked={prefs.data![key]} onCheckedChange={(v) => update.mutate({ [key]: v })} />
              </li>
            ))}
            <li className="flex items-center justify-between gap-4 py-3 text-sm">
              <label htmlFor="n-digest" className="text-graphite">Summary digest</label>
              <Select id="n-digest" className="w-40" value={prefs.data!.digestFrequency} onChange={(e) => update.mutate({ digestFrequency: e.target.value as "off" | "daily" | "weekly" })}><option value="off">Off</option><option value="daily">Daily</option><option value="weekly">Weekly</option></Select>
            </li>
          </ul>
        </SettingsPanel>
      )}
    </QueryBoundary>
  );
}

function IntegrationsSection() {
  const integrations = useIntegrations();
  return (
    <QueryBoundary queries={[integrations]}>
      {() => (
        <div className="grid gap-5 md:grid-cols-2">
          {integrations.data!.map((i) => (
            <SettingsPanel key={i.id} title={i.name} description={i.category} icon={Plug} action={<Badge tone="info">Planned</Badge>}>
              <p className="text-sm text-slate">{i.description}</p>
              <p className="mt-3 text-xs text-steel">Not connected. Integrations are configured by the backend team; this prototype makes no external connections.</p>
            </SettingsPanel>
          ))}
        </div>
      )}
    </QueryBoundary>
  );
}

function SecuritySection() {
  const org = useOrganisation();
  const audit = useAuditEvents();
  const users = useUsers();
  const roles = useRoles();
  const { can } = usePermissions();
  const save = useOrgSave();
  const name = (id: string) => { const u = users.data?.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : id; };
  return (
    <QueryBoundary queries={[org, users, roles, audit]}>
      {() => (
        <div className="space-y-5">
          <p className="border-l-[3px] border-amber-fg bg-amber-bg px-4 py-3 text-sm text-amber-fg">These controls are demonstrations. Authentication, MFA, session management and permissions must be enforced by the backend and identity provider.</p>
          <div className="grid gap-5 xl:grid-cols-2">
            <SettingsPanel title="Security Preferences" icon={ShieldCheck}>
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm"><label htmlFor="mfa" className="text-graphite">Require multi-factor authentication</label><Switch id="mfa" checked={org.data!.requireMfa} onCheckedChange={(v) => save.mutate({ requireMfa: v })} /></div>
                <NumberSetting id="timeout" label="Session timeout" suffix="minutes" value={org.data!.sessionTimeoutMinutes} min={5} max={480} onSave={(v) => save.mutate({ sessionTimeoutMinutes: v })} />
              </div>
            </SettingsPanel>
            <SettingsPanel title="Role Descriptions" icon={KeyRound}>
              <dl className="divide-y divide-line text-sm">
                {roles.data!.map((r) => <div key={r.id} className="py-2.5"><dt className="text-navy">{r.name}</dt><dd className="text-xs text-slate">{r.description}</dd></div>)}
              </dl>
            </SettingsPanel>
          </div>
          <div id="audit" className="scroll-mt-28">
            <SettingsPanel title="Audit Log" description="Recorded by the demo repositories for every significant change." icon={ScrollText}>
              {can("audit.view") ? (
                <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
                  {[...audit.data!].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100).map((e) => (
                    <li key={e.id} className="grid gap-1 py-2.5 text-sm sm:grid-cols-[170px_160px_1fr]">
                      <span className="text-xs text-slate tabular">{formatDateTime(e.createdAt)}</span>
                      <span className="text-navy">{name(e.actorId)}</span>
                      <span className="text-graphite">{e.summary} <Badge className="ml-1 h-5 text-[10px]">{e.action}</Badge></span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate">Your demo role cannot view the audit log.</p>
              )}
            </SettingsPanel>
          </div>
        </div>
      )}
    </QueryBoundary>
  );
}

const SECTIONS: Record<string, { component: () => React.ReactNode; personal?: boolean }> = {
  people: { component: PeopleSection },
  structure: { component: StructureSettings },
  branding: { component: BrandingSettings },
  hub: { component: HubSettings },
  documents: { component: DocumentSettings },
  learning: { component: LearningSection },
  performance: { component: PerformanceSection },
  compliance: { component: ComplianceSection },
  notifications: { component: NotificationsSection, personal: true },
  integrations: { component: IntegrationsSection },
  security: { component: SecuritySection },
};

export const SETTINGS_SECTION_KEYS = Object.keys(SECTIONS);

export function SettingsSection({ section }: { section: string }) {
  const entry = SECTIONS[section];
  if (!entry) notFound();
  const Component = entry.component;
  return (
    <SettingsShell personal={entry.personal}>
      <Component />
    </SettingsShell>
  );
}

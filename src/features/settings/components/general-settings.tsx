"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Building2, ChevronRight, Database, GraduationCap, Layers, Moon, Paintbrush, Plug, ShieldCheck, Sun, Users, BarChart3 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { QueryBoundary } from "@/components/common/states";
import { LogicOneLogo } from "@/components/layout/brand";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/menus";
import { getNetworkSimulation, isDevelopment, setNetworkSimulation } from "@/data/demo-config";
import { useAppMutation, useDepartments, useOrganisation, usePolicies, usePreferences, useRoles, useUsers } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme-store";
import type { Organisation } from "@/types/domain";
import { SettingsPanel, SettingsShell } from "./settings-shell";

const orgSchema = z.object({
  name: z.string().trim().min(2, "Enter the organisation name"),
  timeZone: z.string().min(1),
  dateFormat: z.enum(["dd MMM yyyy", "yyyy-MM-dd", "dd/MM/yyyy"]),
  weekStart: z.enum(["monday", "sunday"]),
  defaultLanguage: z.enum(["en-ZA", "en-GB", "en-US"]),
});

function OrganisationForm({ org }: { org: Organisation }) {
  const form = useForm<z.infer<typeof orgSchema>>({ resolver: zodResolver(orgSchema), values: { name: org.name, timeZone: org.timeZone, dateFormat: org.dateFormat, weekStart: org.weekStart, defaultLanguage: org.defaultLanguage } });
  const save = useAppMutation({ mutationFn: (v: z.infer<typeof orgSchema>) => repositories.organisation.updateOrganisation(v), invalidate: ["organisation"], success: "Organisation settings saved" });
  const row = "grid items-center gap-2 sm:grid-cols-[160px_1fr]";
  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-3" noValidate>
      <div className={row}><label htmlFor="org-name" className="text-sm text-graphite">Organisation Name</label><div><Input id="org-name" {...form.register("name")} aria-invalid={!!form.formState.errors.name} />{form.formState.errors.name ? <p className="mt-1 text-xs text-danger-fg">{form.formState.errors.name.message}</p> : null}</div></div>
      <div className={row}><label htmlFor="org-tz" className="text-sm text-graphite">Time Zone</label><Select id="org-tz" {...form.register("timeZone")}><option value="Africa/Johannesburg">(GMT+02:00) Johannesburg</option><option value="Europe/London">(GMT+00:00) London</option><option value="UTC">(GMT+00:00) UTC</option></Select></div>
      <div className={row}><label htmlFor="org-df" className="text-sm text-graphite">Date Format</label><Select id="org-df" {...form.register("dateFormat")}><option value="dd MMM yyyy">DD MMM YYYY (e.g. 15 Nov 2026)</option><option value="yyyy-MM-dd">YYYY-MM-DD (e.g. 2026-11-15)</option><option value="dd/MM/yyyy">DD/MM/YYYY (e.g. 15/11/2026)</option></Select></div>
      <div className={row}><label htmlFor="org-ws" className="text-sm text-graphite">Week Start</label><Select id="org-ws" {...form.register("weekStart")}><option value="monday">Monday</option><option value="sunday">Sunday</option></Select></div>
      <div className={row}><label htmlFor="org-lang" className="text-sm text-graphite">Default Language</label><Select id="org-lang" {...form.register("defaultLanguage")}><option value="en-ZA">English (ZA)</option><option value="en-GB">English (UK)</option><option value="en-US">English (US)</option></Select></div>
      <div className="flex justify-end pt-2"><Button type="submit" disabled={!form.formState.isDirty} pending={save.isPending}>Save changes</Button></div>
    </form>
  );
}

function Branding({ org }: { org: Organisation }) {
  const [accent, setAccent] = useState(org.brandAccent);
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const valid = /^#[0-9a-f]{6}$/i.test(accent);
  const save = useAppMutation({ mutationFn: (brandAccent: string) => repositories.organisation.updateOrganisation({ brandAccent }), invalidate: ["organisation"], success: "Accent colour applied" });
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="flex min-h-[120px] items-center justify-center border border-line bg-white p-6"><LogicOneLogo className="h-8" /></div>
      <div className="space-y-4">
        <div className="grid items-center gap-2 sm:grid-cols-[120px_1fr]">
          <span className="text-sm text-graphite">Primary</span>
          <span className="flex items-center gap-2"><span className="size-9 border border-line bg-navy" aria-hidden /><Badge>Fixed: Deep Midnight Navy</Badge></span>
        </div>
        <div className="grid items-center gap-2 sm:grid-cols-[120px_1fr]">
          <label htmlFor="accent" className="text-sm text-graphite">Accent Colour</label>
          <span className="flex items-center gap-2">
            <input type="color" aria-label="Pick accent colour" value={valid ? accent : "#00a7a0"} onChange={(e) => setAccent(e.target.value)} className="size-9 cursor-pointer border border-line bg-white p-0.5" />
            <Input id="accent" value={accent} onChange={(e) => setAccent(e.target.value)} className="w-28 font-mono" aria-invalid={!valid} />
            <Button size="sm" variant="secondary" disabled={!valid || accent.toLowerCase() === org.brandAccent.toLowerCase()} pending={save.isPending} onClick={() => save.mutate(accent)}>Apply</Button>
            <Button size="sm" variant="ghost" disabled={org.brandAccent.toLowerCase() === "#00a7a0"} onClick={() => { setAccent("#00A7A0"); save.mutate("#00A7A0"); }}>Reset</Button>
          </span>
        </div>
        <div className="grid items-center gap-2 sm:grid-cols-[120px_1fr]">
          <span className="text-sm text-graphite">Theme</span>
          <span className="flex gap-2" role="radiogroup" aria-label="Theme for this device">
            {([["light", Sun, "Light"], ["dark", Moon, "Dark"]] as const).map(([value, Icon, label]) => (
              <button key={value} type="button" role="radio" aria-checked={theme === value} onClick={() => setTheme(value)} className={cn("flex h-10 items-center gap-2 border px-4 text-sm", theme === value ? "border-teal bg-mist text-teal-strong" : "border-line text-graphite hover:border-steel")}>
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </span>
        </div>
        <p className="text-xs text-slate">The theme is a personal preference stored on this device. The accent colour applies for everyone in the demo organisation.</p>
      </div>
    </div>
  );
}

function SummaryLink({ href, icon: Icon, label, value }: { href: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; label: string; value?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 py-2.5 text-sm text-graphite hover:text-teal-strong">
        <Icon className="size-5 text-navy" strokeWidth={1.4} aria-hidden />
        <span className="flex-1">{label}</span>
        {value}
        <ChevronRight className="size-4 text-slate" aria-hidden />
      </Link>
    </li>
  );
}

function DemoData() {
  const client = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [sim, setSim] = useState(getNetworkSimulation);
  const reset = async () => {
    await repositories.system.resetDemoData();
    await client.invalidateQueries();
    toast.success("Demo data restored to its original state");
  };
  return (
    <SettingsPanel title="Demo Data" description="This prototype stores fictional records in your browser (IndexedDB)." icon={Database}>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => setConfirm(true)}>Reset demo data</Button>
        <p className="text-xs text-slate">Restores every seeded record and removes uploaded demo files.</p>
      </div>
      {isDevelopment() ? (
        <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <FormField label="Simulated latency (ms)" htmlFor="sim-latency" hint="Development only">
            <Input id="sim-latency" type="number" min={0} max={5000} value={sim.latencyMs} onChange={(e) => setSim((s) => ({ ...s, latencyMs: Math.max(0, Number(e.target.value)) }))} />
          </FormField>
          <FormField label="Simulated failure rate" htmlFor="sim-failure" hint="Share of requests that fail">
            <Select id="sim-failure" value={String(sim.failureRate)} onChange={(e) => setSim((s) => ({ ...s, failureRate: Number(e.target.value) }))}>
              <option value="0">Never</option><option value="0.1">10%</option><option value="0.3">30%</option><option value="1">Always</option>
            </Select>
          </FormField>
          <Button variant="secondary" onClick={() => { setNetworkSimulation(sim); toast.success("Network simulation updated"); }}>Apply</Button>
        </div>
      ) : null}
      <ConfirmationDialog open={confirm} onOpenChange={setConfirm} destructive title="Reset demo data?" description="All changes you made in this browser — uploads, acknowledgements, progress and settings — will be replaced with the original demo data. This cannot be undone." confirmLabel="Reset" onConfirm={reset} />
    </SettingsPanel>
  );
}

export function GeneralSettings() {
  const org = useOrganisation();
  const users = useUsers();
  const roles = useRoles();
  const departments = useDepartments();
  const policies = usePolicies();
  const prefs = usePreferences();
  const updatePrefs = useAppMutation({ mutationFn: (patch: Parameters<typeof repositories.system.updatePreferences>[0]) => repositories.system.updatePreferences(patch), invalidate: ["system"], success: "Notification preference saved" });
  return (
    <SettingsShell>
      <QueryBoundary queries={[org, users, roles, departments, policies, prefs]}>
        {() => (
          <div className="space-y-5">
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
              <SettingsPanel title="Organisation Settings" description="Core organisation details and workspace configuration." icon={Building2}><OrganisationForm org={org.data!} /></SettingsPanel>
              <SettingsPanel title="Branding & Appearance" description="Customise the platform to align with your organisation's brand." icon={Paintbrush}><Branding org={org.data!} /></SettingsPanel>
            </div>
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
              <SettingsPanel title="User Management" description="Add, remove and manage user accounts." icon={Users}>
                <ul className="divide-y divide-line">
                  <SummaryLink href="/settings/people" icon={Users} label="Manage Users" value={<Badge tone="info" className="tabular">{users.data!.filter((u) => u.status !== "deactivated").length}</Badge>} />
                  <SummaryLink href="/settings/people#roles" icon={ShieldCheck} label="Roles & Permissions" value={<Badge tone="info">{roles.data!.length}</Badge>} />
                  <SummaryLink href="/settings/people#departments" icon={Building2} label="Teams & Departments" value={<Badge tone="amber">{departments.data!.length}</Badge>} />
                </ul>
              </SettingsPanel>
              <SettingsPanel title="Learning Settings" description="Configure learning categories, providers and assessments." icon={GraduationCap}>
                <ul className="divide-y divide-line">
                  <SummaryLink href="/settings/learning" icon={Layers} label="Learning Categories" />
                  <SummaryLink href="/settings/learning#providers" icon={GraduationCap} label="External Training Providers" />
                  <SummaryLink href="/settings/learning#assessments" icon={ShieldCheck} label="Assessment Rules" value={<Badge tone="teal">{org.data!.assessmentPassMark}% pass</Badge>} />
                </ul>
              </SettingsPanel>
              <SettingsPanel title="Performance Settings" description="Set up performance cycles, goals and review criteria." icon={BarChart3}>
                <ul className="divide-y divide-line">
                  <SummaryLink href="/settings/performance" icon={BarChart3} label="Performance Cycles" value={<Badge tone="teal" className="capitalize">{org.data!.performanceCycle}</Badge>} />
                  <SummaryLink href="/settings/performance" icon={Layers} label="Goal Framework" value={<Badge tone="teal">{org.data!.goalFramework}</Badge>} />
                </ul>
              </SettingsPanel>
              <SettingsPanel title="Compliance Settings" description="Manage policies, declarations and cadence." icon={ShieldCheck}>
                <ul className="divide-y divide-line">
                  <SummaryLink href="/compliance/policies" icon={Layers} label="Policy Library" value={<Badge tone="info">{policies.data!.filter((p) => p.status !== "archived").length}</Badge>} />
                  <SummaryLink href="/settings/compliance" icon={ShieldCheck} label="Compliance Cadence" value={<Badge tone="teal" className="capitalize">{org.data!.complianceCadence}</Badge>} />
                </ul>
              </SettingsPanel>
              <SettingsPanel title="Notifications" description="Your in-app alert preferences." icon={Bell}>
                <ul className="divide-y divide-line">
                  {([["learningUpdates", "Learning & Certification Updates"], ["performanceReminders", "Performance Review Reminders"], ["complianceAlerts", "Compliance & Policy Alerts"]] as const).map(([key, label]) => (
                    <li key={key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <label htmlFor={`gen-${key}`} className="text-graphite">{label}</label>
                      <Switch id={`gen-${key}`} checked={prefs.data![key]} disabled={updatePrefs.isPending} onCheckedChange={(v) => updatePrefs.mutate({ [key]: v })} />
                    </li>
                  ))}
                </ul>
              </SettingsPanel>
              <SettingsPanel title="Integrations & Security" description="Connected systems and platform security." icon={Plug}>
                <ul className="divide-y divide-line">
                  <SummaryLink href="/settings/integrations" icon={Plug} label="Integrations" value={<span className="text-xs text-slate">Microsoft 365, HR, SSO</span>} />
                  <SummaryLink href="/settings/security" icon={ShieldCheck} label="Security & Access" value={<span className="text-xs text-slate">MFA, Session</span>} />
                  <SummaryLink href="/settings/security#audit" icon={Database} label="Audit Log" value={<span className="text-xs text-slate">View activity</span>} />
                </ul>
              </SettingsPanel>
            </div>
            <DemoData />
          </div>
        )}
      </QueryBoundary>
    </SettingsShell>
  );
}

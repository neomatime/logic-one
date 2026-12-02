"use client";

import { AlertTriangle, CalendarClock, CheckCircle2, FileCog, History, MoreHorizontal, Pause, PlayCircle, Plus, Search, Settings2, Users, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { SegmentDonut } from "@/components/charts/charts";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { CardSkeleton, NoResults } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Switch } from "@/components/ui/menus";
import { useAppMutation, useRoles, useUsers } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { canSee, lastRun, nextRun } from "@/lib/intelligence/metrics";
import { repositories } from "@/lib/repositories";
import type { Frequency, IntelReport, IntelSchedule, ScheduleRun, Sensitivity } from "@/types/intelligence";
import type { Role, User } from "@/types/domain";
import { useCapability, useHubConfig, useReports, useSchedules } from "../hooks";
import { DOMAIN_ICON, HubCard, HubHero, IconTile, Pagination, StatCard, usePaged } from "./hub-ui";
import { periodLabel } from "./reports-page";

const FREQ: Record<Frequency, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly" };
const STATUS_TONE = { active: "teal", paused: "amber", archived: "neutral" } as const;

/** Can this employee receive a report of this sensitivity? Mirrors the server check (which is authoritative). */
function recipientCan(u: User, roles: Role[], s: Sensitivity) {
  const perms = new Set(roles.find((r) => r.key === u.roleKey)?.permissions ?? []);
  return perms.has("intelligence.access") && canSee(s, { finance: perms.has("intelligence.finance"), workforce: perms.has("intelligence.workforce") });
}

function ScheduleDialog({ schedule, reportId, onOpenChange }: { schedule?: IntelSchedule; reportId?: string; onOpenChange: (o: boolean) => void }) {
  const reports = useReports();
  const users = useUsers();
  const roles = useRoles();
  const config = useHubConfig();
  const published = (reports.data ?? []).filter((r) => r.status === "published");
  const initialReport = schedule?.reportId ?? reportId ?? published[0]?.id ?? "";
  const [f, setF] = useState({
    reportId: initialReport,
    name: schedule?.name ?? "",
    frequency: (schedule?.frequency ?? "monthly") as Frequency,
    startDate: (schedule?.startDate ?? new Date().toISOString()).slice(0, 10),
    time: schedule?.time ?? "08:00",
    timeZone: schedule?.timeZone ?? "Africa/Johannesburg",
    periodRule: schedule?.periodRule ?? "previous-period",
    recipients: schedule?.recipients ?? [],
    delivery: schedule?.delivery ?? "email",
    format: schedule?.format ?? (config.data?.templates.find((t) => t.isDefault)?.format ?? "pdf"),
    notifyOnFailure: schedule?.notifyOnFailure ?? true,
  });
  const report = published.find((r) => r.id === f.reportId);
  const save = useAppMutation({
    mutationFn: () => repositories.intelligence.saveSchedule({ id: schedule?.id, ...f, name: f.name || `${report?.title ?? "Report"} — ${FREQ[f.frequency].toLowerCase()}`, startDate: new Date(`${f.startDate}T00:00:00`).toISOString(), status: schedule?.status ?? "active" }),
    invalidate: ["explore"],
    success: schedule ? "Schedule updated" : "Report scheduled",
    onSuccess: () => onOpenChange(false),
  });
  const active = (users.data ?? []).filter((u) => u.status === "active");
  const allowed = (u: User) => !report || recipientCan(u, roles.data ?? [], report.sensitivity);
  const valid = report && f.recipients.length > 0 && /^([01]\d|2[0-3]):[0-5]\d$/.test(f.time) && f.startDate;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={schedule ? "Edit schedule" : "Schedule a report"} description="Editions are generated and delivered automatically. In the prototype delivery is simulated: recipients get an in-app notification and no email is sent." />
        <DialogBody className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Report" htmlFor="sc-report" className="sm:col-span-2"><Select id="sc-report" value={f.reportId} onChange={(e) => setF({ ...f, reportId: e.target.value, recipients: f.recipients.filter((id) => { const u = active.find((x) => x.id === id); const r = published.find((x) => x.id === e.target.value); return u && r && recipientCan(u, roles.data ?? [], r.sensitivity); }) })}>{published.map((r) => <option key={r.id} value={r.id}>{r.title} · {periodLabel(r.period)}</option>)}</Select></FormField>
            <FormField label="Schedule name" htmlFor="sc-name" hint="Leave empty to name it after the report"><Input id="sc-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></FormField>
            <FormField label="Frequency" htmlFor="sc-freq"><Select id="sc-freq" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as Frequency })}>{(Object.keys(FREQ) as Frequency[]).map((k) => <option key={k} value={k}>{FREQ[k]}</option>)}</Select></FormField>
            <FormField label="Start date" htmlFor="sc-start"><Input id="sc-start" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></FormField>
            <FormField label="Delivery time" htmlFor="sc-time" hint="24-hour, e.g. 08:00"><Input id="sc-time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></FormField>
            <FormField label="Time zone" htmlFor="sc-tz"><Select id="sc-tz" value={f.timeZone} onChange={(e) => setF({ ...f, timeZone: e.target.value })}><option>Africa/Johannesburg</option><option>Europe/London</option><option>UTC</option></Select></FormField>
            <FormField label="Each edition covers" htmlFor="sc-period"><Select id="sc-period" value={f.periodRule} onChange={(e) => setF({ ...f, periodRule: e.target.value as IntelSchedule["periodRule"] })}><option value="previous-period">The previous full period</option><option value="period-to-date">The period to date</option></Select></FormField>
            <FormField label="Delivery" htmlFor="sc-delivery"><Select id="sc-delivery" value={f.delivery} onChange={(e) => setF({ ...f, delivery: e.target.value as IntelSchedule["delivery"] })}><option value="email">Email (simulated)</option><option value="in-app">In-app notification</option></Select></FormField>
            <FormField label="Format" htmlFor="sc-format"><Select id="sc-format" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value as IntelSchedule["format"] })}><option value="pdf">PDF</option><option value="xlsx">Excel</option><option value="csv">CSV</option></Select></FormField>
          </div>
          <div>
            <p className="mb-1 text-sm text-navy">Recipients</p>
            <p className="mb-2 text-xs text-slate">Only people allowed to see this report can be added. Access is checked again at every run.</p>
            <ul className="max-h-52 divide-y divide-line overflow-auto border border-line">
              {active.map((u) => {
                const ok = allowed(u);
                return (
                  <li key={u.id}>
                    <label className={`flex items-center gap-3 p-2.5 text-sm ${ok ? "cursor-pointer" : "opacity-60"}`}>
                      <Checkbox checked={f.recipients.includes(u.id)} disabled={!ok} onCheckedChange={(v) => setF({ ...f, recipients: v ? [...f.recipients, u.id] : f.recipients.filter((x) => x !== u.id) })} aria-label={`Send to ${u.firstName} ${u.lastName}`} />
                      <span className="text-navy">{u.firstName} {u.lastName}</span><span className="text-xs text-slate">{u.jobTitle}</span>
                      {!ok ? <Badge>No access to this report</Badge> : null}
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
          <label className="flex items-center gap-3 text-sm text-navy"><Switch checked={f.notifyOnFailure} onCheckedChange={(v) => setF({ ...f, notifyOnFailure: v })} aria-label="Notify me if a run fails" />Notify me if a run fails</label>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!valid} pending={save.isPending} onClick={() => save.mutate(undefined)}>{schedule ? "Save schedule" : "Schedule report"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RunHistory({ runs, onOpenChange }: { runs: (ScheduleRun & { schedule: string })[]; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="Run history" description="Every generated edition, newest first. Deliveries are simulated in the prototype." />
        <DialogBody>
          <ol className="divide-y divide-line">
            {runs.map((r) => (
              <li key={`${r.schedule}-${r.id}`} className="flex gap-3 py-2.5 text-sm">
                {r.status === "success" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger-fg" aria-hidden />}
                <span className="min-w-0 flex-1"><span className="block text-navy">{r.schedule}{r.manual ? " · run manually" : ""}</span><span className="text-xs text-slate">{r.message}</span></span>
                <span className="shrink-0 text-xs text-slate">{formatDateTime(r.at)}</span>
              </li>
            ))}
          </ol>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function Templates({ onOpenChange }: { onOpenChange: (o: boolean) => void }) {
  const config = useHubConfig();
  const cap = useCapability();
  const setDefault = useAppMutation({ mutationFn: (id: string) => repositories.intelligence.updateConfig({ templates: config.data!.templates.map((t) => ({ ...t, isDefault: t.id === id })) }), invalidate: ["explore"], success: "Default template updated" });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Report templates" description="How each edition is laid out. The default is preselected for new schedules." />
        <DialogBody>
          <ul className="divide-y divide-line border border-line">
            {(config.data?.templates ?? []).map((t) => (
              <li key={t.id} className="flex items-center gap-3 p-3">
                <FileCog className="size-5 shrink-0 text-teal-strong" aria-hidden />
                <span className="min-w-0 flex-1"><span className="block text-sm text-navy">{t.name} <span className="text-xs text-slate uppercase">{t.format}</span></span><span className="text-xs text-slate">{t.description}</span></span>
                {t.isDefault ? <Badge tone="teal">Default</Badge> : cap.data?.data ? <Button size="sm" variant="ghost" onClick={() => setDefault.mutate(t.id)}>Make default</Button> : null}
              </li>
            ))}
          </ul>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function SchedulesPage() {
  const params = useSearchParams();
  const schedules = useSchedules();
  const reports = useReports();
  const config = useHubConfig();
  const cap = useCapability();
  const [q, setQ] = useState("");
  const [domain, setDomain] = useState("all");
  const [freq, setFreq] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<IntelSchedule | "new" | null>(null);
  // "Schedule" links from a report open the form for that report (until it's closed).
  const requested = params.get("report");
  const [dismissed, setDismissed] = useState<string | null>(null);
  const showForm = editing ?? (requested && dismissed !== requested && cap.data?.data ? "new" : null);
  const [history, setHistory] = useState<IntelSchedule | "all" | null>(null);
  const [templates, setTemplates] = useState(false);
  const [deleting, setDeleting] = useState<IntelSchedule | null>(null);
  const run = useAppMutation({ mutationFn: (id: string) => repositories.intelligence.runSchedule(id), invalidate: ["explore", "system"], onSuccess: (s) => { const r = lastRun(s)!; (r.status === "success" ? toast.success : toast.error)(r.message); } });
  const setSt = useAppMutation({ mutationFn: ({ id, st }: { id: string; st: IntelSchedule["status"] }) => repositories.intelligence.setScheduleStatus(id, st), invalidate: ["explore"], success: "Schedule updated" });
  const automation = useAppMutation({ mutationFn: (a: Partial<NonNullable<typeof config.data>["automation"]>) => repositories.intelligence.updateConfig({ automation: { ...config.data!.automation, ...a } }), invalidate: ["explore"], success: "Automation settings saved" });

  const now = new Date();
  const all = (schedules.data ?? []).filter((s) => s.status !== "archived" || status === "archived");
  const reportOf = (s: IntelSchedule): IntelReport | undefined => reports.data?.find((r) => r.id === s.reportId);
  const term = q.trim().toLowerCase();
  const filtered = all
    .filter((s) => (domain === "all" || reportOf(s)?.domain === domain) && (freq === "all" || s.frequency === freq) && (status === "all" || s.status === status) && (!term || `${s.name} ${reportOf(s)?.title ?? ""}`.toLowerCase().includes(term)))
    .sort((a, b) => (nextRun(a, now)?.getTime() ?? Infinity) - (nextRun(b, now)?.getTime() ?? Infinity));
  const paged = usePaged(filtered, page, 7);
  const live = (schedules.data ?? []).filter((s) => s.status !== "archived");
  const activeN = live.filter((s) => s.status === "active").length;
  const pausedN = live.filter((s) => s.status === "paused").length;
  const thirty = now.getTime() - 30 * 86_400_000;
  const failedRuns = live.flatMap((s) => s.runs).filter((r) => r.status === "failed" && new Date(r.at).getTime() >= thirty).length;
  const allRuns = (history === "all" ? live : history ? [history] : []).flatMap((s) => s.runs.map((r) => ({ ...r, schedule: s.name }))).sort((a, b) => b.at.localeCompare(a.at));
  const domainLabel = (id?: string) => config.data?.domains.find((d) => d.id === id)?.label ?? "Executive";
  const pct = (n: number) => (live.length ? Math.round((n / live.length) * 100) : 0);

  return (
    <div className="space-y-5">
      <HubHero title="Scheduled Reports" description="Automate, schedule and distribute business reports to the right people, at the right time." />
      <section aria-label="Scheduling overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={CalendarClock} value={live.length} label="Scheduled reports" />
        <StatCard icon={PlayCircle} value={activeN} label="Active schedules" />
        <StatCard icon={Pause} value={pausedN} label="Paused schedules" />
        <StatCard icon={AlertTriangle} tone="amber" value={failedRuns} label="Failed runs (30 days)" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <HubCard title="Your scheduled reports" description="Manage report schedules, recipients and delivery settings." action={cap.data?.data ? <Button variant="secondary" onClick={() => setEditing("new")}><Plus /> Schedule new report</Button> : null}>
          <div className="mb-3 grid gap-2 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr]">
            <label className="relative"><span className="sr-only">Search scheduled reports</span><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" aria-hidden /><Input className="pl-9" placeholder="Search scheduled reports..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
            <Select aria-label="Department" value={domain} onChange={(e) => { setDomain(e.target.value); setPage(1); }}><option value="all">All reports</option><option value="executive">Executive</option>{(config.data?.domains ?? []).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</Select>
            <Select aria-label="Frequency" value={freq} onChange={(e) => { setFreq(e.target.value); setPage(1); }}><option value="all">All frequencies</option>{(Object.keys(FREQ) as Frequency[]).map((k) => <option key={k} value={k}>{FREQ[k]}</option>)}</Select>
            <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="all">All statuses</option><option value="active">Active</option><option value="paused">Paused</option><option value="archived">Archived</option></Select>
          </div>
          {schedules.isPending ? <CardSkeleton className="h-64" /> : filtered.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-offwhite text-left text-xs text-slate"><tr><th scope="col" className="px-3 py-2.5 font-medium">Report</th><th scope="col" className="px-3 py-2.5 font-medium">Frequency</th><th scope="col" className="px-3 py-2.5 font-medium">Next run</th><th scope="col" className="px-3 py-2.5 font-medium">Recipients</th><th scope="col" className="px-3 py-2.5 font-medium">Last run</th><th scope="col" className="px-3 py-2.5 font-medium">Status</th><th scope="col" className="px-3 py-2.5"><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {paged.rows.map((s) => {
                      const rep = reportOf(s);
                      const next = nextRun(s, now);
                      const last = lastRun(s);
                      return (
                        <tr key={s.id} className="hover:bg-offwhite">
                          <td className="px-3 py-2.5"><span className="flex items-center gap-2"><IconTile icon={DOMAIN_ICON[rep?.domain ?? "executive"]} className="size-8 [&>svg]:size-4" /><span><span className="block font-medium text-navy">{s.name}</span><span className="text-xs text-slate">{domainLabel(rep?.domain)}{rep ? <> · <Link href={`/intelligence/reports/${rep.id}`} className="hover:text-teal-strong hover:underline">{rep.title}</Link></> : null}</span></span></span></td>
                          <td className="px-3 py-2.5 text-graphite">{FREQ[s.frequency]}</td>
                          <td className="px-3 py-2.5 text-graphite">{next ? `${formatDate(next.toISOString())}, ${s.time}` : "—"}</td>
                          <td className="px-3 py-2.5 text-graphite"><span className="flex items-center gap-1.5"><Users className="size-4 text-slate" aria-hidden />{s.recipients.length}</span></td>
                          <td className="px-3 py-2.5">{last ? <span className="flex items-center gap-1.5 text-graphite">{last.status === "success" ? <CheckCircle2 className="size-4 text-teal-strong" aria-label="Succeeded" /> : <XCircle className="size-4 text-danger-fg" aria-label="Failed" />}{formatDateTime(last.at)}</span> : <span className="text-slate">Not run yet</span>}</td>
                          <td className="px-3 py-2.5"><Badge tone={STATUS_TONE[s.status]}>{s.status === "active" ? "Active" : s.status === "paused" ? "Paused" : "Archived"}</Badge></td>
                          <td className="px-3 py-2.5 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for ${s.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => setHistory(s)}>View run history</DropdownMenuItem>
                                {cap.data?.data ? (
                                  <>
                                    <DropdownMenuItem onSelect={() => setEditing(s)}>Edit schedule & recipients</DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => run.mutate(s.id)}>{last?.status === "failed" ? "Retry failed run" : "Run now"}</DropdownMenuItem>
                                    {s.status === "active" ? <DropdownMenuItem onSelect={() => setSt.mutate({ id: s.id, st: "paused" })}>Pause</DropdownMenuItem> : null}
                                    {s.status === "paused" ? <DropdownMenuItem onSelect={() => setSt.mutate({ id: s.id, st: "active" })}>Resume</DropdownMenuItem> : null}
                                    <DropdownMenuSeparator />
                                    {s.status !== "archived" ? <DropdownMenuItem onSelect={() => setSt.mutate({ id: s.id, st: "archived" })}>Archive</DropdownMenuItem> : <DropdownMenuItem onSelect={() => setSt.mutate({ id: s.id, st: "paused" })}>Restore (paused)</DropdownMenuItem>}
                                    <DropdownMenuItem destructive onSelect={() => setDeleting(s)}>Delete</DropdownMenuItem>
                                  </>
                                ) : null}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination page={paged.page} pages={paged.pages} onPage={setPage} total={filtered.length} shown={paged.shown} noun="scheduled reports" />
            </>
          ) : <NoResults onReset={() => { setQ(""); setDomain("all"); setFreq("all"); setStatus("all"); }} />}
        </HubCard>

        <div className="space-y-5">
          <HubCard title="Schedule summary" action={<button type="button" className="text-sm font-medium text-teal-strong hover:text-navy" onClick={() => setHistory("all")}>View run history</button>}>
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <SegmentDonut segments={[{ label: "Active", value: activeN }, { label: "Paused", value: pausedN }]} centre={String(live.length)} caption="Total" size={140} />
              <dl className="w-full space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-graphite">Active</dt><dd className="text-navy tabular-nums">{activeN} · {pct(activeN)}%</dd></div>
                <div className="flex justify-between"><dt className="text-graphite">Paused</dt><dd className="text-navy tabular-nums">{pausedN} · {pct(pausedN)}%</dd></div>
                <div className="flex justify-between border-t border-line pt-2"><dt className="text-slate">Failed runs, last 30 days</dt><dd className="text-navy tabular-nums">{failedRuns}</dd></div>
              </dl>
            </div>
          </HubCard>
          <HubCard title="Automation settings" icon={Settings2}>
            <ul className="divide-y divide-line">
              {([["autoGenerate", "Automated report generation"], ["emailDistribution", "Email distribution (simulated)"], ["failureNotifications", "Notification on failure"]] as const).map(([key, label]) => (
                <li key={key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="text-navy">{label}</span>
                  <Switch checked={config.data?.automation[key] ?? false} disabled={!cap.data?.data || automation.isPending} onCheckedChange={(v) => automation.mutate({ [key]: v })} aria-label={label} />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate">No emails are sent from the prototype, whatever these settings say.</p>
          </HubCard>
          <HubCard title="Quick actions">
            <div className="grid grid-cols-3 gap-2">
              {([[Plus, "Create schedule", () => setEditing("new"), !cap.data?.data], [History, "View run history", () => setHistory("all"), false], [FileCog, "Manage templates", () => setTemplates(true), false]] as const).map(([Icon, label, fn, disabled]) => (
                <button key={label} type="button" disabled={disabled} onClick={fn} className="flex flex-col items-center gap-2 border border-line p-3 text-center text-sm text-navy transition-colors hover:border-teal hover:bg-mist-soft disabled:opacity-50">
                  <Icon className="size-6 text-teal-strong" aria-hidden />{label}
                </button>
              ))}
            </div>
          </HubCard>
        </div>
      </div>
      {showForm ? <ScheduleDialog schedule={showForm === "new" ? undefined : showForm} reportId={requested ?? undefined} onOpenChange={(o) => { if (!o) { setEditing(null); setDismissed(requested); } }} /> : null}
      {history ? <RunHistory runs={allRuns} onOpenChange={(o) => !o && setHistory(null)} /> : null}
      {templates ? <Templates onOpenChange={setTemplates} /> : null}
      {deleting ? <ConfirmationDialog open onOpenChange={(o) => !o && setDeleting(null)} title={`Delete “${deleting.name}”?`} description="The schedule and its run history are removed. The report itself is kept. This can't be undone — archive it instead to keep the history." confirmLabel="Delete" destructive onConfirm={async () => { await repositories.intelligence.deleteSchedule(deleting.id); toast.success("Schedule deleted"); setDeleting(null); schedules.refetch(); }} /> : null}
    </div>
  );
}

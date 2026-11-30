"use client";

import { ArrowDown, ArrowUp, Headphones, LayoutGrid, LibraryBig, Plus, ToggleRight, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/menus";
import { useExploreConfig, useExploreNews } from "@/features/explore/hooks";
import { HUB_ICON_OPTIONS } from "@/features/explore/overview/organisation-hub";
import { useAppMutation, usePermissions } from "@/hooks/use-data";
import { hubProblems } from "@/lib/organisation-config/hub";
import { repositories } from "@/lib/repositories";
import { createId } from "@/lib/utils";
import type { HubConfig, HubSection, NewsArticle, OrganisationConfig, ResourceShortcut, SupportContact, SupportKind, SystemShortcut } from "@/types/explore";
import { SettingsPanel } from "./settings-shell";

const SECTIONS: { key: HubSection; label: string; hint: string }[] = [
  { key: "systems", label: "Your systems", hint: "Application shortcuts (employees only)" },
  { key: "resources", label: "Resources & assets", hint: "Shortcuts into Documents and Learning (employees only)" },
  { key: "updates", label: "Organisation updates", hint: "Latest News & Updates articles" },
  { key: "celebrations", label: "Celebrations", hint: "Shared birthdays and work anniversaries (employees only)" },
  { key: "support", label: "Find support", hint: "Support teams below (employees only)" },
  { key: "events", label: "Upcoming events", hint: "Training sessions and Life at HIMARK events (employees only)" },
];
const SUPPORT_KINDS: { value: SupportKind; label: string }[] = [
  { value: "hr", label: "People / HR" },
  { value: "it", label: "IT" },
  { value: "finance", label: "Finance" },
  { value: "facilities", label: "Facilities" },
];

function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

function RowTools({ label, index, count, onMove, onRemove, disabled }: { label: string; index: number; count: number; onMove: (d: -1 | 1) => void; onRemove: () => void; disabled: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} up`} disabled={disabled || index === 0} onClick={() => onMove(-1)}><ArrowUp /></Button>
      <Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} down`} disabled={disabled || index === count - 1} onClick={() => onMove(1)}><ArrowDown /></Button>
      <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${label}`} disabled={disabled} onClick={onRemove}><Trash2 /></Button>
    </div>
  );
}

function HubEditor({ config, news, canEdit }: { config: OrganisationConfig; news: NewsArticle[]; canEdit: boolean }) {
  const [hub, setHub] = useState<HubConfig>(config.hub ?? { systems: [], resources: [], hiddenSections: [], featuredNewsId: null });
  const [support, setSupport] = useState<SupportContact[]>(config.supportContacts ?? []);
  const [problems, setProblems] = useState<string[]>([]);
  const save = useAppMutation({
    mutationFn: () => repositories.explore.updateConfig({ hub, supportContacts: support }),
    invalidate: ["explore"],
    success: "Explore hub saved",
  });
  const setSystem = (i: number, patch: Partial<SystemShortcut>) => setHub((h) => ({ ...h, systems: h.systems.map((s, k) => (k === i ? { ...s, ...patch } : s)) }));
  const setResource = (i: number, patch: Partial<ResourceShortcut>) => setHub((h) => ({ ...h, resources: h.resources.map((r, k) => (k === i ? { ...r, ...patch } : r)) }));
  const setContact = (i: number, patch: Partial<SupportContact>) => setSupport((list) => list.map((c, k) => (k === i ? { ...c, ...patch } : c)));
  const published = news.filter((n) => n.status === "published");
  const off = !canEdit;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const found = hubProblems(hub, support);
        setProblems(found);
        if (!found.length) save.mutate();
      }}
    >
      {!canEdit ? <p className="border border-line bg-offwhite p-3 text-sm text-slate">You can view the Explore hub settings. Changing them needs the “Configure organisation &amp; Explore modules” permission.</p> : null}

      <SettingsPanel title="Sections" description="Choose which parts of the hub appear on Explore → Overview. Visitors who are not signed in only ever see Organisation updates." icon={ToggleRight}>
        <ul className="divide-y divide-line border border-line">
          {SECTIONS.map((s) => {
            const shown = !hub.hiddenSections.includes(s.key);
            return (
              <li key={s.key} className="flex items-center justify-between gap-4 px-4 py-3">
                <div><p className="text-sm text-navy">{s.label}</p><p className="text-xs text-slate">{s.hint}</p></div>
                <Switch aria-label={`Show ${s.label}`} checked={shown} disabled={off} onCheckedChange={(v) => setHub((h) => ({ ...h, hiddenSections: v ? h.hiddenSections.filter((x) => x !== s.key) : [...h.hiddenSections, s.key] }))} />
              </li>
            );
          })}
        </ul>
        <FormField label="Featured update" htmlFor="hub-featured" hint="Shown large in Organisation updates" className="mt-4 max-w-xl">
          <Select id="hub-featured" value={hub.featuredNewsId ?? ""} disabled={off} onChange={(e) => setHub((h) => ({ ...h, featuredNewsId: e.target.value || null }))}>
            <option value="">The latest featured article</option>
            {published.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
          </Select>
        </FormField>
      </SettingsPanel>

      <SettingsPanel
        title="Systems"
        description="Application shortcuts. Leave the link empty until a system is connected: employees see “Not connected yet” and, where set, its training course."
        icon={LayoutGrid}
        action={<Button type="button" size="sm" variant="secondary" disabled={off} onClick={() => setHub((h) => ({ ...h, systems: [...h.systems, { id: createId("sys"), name: "", description: "", icon: "apps", url: null, learnHref: null, visible: true }] }))}><Plus /> Add system</Button>}
      >
        <ul className="space-y-3">
          {hub.systems.map((s, i) => {
            const label = s.name || `system ${i + 1}`;
            return (
              <li key={s.id} className="border border-line p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm text-navy"><Switch aria-label={`Show ${label}`} checked={s.visible} disabled={off} onCheckedChange={(v) => setSystem(i, { visible: v })} />Shown</label>
                  <RowTools label={label} index={i} count={hub.systems.length} disabled={off} onMove={(d) => setHub((h) => ({ ...h, systems: move(h.systems, i, d) }))} onRemove={() => setHub((h) => ({ ...h, systems: h.systems.filter((_, k) => k !== i) }))} />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <FormField label="Name" htmlFor={`sys-name-${i}`}><Input id={`sys-name-${i}`} value={s.name} disabled={off} onChange={(e) => setSystem(i, { name: e.target.value })} /></FormField>
                  <FormField label="Short description" htmlFor={`sys-desc-${i}`}><Input id={`sys-desc-${i}`} value={s.description} disabled={off} onChange={(e) => setSystem(i, { description: e.target.value })} /></FormField>
                  <FormField label="Link (https://)" htmlFor={`sys-url-${i}`} hint="Empty = not connected yet"><Input id={`sys-url-${i}`} type="url" inputMode="url" placeholder="https://" value={s.url ?? ""} disabled={off} onChange={(e) => setSystem(i, { url: e.target.value.trim() || null })} /></FormField>
                  <FormField label="Training page (optional)" htmlFor={`sys-learn-${i}`} hint="A LOGIC ONE page, e.g. /learning/library/c-hive"><Input id={`sys-learn-${i}`} value={s.learnHref ?? ""} disabled={off} onChange={(e) => setSystem(i, { learnHref: e.target.value.trim() || null })} /></FormField>
                  <FormField label="Icon" htmlFor={`sys-icon-${i}`}><Select id={`sys-icon-${i}`} value={s.icon} disabled={off} onChange={(e) => setSystem(i, { icon: e.target.value as SystemShortcut["icon"] })}>{HUB_ICON_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}</Select></FormField>
                </div>
              </li>
            );
          })}
        </ul>
        {!hub.systems.length ? <p className="text-sm text-slate">No systems yet.</p> : null}
      </SettingsPanel>

      <SettingsPanel
        title="Resources & assets"
        description="Shortcuts into existing Documents folders and the Learning library. They never copy documents."
        icon={LibraryBig}
        action={<Button type="button" size="sm" variant="secondary" disabled={off} onClick={() => setHub((h) => ({ ...h, resources: [...h.resources, { id: createId("res"), title: "", description: "", icon: "book", includes: [], href: null, visible: true }] }))}><Plus /> Add resource</Button>}
      >
        <ul className="space-y-3">
          {hub.resources.map((r, i) => {
            const label = r.title || `resource ${i + 1}`;
            return (
              <li key={r.id} className="border border-line p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm text-navy"><Switch aria-label={`Show ${label}`} checked={r.visible} disabled={off} onCheckedChange={(v) => setResource(i, { visible: v })} />Shown</label>
                  <RowTools label={label} index={i} count={hub.resources.length} disabled={off} onMove={(d) => setHub((h) => ({ ...h, resources: move(h.resources, i, d) }))} onRemove={() => setHub((h) => ({ ...h, resources: h.resources.filter((_, k) => k !== i) }))} />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <FormField label="Title" htmlFor={`res-title-${i}`}><Input id={`res-title-${i}`} value={r.title} disabled={off} onChange={(e) => setResource(i, { title: e.target.value })} /></FormField>
                  <FormField label="Short description" htmlFor={`res-desc-${i}`}><Input id={`res-desc-${i}`} value={r.description} disabled={off} onChange={(e) => setResource(i, { description: e.target.value })} /></FormField>
                  <FormField label="Opens" htmlFor={`res-href-${i}`} hint="A Documents folder or Learning page, e.g. /documents/f-templates"><Input id={`res-href-${i}`} value={r.href ?? ""} disabled={off} onChange={(e) => setResource(i, { href: e.target.value.trim() || null })} /></FormField>
                  <FormField label="Icon" htmlFor={`res-icon-${i}`}><Select id={`res-icon-${i}`} value={r.icon} disabled={off} onChange={(e) => setResource(i, { icon: e.target.value as ResourceShortcut["icon"] })}>{HUB_ICON_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}</Select></FormField>
                  <FormField label="What employees find there" htmlFor={`res-inc-${i}`} hint="One per line" className="md:col-span-2"><Textarea id={`res-inc-${i}`} rows={3} value={r.includes.join("\n")} disabled={off} onChange={(e) => setResource(i, { includes: e.target.value.split("\n").map((x) => x.trimStart()).filter((x, k, all) => x || k === all.length - 1) })} /></FormField>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-slate">Manage the documents themselves in <Link href="/documents" className="text-teal-strong hover:underline">Documents</Link>.</p>
      </SettingsPanel>

      <SettingsPanel
        title="Support teams"
        description="Shown in Find support on the Overview and on employee profiles. Employees only."
        icon={Headphones}
        action={<Button type="button" size="sm" variant="secondary" disabled={off} onClick={() => setSupport((l) => [...l, { id: createId("sc"), kind: "hr", label: "", description: "", email: "", extension: null }])}><Plus /> Add team</Button>}
      >
        <ul className="space-y-3">
          {support.map((c, i) => {
            const label = c.label || `support team ${i + 1}`;
            return (
              <li key={c.id} className="border border-line p-4">
                <div className="mb-3 flex justify-end">
                  <RowTools label={label} index={i} count={support.length} disabled={off} onMove={(d) => setSupport((l) => move(l, i, d))} onRemove={() => setSupport((l) => l.filter((_, k) => k !== i))} />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <FormField label="Name" htmlFor={`sc-label-${i}`}><Input id={`sc-label-${i}`} value={c.label} disabled={off} onChange={(e) => setContact(i, { label: e.target.value })} /></FormField>
                  <FormField label="Type" htmlFor={`sc-kind-${i}`}><Select id={`sc-kind-${i}`} value={c.kind} disabled={off} onChange={(e) => setContact(i, { kind: e.target.value as SupportKind })}>{SUPPORT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</Select></FormField>
                  <FormField label="What they help with" htmlFor={`sc-desc-${i}`}><Input id={`sc-desc-${i}`} value={c.description} disabled={off} onChange={(e) => setContact(i, { description: e.target.value })} /></FormField>
                  <FormField label="Email" htmlFor={`sc-email-${i}`}><Input id={`sc-email-${i}`} type="email" value={c.email} disabled={off} onChange={(e) => setContact(i, { email: e.target.value })} /></FormField>
                  <FormField label="Extension (optional)" htmlFor={`sc-ext-${i}`}><Input id={`sc-ext-${i}`} inputMode="tel" value={c.extension ?? ""} disabled={off} onChange={(e) => setContact(i, { extension: e.target.value.trim() || null })} /></FormField>
                </div>
              </li>
            );
          })}
        </ul>
      </SettingsPanel>

      {problems.length ? (
        <div role="alert" className="border border-danger-fg/30 bg-danger-bg p-3 text-sm text-danger-fg">
          <p className="font-medium">Please fix the following:</p>
          <ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      ) : null}
      {canEdit ? (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => { setHub(config.hub ?? { systems: [], resources: [], hiddenSections: [], featuredNewsId: null }); setSupport(config.supportContacts ?? []); setProblems([]); }}>Discard changes</Button>
          <Button type="submit" disabled={save.isPending}>Save hub</Button>
        </div>
      ) : null}
    </form>
  );
}

export function HubSettings() {
  const config = useExploreConfig();
  const news = useExploreNews();
  const { can } = usePermissions();
  return (
    <QueryBoundary queries={[config, news]} skeleton={<TableSkeleton />}>
      {() => (config.data ? <HubEditor key={config.data.updatedAt} config={config.data} news={news.data ?? []} canEdit={can("explore.configure")} /> : null)}
    </QueryBoundary>
  );
}

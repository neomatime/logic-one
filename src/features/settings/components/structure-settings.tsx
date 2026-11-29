"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Building2, Crown, Eye, Landmark, Layers, Network, Plus, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useFieldArray, useForm, useWatch, type Control, type FieldArrayPath, type UseFormRegister } from "react-hook-form";
import { z } from "zod";
import { QueryBoundary, TableSkeleton } from "@/components/common/states";
import { SearchField } from "@/components/common/search-field";
import { Avatar } from "@/components/explore/explore-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Switch } from "@/components/ui/menus";
import { useExploreConfig, useExplorePeople } from "@/features/explore/hooks";
import { Organogram } from "@/features/explore/people/organogram";
import { useAppMutation, usePermissions } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { createId } from "@/lib/utils";
import type { OrganisationConfig, OrgStructure, PeopleProfile } from "@/types/explore";
import { SettingsPanel } from "./settings-shell";

/* Lists are edited one item per line. */
const toLines = (items: string[]) => items.join("\n");
const fromLines = (text: string) => text.split("\n").map((l) => l.replace(/^[-•]\s*/, "").trim()).filter(Boolean);

const req = (label: string) => z.string().trim().min(1, `${label} is required`);
const lines = (label: string) => z.string().refine((v) => fromLines(v).length > 0, `Add at least one ${label}`);
const unit = z.object({ id: z.string(), title: req("Title"), emphasis: z.boolean(), profileId: z.string() });
const position = z.object({ id: z.string(), title: req("Position title"), holderProfileId: z.string(), purpose: z.string(), responsibilities: z.string() });

const schema = z.object({
  hidden: z.boolean(),
  title: req("Title"),
  principles: z.string(),
  governanceTitle: req("Title"),
  governanceItems: lines("item"),
  boardTitle: req("Title"),
  boardNote: z.string(),
  chief: unit.extend({ badge: z.string() }),
  supportTitle: req("Title"),
  supportItems: lines("item"),
  executives: z.array(unit).min(1, "Add at least one executive"),
  departmentsCaption: z.string(),
  departments: z.array(z.object({ id: z.string(), name: req("Name"), head: req("Head"), headProfileId: z.string(), headPurpose: z.string(), headResponsibilities: z.string(), reportsToExecutiveId: z.string(), memberProfileIds: z.array(z.string()), positions: z.array(position) })),
  divisionsCaption: z.string(),
  divisions: z.array(z.object({ id: z.string(), name: req("Name"), description: z.string(), stage: z.enum(["active", "planned"]), stageLabel: req("Stage label"), lead: req("Lead"), leadProfileId: z.string(), offering: z.string() })),
  commercialCaption: z.string(),
  commercialModel: z.array(z.object({ id: z.string(), title: req("Title"), points: z.string() })),
  podsTitle: z.string(),
  podsPoints: z.string(),
  reporting: z.string(),
});
type Form = z.infer<typeof schema>;

const BLANK: OrgStructure = {
  title: "Organisational structure",
  principles: [],
  governance: { title: "Governance", items: ["Board committees"] },
  board: { title: "Board of Directors", note: "" },
  chief: { id: "ex-ceo", title: "Chief Executive Officer (CEO)", emphasis: true },
  support: { title: "Executive support", items: ["Executive assistance"] },
  executives: [{ id: "ex-1", title: "Chief Operating Officer" }],
  departmentsCaption: ["Departments"],
  departments: [],
  divisionsCaption: ["Divisions"],
  divisions: [],
  commercialCaption: "",
  commercialModel: [],
  pods: { title: "", points: [] },
  reporting: [],
};

function toForm(s: OrgStructure): Form {
  return {
    hidden: Boolean(s.hidden),
    title: s.title,
    principles: toLines(s.principles),
    governanceTitle: s.governance.title,
    governanceItems: toLines(s.governance.items),
    boardTitle: s.board.title,
    boardNote: s.board.note,
    chief: { id: s.chief.id, title: s.chief.title, emphasis: s.chief.emphasis ?? true, profileId: s.chief.profileId ?? "", badge: s.chief.badge ?? "" },
    supportTitle: s.support.title,
    supportItems: toLines(s.support.items),
    executives: s.executives.map((e) => ({ id: e.id, title: e.title, emphasis: Boolean(e.emphasis), profileId: e.profileId ?? "" })),
    departmentsCaption: toLines(s.departmentsCaption),
    departments: s.departments.map((d) => ({
      id: d.id,
      name: d.name,
      head: d.head,
      headProfileId: d.headProfileId ?? "",
      headPurpose: d.headPurpose ?? "",
      headResponsibilities: toLines(d.headResponsibilities ?? []),
      reportsToExecutiveId: d.reportsToExecutiveId ?? "",
      memberProfileIds: d.memberProfileIds ?? [],
      positions: (d.positions ?? []).map((x) => ({ id: x.id, title: x.title, holderProfileId: x.holderProfileId ?? "", purpose: x.purpose, responsibilities: toLines(x.responsibilities) })),
    })),
    divisionsCaption: toLines(s.divisionsCaption),
    divisions: s.divisions.map((d) => ({ id: d.id, name: d.name, description: d.description, stage: d.stage, stageLabel: d.stageLabel, lead: d.lead, leadProfileId: d.leadProfileId ?? "", offering: toLines(d.offering) })),
    commercialCaption: s.commercialCaption,
    commercialModel: s.commercialModel.map((m) => ({ ...m, points: toLines(m.points) })),
    podsTitle: s.pods.title,
    podsPoints: toLines(s.pods.points),
    reporting: toLines(s.reporting),
  };
}

function fromForm(v: Form): OrgStructure {
  return {
    hidden: v.hidden,
    title: v.title,
    principles: fromLines(v.principles),
    governance: { title: v.governanceTitle, items: fromLines(v.governanceItems) },
    board: { title: v.boardTitle, note: v.boardNote.trim() },
    chief: { id: v.chief.id, title: v.chief.title, emphasis: v.chief.emphasis, profileId: v.chief.profileId || null, badge: v.chief.badge.trim() || undefined },
    support: { title: v.supportTitle, items: fromLines(v.supportItems) },
    executives: v.executives.map((e) => ({ id: e.id, title: e.title, emphasis: e.emphasis, profileId: e.profileId || null })),
    departmentsCaption: fromLines(v.departmentsCaption),
    departments: v.departments.map((d) => {
      const holders = new Set(d.positions.map((x) => x.holderProfileId).filter(Boolean));
      return {
        id: d.id,
        name: d.name,
        head: d.head,
        headProfileId: d.headProfileId || null,
        headPurpose: d.headPurpose.trim(),
        headResponsibilities: fromLines(d.headResponsibilities),
        reportsToExecutiveId: d.reportsToExecutiveId || null,
        // Position holders are listed on their position, so they are not repeated as members.
        memberProfileIds: d.memberProfileIds.filter((m) => m !== d.headProfileId && !holders.has(m)),
        positions: d.positions.map((x) => ({ id: x.id, title: x.title, holderProfileId: x.holderProfileId || null, purpose: x.purpose.trim(), responsibilities: fromLines(x.responsibilities) })),
      };
    }),
    divisionsCaption: fromLines(v.divisionsCaption),
    divisions: v.divisions.map((d) => ({ id: d.id, name: d.name, description: d.description, stage: d.stage, stageLabel: d.stageLabel, lead: d.lead, leadProfileId: d.leadProfileId || null, offering: fromLines(d.offering) })),
    commercialCaption: v.commercialCaption.trim(),
    commercialModel: v.commercialModel.map((m) => ({ ...m, points: fromLines(m.points) })),
    pods: { title: v.podsTitle.trim(), points: fromLines(v.podsPoints) },
    reporting: fromLines(v.reporting),
  };
}

/* ------------------------------------------------------------ helpers */

function ProfileSelect({ id, people, ...props }: { id: string; people: PeopleProfile[] } & React.ComponentProps<typeof Select>) {
  return (
    <Select id={id} {...props}>
      <option value="">No linked profile</option>
      {people.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.title}</option>)}
    </Select>
  );
}

/** Choose the employees who report to a department head. Shows where people are already placed. */
function TeamPicker({ label, value, onChange, people, excludeId, placedIn, disabled }: { label: string; value: string[]; onChange: (ids: string[]) => void; people: PeopleProfile[]; excludeId: string; placedIn: Map<string, string>; disabled?: boolean }) {
  const [query, setQuery] = useState("");
  const options = people.filter((p) => p.id !== excludeId && (!query || `${p.name} ${p.title}`.toLowerCase().includes(query.toLowerCase())));
  const selected = new Set(value);
  const toggle = (id: string) => onChange(selected.has(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <fieldset className="border border-line">
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-offwhite px-3 py-2">
        <p className="text-sm font-medium text-navy">Team members <span className="font-normal text-slate">({value.length})</span></p>
        <SearchField className="w-48" value={query} onChange={setQuery} label={`Search people for ${label}`} placeholder="Find people..." />
      </div>
      <ul className="max-h-56 divide-y divide-line-soft overflow-y-auto">
        {options.map((p) => {
          const elsewhere = !selected.has(p.id) ? placedIn.get(p.id) : undefined;
          return (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-offwhite">
                <input type="checkbox" className="size-4 accent-[var(--color-teal)]" checked={selected.has(p.id)} onChange={() => toggle(p.id)} disabled={disabled} />
                <Avatar name={p.name} image={p.photo} className="size-7 text-[10px]" />
                <span className="min-w-0 flex-1"><span className="block truncate text-navy">{p.name}</span><span className="block truncate text-xs text-slate">{p.title}</span></span>
                {elsewhere ? <span className="shrink-0 text-xs text-slate">In {elsewhere}</span> : null}
              </label>
            </li>
          );
        })}
        {options.length === 0 ? <li className="px-3 py-3 text-sm text-slate">No matching profiles.</li> : null}
      </ul>
    </fieldset>
  );
}

/** Up / down / remove controls for one row of a field array. */
function RowControls({ index, count, label, onMove, onRemove, minimum = 0 }: { index: number; count: number; label: string; onMove: (from: number, to: number) => void; onRemove: () => void; minimum?: number }) {
  return (
    <div className="flex shrink-0 items-start gap-1">
      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(index, index - 1)}><ArrowUp /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${label} down`} disabled={index === count - 1} onClick={() => onMove(index, index + 1)}><ArrowDown /></Button>
      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${label}`} disabled={count <= minimum} onClick={onRemove}><Trash2 /></Button>
    </div>
  );
}

function useRows<N extends FieldArrayPath<Form>>(control: Control<Form>, name: N) {
  return useFieldArray({ control, name });
}

/** Positions in one department. Each position has its own role page on Our People. */
function PositionRows({ control, register, index, people, errors, disabled }: { control: Control<Form>; register: UseFormRegister<Form>; index: number; people: PeopleProfile[]; errors: ReturnType<typeof useForm<Form>>["formState"]["errors"]; disabled: boolean }) {
  const rows = useFieldArray({ control, name: `departments.${index}.positions` });
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-navy">Positions</legend>
      <ul className="space-y-2">
        {rows.fields.map((f, j) => {
          const open = openId === f.id;
          const err = errors.departments?.[index]?.positions?.[j];
          return (
            <li key={f.id} className="border border-line">
              <div className="flex items-start gap-2 p-2">
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  <Input aria-label={`Department ${index + 1} position ${j + 1} title`} aria-invalid={Boolean(err?.title)} {...register(`departments.${index}.positions.${j}.title`)} />
                  <ProfileSelect id={`os-pos-h-${index}-${j}`} aria-label={`Department ${index + 1} position ${j + 1} holder`} people={people} {...register(`departments.${index}.positions.${j}.holderProfileId`)} />
                </div>
                <Button type="button" size="sm" variant="ghost" aria-expanded={open} aria-label={`${open ? "Hide" : "Edit"} details for position ${j + 1}`} onClick={() => setOpenId(open ? null : f.id)}>{open ? "Hide" : "Details"}</Button>
                <RowControls index={j} count={rows.fields.length} label={`department ${index + 1} position ${j + 1}`} onMove={rows.move} onRemove={() => rows.remove(j)} />
              </div>
              {err?.title ? <p role="alert" className="px-2 pb-2 text-xs text-danger-fg">{err.title.message}</p> : null}
              {open ? (
                <div className="grid gap-3 border-t border-line p-3 sm:grid-cols-2">
                  <FormField label="Purpose" htmlFor={`os-pos-p-${index}-${j}`} hint="One or two sentences on why the role exists."><Textarea id={`os-pos-p-${index}-${j}`} rows={3} {...register(`departments.${index}.positions.${j}.purpose`)} /></FormField>
                  <FormField label="Responsibilities (one per line)" htmlFor={`os-pos-r-${index}-${j}`}><Textarea id={`os-pos-r-${index}-${j}`} rows={3} {...register(`departments.${index}.positions.${j}.responsibilities`)} /></FormField>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Button type="button" size="sm" variant="link" disabled={disabled} onClick={() => { const id = createId("pos"); rows.append({ id, title: "", holderProfileId: "", purpose: "", responsibilities: "" }); setOpenId(null); }}><Plus /> Add position</Button>
    </fieldset>
  );
}

/* ------------------------------------------------------------- editor */

function StructureEditor({ config, people, canEdit }: { config: OrganisationConfig; people: PeopleProfile[]; canEdit: boolean }) {
  const initial = config.structure ?? null;
  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: toForm(initial ?? BLANK) });
  const { register, control, formState } = form;
  const e = formState.errors;
  const executives = useRows(control, "executives");
  const departments = useRows(control, "departments");
  const divisions = useRows(control, "divisions");
  const commercial = useRows(control, "commercialModel");
  const [preview, setPreview] = useState<OrgStructure | null>(null);
  const watchedDepartments = useWatch({ control, name: "departments" });
  const watchedExecutives = useWatch({ control, name: "executives" });
  /** Profile id → department name, for people already placed as a head or team member. */
  const placedIn = new Map<string, string>();
  for (const d of watchedDepartments ?? []) {
    if (d.headProfileId) placedIn.set(d.headProfileId, `${d.name || "a department"} (head)`);
    for (const m of d.memberProfileIds ?? []) placedIn.set(m, d.name || "a department");
    for (const x of d.positions ?? []) if (x.holderProfileId) placedIn.set(x.holderProfileId, `${d.name || "a department"} (${x.title || "position"})`);
  }
  const save = useAppMutation({
    mutationFn: (v: Form) => repositories.explore.updateConfig({ structure: fromForm(v) }),
    invalidate: ["explore"],
    success: "Organisation structure saved",
    onSuccess: (next) => form.reset(toForm(next.structure ?? BLANK)),
  });
  const r = register as UseFormRegister<Form>;
  const disabled = !canEdit;

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="space-y-5">
      <fieldset disabled={disabled} className="space-y-5">
        <SettingsPanel
          title="Organisation structure"
          description="The organogram on Explore → Our People. Link roles to directory profiles to show names and photos; nothing else from a person's records is shown."
          icon={Network}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setPreview(fromForm(form.getValues()))}><Eye /> Preview</Button>
              <Button asChild variant="link" size="sm"><Link href="/explore/people">Open Our People</Link></Button>
            </div>
          }
        >
          {initial === null ? <p className="mb-4 bg-offwhite p-3 text-sm text-slate">No structure has been published yet. This form starts from a simple template.</p> : null}
          <div className="grid gap-4 md:grid-cols-2">
            <Controller
              control={control}
              name="hidden"
              render={({ field }) => (
                <label className="flex items-center gap-3 text-sm text-graphite md:col-span-2">
                  <Switch checked={!field.value} onCheckedChange={(on) => field.onChange(!on)} aria-label="Show on Our People" disabled={disabled} />
                  Show on Our People
                </label>
              )}
            />
            <FormField label="Chart title" htmlFor="os-title" error={e.title?.message}><Input id="os-title" {...r("title")} /></FormField>
            <FormField label="Principles (one per line)" htmlFor="os-principles" hint="Shown under the title, separated by slashes."><Textarea id="os-principles" rows={3} {...r("principles")} /></FormField>
          </div>
        </SettingsPanel>

        <SettingsPanel title="Leadership" description="Board, chief executive and the boxes either side." icon={Crown}>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-3">
              <FormField label="Governance heading" htmlFor="os-gov" error={e.governanceTitle?.message}><Input id="os-gov" {...r("governanceTitle")} /></FormField>
              <FormField label="Governance items (one per line)" htmlFor="os-gov-items" error={e.governanceItems?.message}><Textarea id="os-gov-items" rows={3} {...r("governanceItems")} /></FormField>
            </div>
            <div className="space-y-3">
              <FormField label="Board heading" htmlFor="os-board" error={e.boardTitle?.message}><Input id="os-board" {...r("boardTitle")} /></FormField>
              <FormField label="Board note" htmlFor="os-board-note"><Input id="os-board-note" {...r("boardNote")} /></FormField>
              <FormField label="Chief executive role" htmlFor="os-chief" error={e.chief?.title?.message}><Input id="os-chief" {...r("chief.title")} /></FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Badge" htmlFor="os-chief-badge"><Input id="os-chief-badge" placeholder="e.g. Group" {...r("chief.badge")} /></FormField>
                <FormField label="Linked profile" htmlFor="os-chief-profile"><ProfileSelect id="os-chief-profile" people={people} {...r("chief.profileId")} /></FormField>
              </div>
            </div>
            <div className="space-y-3">
              <FormField label="Executive support heading" htmlFor="os-sup" error={e.supportTitle?.message}><Input id="os-sup" {...r("supportTitle")} /></FormField>
              <FormField label="Support items (one per line)" htmlFor="os-sup-items" error={e.supportItems?.message}><Textarea id="os-sup-items" rows={3} {...r("supportItems")} /></FormField>
            </div>
          </div>
        </SettingsPanel>

        <SettingsPanel title="Executives" description="Roles reporting to the chief executive, left to right. Filled boxes are emphasised." icon={Users}>
          <ul className="space-y-2">
            {executives.fields.map((f, i) => (
              <li key={f.id} className="grid items-start gap-2 border border-line p-3 md:grid-cols-[1fr_1fr_auto_auto]">
                <FormField label={`Executive ${i + 1}`} htmlFor={`os-ex-${i}`} error={e.executives?.[i]?.title?.message}><Input id={`os-ex-${i}`} {...r(`executives.${i}.title`)} /></FormField>
                <FormField label="Linked profile" htmlFor={`os-ex-p-${i}`}><ProfileSelect id={`os-ex-p-${i}`} people={people} {...r(`executives.${i}.profileId`)} /></FormField>
                <label className="flex items-center gap-2 pt-7 text-sm text-graphite"><input type="checkbox" className="size-4 accent-[var(--color-teal)]" {...r(`executives.${i}.emphasis`)} /> Emphasise</label>
                <div className="pt-6"><RowControls index={i} count={executives.fields.length} minimum={1} label={`executive ${i + 1}`} onMove={executives.move} onRemove={() => executives.remove(i)} /></div>
              </li>
            ))}
          </ul>
          {e.executives?.message ? <p role="alert" className="mt-2 text-sm text-danger-fg">{e.executives.message}</p> : null}
          <Button type="button" size="sm" variant="link" className="mt-2" onClick={() => executives.append({ id: createId("ex"), title: "", emphasis: false, profileId: "" })}><Plus /> Add executive</Button>
        </SettingsPanel>

        <SettingsPanel title="Departments" description="Departments with their head, positions and team. Every head and position has its own role page on Our People." icon={Building2}>
          <FormField label="Section caption (one part per line)" htmlFor="os-dep-cap"><Textarea id="os-dep-cap" rows={2} {...r("departmentsCaption")} /></FormField>
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {departments.fields.map((f, i) => (
              <li key={f.id} className="space-y-3 border border-line p-4">
                <div className="flex items-start gap-2">
                  <FormField className="flex-1" label={`Department ${i + 1}`} htmlFor={`os-dep-${i}`} error={e.departments?.[i]?.name?.message}><Input id={`os-dep-${i}`} {...r(`departments.${i}.name`)} /></FormField>
                  <div className="pt-6"><RowControls index={i} count={departments.fields.length} label={`department ${i + 1}`} onMove={departments.move} onRemove={() => departments.remove(i)} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Head role" htmlFor={`os-dep-h-${i}`} error={e.departments?.[i]?.head?.message}><Input id={`os-dep-h-${i}`} {...r(`departments.${i}.head`)} /></FormField>
                  <FormField label="Head (profile)" htmlFor={`os-dep-hp-${i}`}><ProfileSelect id={`os-dep-hp-${i}`} people={people} {...r(`departments.${i}.headProfileId`)} /></FormField>
                </div>
                <Controller
                  control={control}
                  name={`departments.${i}.memberProfileIds`}
                  render={({ field }) => (
                    <TeamPicker label={`Department ${i + 1} team`} value={field.value} onChange={field.onChange} people={people} excludeId={watchedDepartments?.[i]?.headProfileId ?? ""} placedIn={placedIn} disabled={disabled} />
                  )}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Head reports to" htmlFor={`os-dep-rt-${i}`}>
                    <Select id={`os-dep-rt-${i}`} {...r(`departments.${i}.reportsToExecutiveId`)}>
                      <option value="">Not set</option>
                      {(watchedExecutives ?? []).map((x) => <option key={x.id} value={x.id}>{x.title || "Untitled executive"}</option>)}
                    </Select>
                  </FormField>
                  <FormField label="Head role purpose" htmlFor={`os-dep-hpu-${i}`}><Input id={`os-dep-hpu-${i}`} {...r(`departments.${i}.headPurpose`)} /></FormField>
                  <FormField className="sm:col-span-2" label="Head role responsibilities (one per line)" htmlFor={`os-dep-hr-${i}`}><Textarea id={`os-dep-hr-${i}`} rows={3} {...r(`departments.${i}.headResponsibilities`)} /></FormField>
                </div>
                <PositionRows control={control} register={r} index={i} people={people} errors={e} disabled={disabled} />
              </li>
            ))}
          </ul>
          <Button type="button" size="sm" variant="link" className="mt-2" onClick={() => departments.append({ id: createId("dp"), name: "", head: "", headProfileId: "", headPurpose: "", headResponsibilities: "", reportsToExecutiveId: "", memberProfileIds: [], positions: [] })}><Plus /> Add department</Button>
        </SettingsPanel>

        <SettingsPanel title="Divisions" description="Industry divisions, their stage and who leads them." icon={Layers}>
          <FormField label="Section caption (one part per line)" htmlFor="os-div-cap"><Textarea id="os-div-cap" rows={2} {...r("divisionsCaption")} /></FormField>
          <ul className="mt-4 space-y-3">
            {divisions.fields.map((f, i) => (
              <li key={f.id} className="grid gap-3 border border-line p-4 md:grid-cols-2">
                <div className="flex items-start gap-2 md:col-span-2">
                  <FormField className="flex-1" label={`Division ${i + 1}`} htmlFor={`os-div-${i}`} error={e.divisions?.[i]?.name?.message}><Input id={`os-div-${i}`} {...r(`divisions.${i}.name`)} /></FormField>
                  <div className="pt-6"><RowControls index={i} count={divisions.fields.length} label={`division ${i + 1}`} onMove={divisions.move} onRemove={() => divisions.remove(i)} /></div>
                </div>
                <FormField className="md:col-span-2" label="Description" htmlFor={`os-div-d-${i}`}><Input id={`os-div-d-${i}`} {...r(`divisions.${i}.description`)} /></FormField>
                <FormField label="Stage" htmlFor={`os-div-s-${i}`}><Select id={`os-div-s-${i}`} {...r(`divisions.${i}.stage`)}><option value="active">Active</option><option value="planned">Planned</option></Select></FormField>
                <FormField label="Stage label" htmlFor={`os-div-sl-${i}`} error={e.divisions?.[i]?.stageLabel?.message}><Input id={`os-div-sl-${i}`} {...r(`divisions.${i}.stageLabel`)} /></FormField>
                <FormField label="Lead role" htmlFor={`os-div-l-${i}`} error={e.divisions?.[i]?.lead?.message}><Input id={`os-div-l-${i}`} {...r(`divisions.${i}.lead`)} /></FormField>
                <FormField label="Managing director (profile)" htmlFor={`os-div-lp-${i}`}><ProfileSelect id={`os-div-lp-${i}`} people={people} {...r(`divisions.${i}.leadProfileId`)} /></FormField>
                <FormField label="Offering (one per line)" htmlFor={`os-div-o-${i}`}><Textarea id={`os-div-o-${i}`} rows={2} {...r(`divisions.${i}.offering`)} /></FormField>
              </li>
            ))}
          </ul>
          <Button type="button" size="sm" variant="link" className="mt-2" onClick={() => divisions.append({ id: createId("id"), name: "", description: "", stage: "planned", stageLabel: "Planned expansion", lead: "", leadProfileId: "", offering: "" })}><Plus /> Add division</Button>
        </SettingsPanel>

        <SettingsPanel title="Commercial model and delivery" description="Optional bands at the foot of the chart. Leave empty to hide them." icon={Landmark}>
          <FormField label="Commercial model caption" htmlFor="os-cm-cap"><Input id="os-cm-cap" {...r("commercialCaption")} /></FormField>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {commercial.fields.map((f, i) => (
              <li key={f.id} className="space-y-3 border border-line p-4">
                <div className="flex items-start gap-2">
                  <FormField className="flex-1" label={`Model ${i + 1}`} htmlFor={`os-cm-${i}`} error={e.commercialModel?.[i]?.title?.message}><Input id={`os-cm-${i}`} {...r(`commercialModel.${i}.title`)} /></FormField>
                  <div className="pt-6"><RowControls index={i} count={commercial.fields.length} label={`model ${i + 1}`} onMove={commercial.move} onRemove={() => commercial.remove(i)} /></div>
                </div>
                <FormField label="Points (one per line)" htmlFor={`os-cm-p-${i}`}><Textarea id={`os-cm-p-${i}`} rows={2} {...r(`commercialModel.${i}.points`)} /></FormField>
              </li>
            ))}
          </ul>
          <Button type="button" size="sm" variant="link" className="mt-2" onClick={() => commercial.append({ id: createId("cm"), title: "", points: "" })}><Plus /> Add model</Button>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <FormField label="Delivery band title" htmlFor="os-pods"><Input id="os-pods" {...r("podsTitle")} /></FormField>
            <FormField label="Delivery band points (one per line)" htmlFor="os-pods-p"><Textarea id="os-pods-p" rows={2} {...r("podsPoints")} /></FormField>
            <FormField className="md:col-span-2" label="Reporting lines (one per line)" htmlFor="os-rep"><Textarea id="os-rep" rows={2} {...r("reporting")} /></FormField>
          </div>
        </SettingsPanel>
      </fieldset>

      {canEdit ? (
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 border border-line bg-white p-3 shadow-float">
          {Object.keys(e).length ? <p role="alert" className="mr-auto text-sm text-danger-fg">Please complete the highlighted fields.</p> : formState.isDirty ? <p className="mr-auto text-sm text-slate">Unsaved changes</p> : null}
          <Button type="button" variant="secondary" disabled={!formState.isDirty} onClick={() => form.reset()}>Discard changes</Button>
          <Button type="submit" pending={save.isPending} disabled={!formState.isDirty}>Save structure</Button>
        </div>
      ) : null}

      {preview ? (
        <Dialog open onOpenChange={(o) => !o && setPreview(null)}>
          <DialogContent size="xl" className="h-[min(94dvh,960px)] max-w-[min(96vw,1440px)]">
            <DialogHeader title="Preview" description="How the chart will look on Our People. Not saved yet." />
            <DialogBody className="p-0">
              <Organogram config={config} structure={preview} people={people.filter((p) => p.status === "published")} />
            </DialogBody>
          </DialogContent>
        </Dialog>
      ) : null}
    </form>
  );
}

export function StructureSettings() {
  const config = useExploreConfig();
  const people = useExplorePeople();
  const { can } = usePermissions();
  const canEdit = can("explore.configure");
  return (
    <QueryBoundary queries={[config, people]} skeleton={<TableSkeleton />}>
      {() => config.data ? (
        <div className="space-y-4">
          {!canEdit ? <p className="border border-line bg-offwhite p-3 text-sm text-slate">You can view the organisation structure. Changing it needs the “Configure organisation &amp; Explore modules” permission.</p> : null}
          <StructureEditor key={config.data.updatedAt} config={config.data} people={(people.data ?? []).filter((p) => p.status !== "archived")} canEdit={canEdit} />
        </div>
      ) : null}
    </QueryBoundary>
  );
}

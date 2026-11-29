"use client";

import { ImageUp, Palette, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { QueryBoundary, TableSkeleton } from "@/components/common/states";
import { OrgMark, OrgWordmark } from "@/components/explore/explore-layout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/menus";
import { useExploreConfig } from "@/features/explore/hooks";
import { useAppMutation, usePermissions } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { LogoUploads, OrganisationConfig } from "@/types/explore";
import { SettingsPanel } from "./settings-shell";

type Slot = "wordmarkBlobId" | "wordmarkDarkBlobId" | "markBlobId";

const SLOTS: { key: Slot; title: string; description: string }[] = [
  { key: "wordmarkBlobId", title: "Wordmark", description: "Your logo with the name, for light backgrounds. Used in the navigation bar, footer and organogram." },
  { key: "wordmarkDarkBlobId", title: "Wordmark for dark backgrounds", description: "Optional. Without it, the wordmark above is shown in white on dark backgrounds." },
  { key: "markBlobId", title: "Icon", description: "A square logo icon, e.g. a monogram. Used on dark bands and compact spaces." },
];

/** One logo slot: preview on light and dark surfaces, upload and remove. */
function LogoSlot({ config, slot, canEdit, save, saving }: { config: OrganisationConfig; slot: (typeof SLOTS)[number]; canEdit: boolean; save: (patch: Partial<LogoUploads>) => void; saving: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useAppMutation({
    mutationFn: (file: File) => repositories.explore.uploadImage(file),
    invalidate: [],
    onSuccess: (blobId) => save({ [slot.key]: blobId }),
  });
  const uploaded = !!config.logo.uploads?.[slot.key];
  const isMark = slot.key === "markBlobId";
  const preview = (dark: boolean) => (
    <div className={cn("flex h-24 items-center justify-center border border-line px-4", dark ? "bg-[#0f1c2e]" : "bg-white")}>
      {isMark ? <OrgMark config={config} inverse={dark} className={cn("size-12", dark ? "text-white" : "text-[#0f1c2e]")} /> : <OrgWordmark config={config} inverse={dark} className="h-5" />}
    </div>
  );
  return (
    <li className="flex flex-col border border-line bg-white">
      <div className="p-4">
        <p className="text-[15px] text-navy">{slot.title}</p>
        <p className="mt-1 text-[13px] text-slate">{slot.description}</p>
      </div>
      {/* Previews use fixed colours so they show both surfaces whatever the current theme. */}
      <div className="grid grid-cols-2 gap-px bg-line">
        <div className="bg-white"><p className="px-3 pt-2 text-[11px] text-slate">Light background</p>{preview(false)}</div>
        <div className="bg-white"><p className="px-3 pt-2 text-[11px] text-slate">Dark background</p>{preview(true)}</div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line p-3">
        <input
          ref={input}
          type="file"
          accept="image/png,image/svg+xml,image/webp,image/jpeg"
          className="sr-only"
          aria-label={`Upload ${slot.title.toLowerCase()}`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload.mutate(file);
            e.target.value = "";
          }}
        />
        <Button size="sm" variant="secondary" disabled={!canEdit} pending={upload.isPending || saving} onClick={() => input.current?.click()}><ImageUp /> {uploaded ? "Replace" : "Upload"}</Button>
        {uploaded ? <Button size="sm" variant="ghost" disabled={!canEdit} onClick={() => save({ [slot.key]: null })}><Trash2 /> Remove</Button> : <span className="text-xs text-slate">Using the default logo</span>}
      </div>
    </li>
  );
}

function BrandingEditor({ config, canEdit }: { config: OrganisationConfig; canEdit: boolean }) {
  const uploads = config.logo.uploads ?? {};
  const save = useAppMutation({
    mutationFn: (patch: Partial<LogoUploads>) => repositories.explore.updateConfig({ logo: { ...config.logo, uploads: { ...uploads, ...patch } } }),
    invalidate: ["explore"],
    success: "Branding updated",
  });
  const reset = useAppMutation({
    mutationFn: () => repositories.explore.updateConfig({ logo: { ...config.logo, uploads: null } }),
    invalidate: ["explore"],
    success: "Default logos restored",
  });
  const anyUpload = !!(uploads.wordmarkBlobId || uploads.wordmarkDarkBlobId || uploads.markBlobId);
  return (
    <div className="space-y-5">
      <SettingsPanel
        title="Organisation logos"
        description="Upload your own logos. They replace the logo wherever your organisation's brand appears in Explore Organisation."
        icon={Palette}
        action={anyUpload ? <Button size="sm" variant="ghost" disabled={!canEdit} pending={reset.isPending} onClick={() => reset.mutate()}><RotateCcw /> Restore defaults</Button> : null}
      >
        <ul className="grid gap-4 lg:grid-cols-3">
          {SLOTS.map((slot) => <LogoSlot key={slot.key} config={config} slot={slot} canEdit={canEdit} save={(p) => save.mutate(p)} saving={save.isPending} />)}
        </ul>
        <label className="mt-5 flex items-start gap-3 text-sm text-graphite">
          <Switch checked={uploads.tintMark !== false} disabled={!canEdit} onCheckedChange={(on) => save.mutate({ tintMark: on })} aria-label="Recolour the icon to match its background" />
          <span>Recolour the icon to match its background<span className="block text-xs text-slate">Best for single-colour icons. Turn off to show a multi-colour icon exactly as uploaded.</span></span>
        </label>
        <div className="mt-5 border-t border-line pt-4 text-xs text-slate">
          <p>Use PNG, SVG or WebP up to 5 MB, with a transparent background and the logo trimmed close to its edges. Logos are stored in this browser for the demo.</p>
          <p className="mt-1">See the result in <Link href="/explore" className="text-teal-strong underline">Explore Organisation</Link>. The Workspace keeps the LOGIC ONE product logo.</p>
        </div>
      </SettingsPanel>
    </div>
  );
}

export function BrandingSettings() {
  const config = useExploreConfig();
  const { can } = usePermissions();
  const canEdit = can("explore.configure");
  return (
    <QueryBoundary queries={[config]} skeleton={<TableSkeleton />}>
      {() =>
        config.data ? (
          <div className="space-y-4">
            {!canEdit ? <p className="border border-line bg-offwhite p-3 text-sm text-slate">Changing logos needs the “Configure organisation &amp; Explore modules” permission.</p> : null}
            <BrandingEditor config={config.data} canEdit={canEdit} />
          </div>
        ) : null
      }
    </QueryBoundary>
  );
}

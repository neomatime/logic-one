"use client";

import { Image as ImageIcon, ImageUp, LogIn, Moon, Palette, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { DEFAULT_DARK_BACKGROUND, darkBackgroundProblem, darkSurfaceTokens, isHex } from "@/lib/organisation-config/colour";
import Link from "next/link";
import { useRef, useState } from "react";
import { QueryBoundary, TableSkeleton } from "@/components/common/states";
import { OrgMark, OrgWordmark } from "@/components/explore/explore-layout";
import { DEFAULT_PRODUCT_NAME, DEFAULT_PRODUCT_TAGLINE, LogicOneLogo } from "@/components/layout/brand";
import { HeroBackground } from "@/components/layout/hero-background";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/menus";
import { useExploreConfig } from "@/features/explore/hooks";
import { useAppMutation, usePermissions } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { HeroFocus, LogoUploads, OrganisationConfig, ProductBranding } from "@/types/explore";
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

const DEFAULT_HERO = { kind: "brand" as const, alt: "Architectural monolith with a teal light wave" };

/** The hero artwork behind every page header, the sign-in page and the Explore overview. */
function HeroPanel({ config, canEdit }: { config: OrganisationConfig; canEdit: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const custom = config.heroImage.kind === "upload" && !!config.heroImage.blobId;
  const save = useAppMutation({
    mutationFn: (patch: Pick<OrganisationConfig, "heroImage"> | Pick<OrganisationConfig, "heroFocus">) => repositories.explore.updateConfig(patch),
    invalidate: ["explore"],
    success: "Hero background updated",
  });
  const upload = useAppMutation({
    mutationFn: (file: File) => repositories.explore.uploadImage(file),
    invalidate: [],
    onSuccess: (blobId) => save.mutate({ heroImage: { kind: "upload", blobId, alt: `${config.shortName} hero artwork` } }),
  });
  return (
    <SettingsPanel
      title="Hero background"
      description="The artwork behind the page headers in the Workspace, the sign-in page and the Explore Organisation overview. Replace it with your own graphics."
      icon={ImageIcon}
      action={custom ? <Button size="sm" variant="ghost" disabled={!canEdit} pending={save.isPending} onClick={() => save.mutate({ heroImage: DEFAULT_HERO })}><RotateCcw /> Restore default</Button> : null}
    >
      {/* A miniature page header, as employees will see it. */}
      <div className="relative isolate h-44 overflow-hidden border border-line bg-offwhite" aria-label="Hero background preview" role="img">
        <HeroBackground sizes="600px" priority={false} className="-z-10" defaultPosition="object-right" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-white via-white/80 to-transparent" />
        <div className="p-6">
          <span aria-hidden className="mb-3 block h-1 w-12 bg-teal" />
          <p className="text-2xl font-light text-navy">Page title</p>
          <p className="text-sm text-slate">Headings and text stay on the left, over a soft white fade.</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label="Upload hero background"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload.mutate(file);
            e.target.value = "";
          }}
        />
        <Button size="sm" variant="secondary" disabled={!canEdit} pending={upload.isPending || save.isPending} onClick={() => input.current?.click()}><ImageUp /> {custom ? "Replace image" : "Upload image"}</Button>
        {custom ? (
          <label className="flex items-center gap-2 text-sm text-graphite">
            Keep in view when cropped
            <Select aria-label="Keep in view when cropped" className="w-36" value={config.heroFocus ?? "right"} disabled={!canEdit} onChange={(e) => save.mutate({ heroFocus: e.target.value as HeroFocus })}>
              <option value="left">Left side</option>
              <option value="center">Centre</option>
              <option value="right">Right side</option>
            </Select>
          </label>
        ) : <span className="text-xs text-slate">Using the default LOGIC ONE artwork</span>}
      </div>
      <p className="mt-4 border-t border-line pt-4 text-xs text-slate">Use a wide landscape PNG, JPEG or WebP (about 2400 × 1000 pixels, up to 5 MB). Keep the main subject on the right: text sits on the left. In dark mode the image is dimmed automatically. Images are stored in this browser for the demo.</p>
    </SettingsPanel>
  );
}

/** A hidden file input with an Upload/Replace button and an optional Remove button. */
function UploadButtons({ label, has, canEdit, pending, accept = "image/png,image/svg+xml,image/webp,image/jpeg", onFile, onRemove, removeLabel = "Remove" }: { label: string; has: boolean; canEdit: boolean; pending: boolean; accept?: string; onFile: (f: File) => void; onRemove: () => void; removeLabel?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      <Button size="sm" variant="secondary" disabled={!canEdit} pending={pending} onClick={() => input.current?.click()}><ImageUp /> {has ? "Replace" : "Upload"}</Button>
      {has ? <Button size="sm" variant="ghost" disabled={!canEdit} onClick={onRemove}><Trash2 /> {removeLabel}</Button> : null}
    </>
  );
}

/** White-label the product: logo (light and dark), name and tagline. */
function ProductPanel({ config, canEdit }: { config: OrganisationConfig; canEdit: boolean }) {
  const product = config.product ?? {};
  const [name, setName] = useState(product.name ?? "");
  const [tagline, setTagline] = useState(product.tagline ?? "");
  const save = useAppMutation({
    mutationFn: (patch: Partial<ProductBranding>) => repositories.explore.updateConfig({ product: { ...product, ...patch } }),
    invalidate: ["explore"],
    success: "Product branding updated",
  });
  const reset = useAppMutation({
    mutationFn: () => repositories.explore.updateConfig({ product: {} }),
    invalidate: ["explore"],
    success: "LOGIC ONE branding restored",
    onSuccess: () => {
      setName("");
      setTagline("");
    },
  });
  const upload = useAppMutation({
    mutationFn: async ({ file, slot }: { file: File; slot: "logoBlobId" | "logoDarkBlobId" }) => ({ slot, blobId: await repositories.explore.uploadImage(file) }),
    invalidate: [],
    onSuccess: ({ slot, blobId }) => save.mutate({ [slot]: blobId }),
  });
  const customised = !!(product.logoBlobId || product.logoDarkBlobId || product.name || product.tagline);
  const textChanged = name.trim() !== (product.name ?? "") || tagline.trim() !== (product.tagline ?? "");
  const busy = upload.isPending || save.isPending;
  return (
    <SettingsPanel
      title="Product logo & name"
      description="Rebrand the product itself: the logo in the Workspace header, on the sign-in page and in the Explore footer, and the line beside it."
      icon={Sparkles}
      action={customised ? <Button size="sm" variant="ghost" disabled={!canEdit} pending={reset.isPending} onClick={() => reset.mutate()}><RotateCcw /> Restore LOGIC ONE</Button> : null}
    >
      {/* Previews use fixed colours so they show both surfaces whatever the current theme. */}
      <div className="grid gap-px border border-line bg-line sm:grid-cols-2">
        <div className="bg-white">
          <p className="px-3 pt-2 text-[11px] text-[#5b6b7d]">Light background</p>
          <div className="flex h-24 items-center justify-center px-4"><LogicOneLogo className="h-8" /></div>
        </div>
        <div className="dark" style={{ background: config.darkBackground ?? DEFAULT_DARK_BACKGROUND }}>
          <p className="px-3 pt-2 text-[11px] text-[#c7d0db]">Dark background</p>
          <div className="flex h-24 items-center justify-center px-4"><LogicOneLogo className="h-8" /></div>
        </div>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <p className="text-sm text-navy">Logo</p>
          <p className="mb-2 text-xs text-slate">For light backgrounds. A wide logo with a transparent background works best.</p>
          <div className="flex flex-wrap gap-2">
            <UploadButtons label="Upload product logo" has={!!product.logoBlobId} canEdit={canEdit} pending={busy} onFile={(file) => upload.mutate({ file, slot: "logoBlobId" })} onRemove={() => save.mutate({ logoBlobId: null })} />
          </div>
        </div>
        <div>
          <p className="text-sm text-navy">Logo for dark backgrounds (optional)</p>
          <p className="mb-2 text-xs text-slate">Shown exactly as uploaded, in dark mode and on dark surfaces. Without it, the logo above is shown in white.</p>
          <div className="flex flex-wrap gap-2">
            <UploadButtons label="Upload product logo for dark backgrounds" has={!!product.logoDarkBlobId} canEdit={canEdit} pending={busy} onFile={(file) => upload.mutate({ file, slot: "logoDarkBlobId" })} onRemove={() => save.mutate({ logoDarkBlobId: null })} />
          </div>
        </div>
        <FormField label="Product name" htmlFor="product-name" hint={`Read out by screen readers. Default: ${DEFAULT_PRODUCT_NAME}`}>
          <Input id="product-name" value={name} maxLength={40} disabled={!canEdit} placeholder={DEFAULT_PRODUCT_NAME} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Tagline beside the logo" htmlFor="product-tagline" hint={`Default: ${DEFAULT_PRODUCT_TAGLINE}`}>
          <Input id="product-tagline" value={tagline} maxLength={40} disabled={!canEdit} placeholder={DEFAULT_PRODUCT_TAGLINE} onChange={(e) => setTagline(e.target.value)} />
        </FormField>
      </div>
      {canEdit && textChanged ? (
        <div className="mt-3 flex justify-end">
          <Button size="sm" pending={save.isPending} onClick={() => save.mutate({ name: name.trim() || null, tagline: tagline.trim() || null })}>Save name &amp; tagline</Button>
        </div>
      ) : null}
      <p className="mt-4 border-t border-line pt-4 text-xs text-slate">PNG, SVG or WebP up to 5 MB, trimmed close to its edges. Stored in this browser for the demo.</p>
    </SettingsPanel>
  );
}

/** The client's own dark-mode background colour; panels and borders are derived from it. */
function DarkModePanel({ config, canEdit }: { config: OrganisationConfig; canEdit: boolean }) {
  const saved = config.darkBackground ?? null;
  const [value, setValue] = useState(saved ?? DEFAULT_DARK_BACKGROUND);
  const problem = darkBackgroundProblem(value);
  const save = useAppMutation({
    mutationFn: (darkBackground: string | null) => repositories.explore.updateConfig({ darkBackground }),
    invalidate: ["explore"],
    success: "Dark mode colour updated",
  });
  const preview = isHex(value) && !problem ? darkSurfaceTokens(value) : darkSurfaceTokens(DEFAULT_DARK_BACKGROUND);
  const changed = value.toLowerCase() !== (saved ?? DEFAULT_DARK_BACKGROUND).toLowerCase();
  return (
    <SettingsPanel
      title="Dark mode background"
      description="The page colour people see in dark mode. Panels and borders are shaded from it automatically. Leave the default to keep the LOGIC ONE dark navy."
      icon={Moon}
      action={saved ? <Button size="sm" variant="ghost" disabled={!canEdit} pending={save.isPending} onClick={() => { setValue(DEFAULT_DARK_BACKGROUND); save.mutate(null); }}><RotateCcw /> Restore default</Button> : null}
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-3">
          <FormField label="Background colour" htmlFor="dark-bg" error={problem ?? undefined} hint="A hex code, e.g. #0e1620">
            <div className="flex items-center gap-2">
              <input type="color" aria-label="Pick the dark mode background colour" value={isHex(value) ? value : DEFAULT_DARK_BACKGROUND} disabled={!canEdit} onChange={(e) => setValue(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer border border-line bg-white p-1 disabled:cursor-not-allowed" />
              <Input id="dark-bg" value={value} maxLength={7} disabled={!canEdit} onChange={(e) => setValue(e.target.value.trim())} />
            </div>
          </FormField>
          {canEdit && changed ? <Button size="sm" disabled={!!problem} pending={save.isPending} onClick={() => save.mutate(value.toLowerCase() === DEFAULT_DARK_BACKGROUND ? null : value.toLowerCase())}>Save colour</Button> : null}
          <p className="text-xs text-slate">Only dark mode changes. Light mode keeps its white and off-white surfaces.</p>
        </div>
        {/* A small dark-mode page, always shown dark whatever the current theme. */}
        <div className="dark border border-line" style={preview as React.CSSProperties} role="img" aria-label="Dark mode preview">
          <div className="bg-white p-4">
            <div className="mb-3 flex items-center justify-between border-b border-line pb-3"><LogicOneLogo className="h-5" /><span className="text-[11px] text-slate">Dark mode</span></div>
            <div className="border border-line bg-offwhite p-3">
              <p className="text-sm text-navy">Panel heading</p>
              <p className="text-xs text-slate">Secondary text stays readable on your colour.</p>
            </div>
          </div>
        </div>
      </div>
    </SettingsPanel>
  );
}

/** Optional separate artwork for the sign-in page. */
function SignInPanel({ config, canEdit }: { config: OrganisationConfig; canEdit: boolean }) {
  const own = config.signInImage?.kind === "upload" && !!config.signInImage.blobId;
  const save = useAppMutation({
    mutationFn: (signInImage: OrganisationConfig["signInImage"]) => repositories.explore.updateConfig({ signInImage }),
    invalidate: ["explore"],
    success: "Sign-in background updated",
  });
  const upload = useAppMutation({
    mutationFn: (file: File) => repositories.explore.uploadImage(file),
    invalidate: [],
    onSuccess: (blobId) => save.mutate({ kind: "upload", blobId, alt: "Sign-in artwork" }),
  });
  return (
    <SettingsPanel title="Sign-in page background" description="The landing page people see before they sign in. Leave it empty to use the hero background above." icon={LogIn}>
      <div className="relative isolate h-44 overflow-hidden border border-line bg-white" role="img" aria-label="Sign-in background preview">
        <HeroBackground signIn sizes="600px" priority={false} className="-z-10" defaultPosition="object-right" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-white via-white/80 to-transparent" />
        <div className="p-6">
          <LogicOneLogo className="h-6" />
          <span aria-hidden className="mt-4 mb-3 block h-1 w-12 bg-teal" />
          <p className="text-xl font-light text-navy">Sign in</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <UploadButtons label="Upload sign-in background" has={own} canEdit={canEdit} pending={upload.isPending || save.isPending} accept="image/png,image/jpeg,image/webp" onFile={(file) => upload.mutate(file)} onRemove={() => save.mutate(null)} removeLabel="Use the hero background" />
        {!own ? <span className="text-xs text-slate">Using the hero background</span> : null}
      </div>
    </SettingsPanel>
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
      <ProductPanel config={config} canEdit={canEdit} />
      <DarkModePanel config={config} canEdit={canEdit} />
      <HeroPanel config={config} canEdit={canEdit} />
      <SignInPanel config={config} canEdit={canEdit} />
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
          <p className="mt-1">See the result in <Link href="/explore" className="text-teal-strong underline">Explore Organisation</Link>.</p>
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
            {!canEdit ? <p className="border border-line bg-offwhite p-3 text-sm text-slate">Changing logos and the hero background needs the “Configure organisation &amp; Explore modules” permission.</p> : null}
            <BrandingEditor config={config.data} canEdit={canEdit} />
          </div>
        ) : null
      }
    </QueryBoundary>
  );
}

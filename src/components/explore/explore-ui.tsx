"use client";

import { useQuery } from "@tanstack/react-query";
import { Archive, ArchiveRestore, ImageUp, Lock, MoreHorizontal, Pencil, Send, Undo2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { CourseCover } from "@/features/learning/components/course-cover";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { Audience, ImageRef } from "@/types/explore";

/** Object URL for an uploaded image stored in the demo database (revoked on change/unmount). */
export function useBlobUrl(blobId?: string | null) {
  const { data: blob } = useQuery({
    queryKey: ["explore", "image", blobId],
    queryFn: async () => (await repositories.explore.getImage(blobId!)) ?? null,
    enabled: !!blobId,
    staleTime: Infinity,
  });
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

/** Renders brand artwork, an uploaded image, or a generated demo artwork. */
export function ExploreImage({ image, className, priority }: { image: ImageRef; className?: string; priority?: boolean }) {
  const { data: blob } = useQuery({
    queryKey: ["explore", "image", image.blobId],
    queryFn: async () => (await repositories.explore.getImage(image.blobId!)) ?? null,
    enabled: image.kind === "upload" && !!image.blobId,
    staleTime: Infinity,
  });
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  if (image.kind === "brand") {
    return (
      <span className={cn("relative block overflow-hidden bg-offwhite", className)}>
        <Image src="/images/brand/logic-one-hero-background.png" alt={image.alt} fill priority={priority} sizes="100vw" className="l1-hero-image object-cover object-right" />
      </span>
    );
  }
  if (image.kind === "upload" && url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={image.alt} className={cn("block object-cover", className)} />;
  }
  return <CourseCover seed={image.seed ?? 7} title={image.alt} className={cn("block", className)} />;
}

/** Monogram portrait used when no photograph has been uploaded. */
export function Portrait({ name, image, className }: { name: string; image: ImageRef; className?: string }) {
  if (image.kind === "upload" && image.blobId) return <ExploreImage image={image} className={cn("aspect-[4/5] w-full", className)} />;
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <span className={cn("relative flex aspect-[4/5] w-full items-end overflow-hidden bg-navy", className)} role="img" aria-label={image.alt}>
      <CourseCover seed={image.seed ?? 3} className="absolute inset-0 size-full opacity-60" />
      <span className="relative m-4 text-4xl font-light tracking-tight text-white">{initials}</span>
    </span>
  );
}

/**
 * Square profile picture at any size: the uploaded photo, or the profile's artwork with initials.
 * Size and initials type size come from `className` (e.g. "size-12 text-sm").
 */
export function Avatar({ name, image, className }: { name: string; image: ImageRef; className?: string }) {
  if (image.kind === "upload" && image.blobId) return <ExploreImage image={{ ...image, alt: name }} className={cn("aspect-square shrink-0 object-cover", className)} />;
  const initials = name.split(/\s+/).filter(Boolean).map((p) => p[0]!.toUpperCase()).slice(0, 2).join("");
  return (
    <span aria-hidden className={cn("relative flex aspect-square shrink-0 items-center justify-center overflow-hidden bg-navy font-medium tracking-wide text-white", className)}>
      <CourseCover seed={image.seed ?? 3} className="absolute inset-0 size-full opacity-70" />
      <span className="relative">{initials}</span>
    </span>
  );
}

/** Fades content in on scroll. Use `as="li"` inside lists so list semantics stay valid. */
export function Reveal({ children, className, delay = 0, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const reduce = useReducedMotion();
  if (reduce) return as === "li" ? <li className={className}>{children}</li> : <div className={className}>{children}</div>;
  const Motion = as === "li" ? motion.li : motion.div;
  return (
    <Motion className={className} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </Motion>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 flex items-center gap-3 text-xs font-medium tracking-[0.24em] text-teal-strong uppercase"><span aria-hidden className="h-px w-8 bg-teal" />{children}</p>;
}

export function PageIntro({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mx-auto max-w-6xl px-6 pt-14 pb-10 md:px-10 md:pt-20">
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h1 className="max-w-3xl text-4xl leading-[1.1] font-light tracking-[-0.02em] text-navy md:text-[52px]">{title}</h1>
      {description ? <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-slate">{description}</p> : null}
      {children}
    </header>
  );
}

export function Container({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto max-w-6xl px-6 md:px-10", className)} {...props} />;
}

export function AudienceBadge({ audience }: { audience: Audience }) {
  return audience === "employees" ? <Badge tone="info"><Lock className="size-3" /> Employees only</Badge> : null;
}

const STATUS_TONE = { draft: "neutral", published: "teal", archived: "neutral", closed: "amber" } as const;

/** Status and admin actions, rendered only for administrators. */
export function AdminControls({
  status,
  onEdit,
  onStatus,
  closable,
  label,
}: {
  status: "draft" | "published" | "archived" | "closed";
  onEdit: () => void;
  onStatus: (s: "draft" | "published" | "archived" | "closed") => void;
  closable?: boolean;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-2" onClick={(e) => e.preventDefault()}>
      <Badge tone={STATUS_TONE[status]} className="capitalize">{status}</Badge>
      <DropdownMenu>
        <DropdownMenuTrigger className="p-1 text-slate hover:bg-line-soft hover:text-navy" aria-label={`Manage ${label}`}>
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit</DropdownMenuItem>
          {status !== "published" && status !== "archived" ? <DropdownMenuItem onSelect={() => onStatus("published")}><Send /> Publish</DropdownMenuItem> : null}
          {status === "published" ? <DropdownMenuItem onSelect={() => onStatus("draft")}><Undo2 /> Unpublish to draft</DropdownMenuItem> : null}
          {closable && status === "published" ? <DropdownMenuItem onSelect={() => onStatus("closed")}>Close vacancy</DropdownMenuItem> : null}
          <DropdownMenuSeparator />
          {status === "archived" ? (
            <DropdownMenuItem onSelect={() => onStatus("draft")}><ArchiveRestore /> Restore as draft</DropdownMenuItem>
          ) : (
            <DropdownMenuItem destructive onSelect={() => onStatus("archived")}><Archive /> Archive</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}

/** Pick a generated demo artwork or upload an image. */
export function ImagePicker({ value, onChange, label = "Image" }: { value: ImageRef; onChange: (img: ImageRef) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const seeds = [11, 37, 53, 67, 83, 101, 131, 157];
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-medium text-graphite">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <ExploreImage image={value} className="h-16 w-24 border border-line" />
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Demo artwork">
          {seeds.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={value.kind === "demo" && value.seed === s} aria-label={`Demo artwork ${s}`} onClick={() => onChange({ kind: "demo", seed: s, alt: value.alt })} className={cn("h-9 w-12 overflow-hidden border", value.kind === "demo" && value.seed === s ? "border-teal ring-2 ring-teal/30" : "border-line")}>
              <CourseCover seed={s} className="size-full" />
            </button>
          ))}
        </div>
        <Button type="button" size="sm" variant="secondary" pending={busy} onClick={() => input.current?.click()}><ImageUp /> Upload</Button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={`Upload ${label.toLowerCase()}`}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            try {
              const blobId = await repositories.explore.uploadImage(file);
              onChange({ kind: "upload", blobId, alt: value.alt || file.name });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Upload failed");
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
    </fieldset>
  );
}

/** Shown when a section is employee-only and the visitor is not signed in. */
export function EmployeeGate({ title }: { title: string }) {
  return (
    <Container className="py-20">
      <div className="mx-auto max-w-lg border border-line p-10 text-center">
        <Lock className="mx-auto size-7 text-teal" strokeWidth={1.4} aria-hidden />
        <h2 className="mt-4 text-2xl font-light text-navy">{title} is for employees</h2>
        <p className="mt-2 text-sm text-slate">Sign in with your organisation account to continue.</p>
        <Button asChild className="mt-6"><Link href="/">Employee sign in</Link></Button>
      </div>
    </Container>
  );
}

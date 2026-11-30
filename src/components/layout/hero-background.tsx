"use client";

import Image from "next/image";
import { useBlobUrl } from "@/components/common/use-blob-url";
import { useExploreConfig } from "@/features/explore/hooks";
import { cn } from "@/lib/utils";
import type { HeroFocus } from "@/types/explore";

export const DEFAULT_HERO_SRC = "/images/brand/logic-one-hero-background.png";

const FOCUS: Record<HeroFocus, string> = { left: "object-left", center: "object-center", right: "object-right" };

/**
 * The organisation's hero artwork, shared by every page header, the sign-in page and the Explore overview.
 * Uses the uploaded image from Settings → Branding when there is one, otherwise the LOGIC ONE default.
 * `signIn` prefers the separate sign-in artwork when one is set.
 * Nothing renders until the configuration is known, so a client's own artwork never flashes the default first.
 */
export function HeroBackground({ className, defaultPosition, sizes = "100vw", priority = true, signIn = false }: { className?: string; defaultPosition?: string; sizes?: string; priority?: boolean; signIn?: boolean }) {
  const config = useExploreConfig();
  const c = config.data;
  const own = signIn && c?.signInImage?.kind === "upload" && c.signInImage.blobId ? c.signInImage : c?.heroImage;
  const blobId = own?.kind === "upload" ? (own.blobId ?? null) : null;
  const { url, pending } = useBlobUrl(blobId);

  if (config.isPending || pending) return null;
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" aria-hidden className={cn("l1-hero-image absolute inset-0 size-full object-cover", className, FOCUS[c?.heroFocus ?? "right"])} />;
  }
  return <Image src={DEFAULT_HERO_SRC} alt="" aria-hidden fill priority={priority} sizes={sizes} className={cn("l1-hero-image object-cover", className, defaultPosition)} />;
}

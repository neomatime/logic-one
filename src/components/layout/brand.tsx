"use client";

import { useBlobUrl } from "@/components/common/use-blob-url";
import { useExploreConfig } from "@/features/explore/hooks";
import { cn } from "@/lib/utils";

export const DEFAULT_PRODUCT_NAME = "LOGIC ONE";
export const DEFAULT_PRODUCT_TAGLINE = "KNOWLEDGE & COMPLIANCE";

/** The product's name and tagline: the client's own when configured in Settings → Branding. */
export function useProductBrand() {
  const p = useExploreConfig().data?.product;
  return { name: p?.name?.trim() || DEFAULT_PRODUCT_NAME, tagline: p?.tagline?.trim() || DEFAULT_PRODUCT_TAGLINE };
}

/**
 * Product logo. Shows the client's uploaded logo when there is one, otherwise the LOGIC ONE wordmark
 * (cropped from public/images/brand/logic-one-logo.png, 2172×724 with whitespace margins).
 * Space is reserved, empty, until the configuration is known so the default never flashes first.
 */
export function LogicOneLogo({ className }: { className?: string }) {
  const config = useExploreConfig();
  const p = config.data?.product;
  const { name } = useProductBrand();
  const light = useBlobUrl(p?.logoBlobId);
  const dark = useBlobUrl(p?.logoDarkBlobId);

  if (config.isPending || light.pending || dark.pending) return <span aria-hidden className={cn("inline-block aspect-[1835/265]", className)} />;
  if (!light.url && !dark.url) return <DefaultWordmark name={name} className={className} />;

  // Each surface uses its own upload when there is one. A dark-background logo is shown exactly as uploaded.
  // Without one, the light logo is shown in white; without a light logo, the LOGIC ONE wordmark is used in light mode.
  const img = "h-full w-auto max-w-[240px] object-contain";
  return (
    <span role="img" aria-label={name} className={cn("inline-flex items-center", className)}>
      <span className="contents dark:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {light.url ? <img src={light.url} alt="" className={img} /> : <DefaultWordmark className="h-full" />}
      </span>
      <span className="hidden dark:contents">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {dark.url ? <img src={dark.url} alt="" className={img} /> : <img src={light.url} alt="" className={cn(img, "l1-product-logo")} />}
      </span>
    </span>
  );
}

function DefaultWordmark({ name, className }: { name?: string; className?: string }) {
  return (
    <span
      role={name ? "img" : undefined}
      aria-label={name}
      aria-hidden={name ? undefined : true}
      className={cn("l1-logo inline-block aspect-[1835/265] bg-no-repeat", className)}
      style={{
        backgroundImage: "url(/images/brand/logic-one-logo.png)",
        backgroundSize: "118.4% auto",
        backgroundPosition: "50.4% 49%",
      }}
    />
  );
}

export function BrandLockup({ className, compact }: { className?: string; compact?: boolean }) {
  const { tagline } = useProductBrand();
  return (
    <span className={cn("flex items-center gap-5", className)}>
      <LogicOneLogo className={compact ? "h-[22px]" : "h-[26px]"} />
      {!compact && (
        <>
          <span aria-hidden className="hidden h-7 w-px bg-line sm:block" />
          <span className="tracking-label hidden text-[11px] font-medium text-navy uppercase sm:block">{tagline}</span>
        </>
      )}
    </span>
  );
}

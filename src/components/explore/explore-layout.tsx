"use client";

import { LayoutGrid, Menu, ShoppingBag } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { SheetContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/display";
import { useExploreConfig } from "@/features/explore/hooks";
import { enabledSections, navLabel, SECTION_PATH } from "@/lib/organisation-config";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import { useSessionStore } from "@/stores/session-store";
import type { OrganisationConfig } from "@/types/explore";
import { LogicOneLogo } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useBlobUrl } from "./explore-ui";
import { AccountMenu } from "./experience-switcher";

function useHydrated() {
  return useSyncExternalStore(
    (cb) => useSessionStore.persist.onFinishHydration(cb),
    () => useSessionStore.persist.hasHydrated(),
    () => false,
  );
}

/**
 * Organisation logo from configuration. Uses the supplied artwork when present
 * (inverse artwork in dark mode or on dark surfaces), otherwise a type wordmark.
 */
export function OrgWordmark({ config, className, inverse }: { config: OrganisationConfig; className?: string; inverse?: boolean }) {
  const uploads = config.logo.uploads;
  const lightUrl = useBlobUrl(uploads?.wordmarkBlobId);
  const darkUrl = useBlobUrl(uploads?.wordmarkDarkBlobId);
  const art = config.logo.artwork;
  if (uploads?.wordmarkBlobId) {
    if (!lightUrl) return <span className={cn("inline-block h-[18px] w-24", className)} aria-hidden />;
    // Surfaces swap in dark mode, so `inverse` (a navy band) uses the dark-background version in light mode.
    const onDark = (dark: boolean) => (inverse ? !dark : dark);
    const img = (dark: boolean) => {
      const useDarkFile = onDark(dark) && !!darkUrl;
      const whiten = onDark(dark) && !darkUrl;
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={useDarkFile ? darkUrl : lightUrl} alt="" className={cn("block h-[18px] w-auto max-w-none object-contain", whiten && "brightness-0 invert", className, dark ? "hidden dark:block" : "dark:hidden")} />
      );
    };
    return <span role="img" aria-label={config.name} className="inline-flex">{img(false)}{img(true)}</span>;
  }
  if (art) {
    const style = (src: string) => ({ backgroundImage: `url("${src}")`, backgroundSize: art.backgroundSize, backgroundPosition: art.backgroundPosition, aspectRatio: art.aspect });
    const base = cn("inline-block h-[18px] bg-no-repeat", className);
    // Light and dark surfaces swap in dark mode (bg-navy turns light), so swap artwork with them.
    const [light, dark] = inverse ? [art.wordmarkInverse, art.wordmark] : [art.wordmark, art.wordmarkInverse];
    return (
      <span role="img" aria-label={config.name} className="inline-flex">
        <span className={cn(base, "dark:hidden")} style={style(light)} />
        <span className={cn(base, "hidden dark:inline-block")} style={style(dark)} />
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-baseline gap-1.5 text-[22px] leading-none tracking-[0.18em]", className)} aria-label={config.name}>
      <span className={cn("font-semibold", inverse ? "text-white" : "text-navy")}>{config.logo.wordmark}</span>
      {config.logo.accentWord ? <span className="text-[13px] font-medium tracking-[0.3em] text-teal-strong">{config.logo.accentWord}</span> : null}
    </span>
  );
}

/**
 * Brand icon (e.g. the HIMARK "H"), drawn as a mask filled with the text colour so
 * one file works on light, dark and navy surfaces.
 */
export function OrgMark({ config, className, inverse }: { config: OrganisationConfig; className?: string; inverse?: boolean }) {
  const uploads = config.logo.uploads;
  const uploaded = useBlobUrl(uploads?.markBlobId);
  if (uploads?.markBlobId && uploads.tintMark === false) {
    if (!uploaded) return null;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={uploaded} alt="" aria-hidden className={cn("inline-block aspect-square shrink-0 object-contain", className)} />;
  }
  const src = uploads?.markBlobId ? uploaded : config.logo.artwork?.mark;
  if (!src) return null;
  const mask = `url("${src}") center / contain no-repeat`;
  return <span aria-hidden className={cn("inline-block aspect-square shrink-0 bg-current", inverse ? "text-white" : "text-navy", className)} style={{ mask, WebkitMask: mask }} />;
}

function isActive(pathname: string, href: string) {
  return href === "/explore" ? pathname === "/explore" : pathname === href || pathname.startsWith(`${href}/`);
}

export function ExploreHeader() {
  const pathname = usePathname();
  const config = useExploreConfig();
  const hydrated = useHydrated();
  const signedIn = useSessionStore((s) => !!s.userId);
  const cartCount = useCartStore((s) => s.lines.reduce((n, l) => n + l.quantity, 0));
  const [open, setOpen] = useState(false);
  const sections = config.data ? enabledSections(config.data) : [];

  const links = (onNavigate?: () => void, mobile?: boolean) =>
    sections.map((s) => {
      const href = SECTION_PATH[s];
      const active = isActive(pathname, href);
      return (
        <li key={s}>
          <Link
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn("relative block whitespace-nowrap transition-colors duration-150", mobile ? "px-4 py-3 text-[15px]" : "py-2 text-[14px]", active ? "text-navy" : "text-slate hover:text-navy")}
          >
            {navLabel(config.data!, s)}
            {active && !mobile ? <motion.span layoutId="explore-nav" className="absolute inset-x-0 -bottom-[22px] h-[2px] bg-teal" transition={{ duration: 0.2 }} /> : null}
          </Link>
        </li>
      );
    });

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center gap-6 px-5 md:px-10">
        <Button variant="ghost" size="icon" className="xl:hidden" aria-label="Open Explore navigation" onClick={() => setOpen(true)}>
          <Menu className="size-5" />
        </Button>
        <Link href="/explore" aria-label={`${config.data?.name ?? "Organisation"} — Explore overview`} className="shrink-0">
          {config.data ? <OrgWordmark config={config.data} /> : <Skeleton className="h-6 w-32" />}
        </Link>
        <nav aria-label="Explore" className="hidden flex-1 xl:block">
          <ul className="flex items-center justify-center gap-7">{config.data ? links() : null}</ul>
        </nav>
        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          <ThemeToggle iconClassName="size-5" />
          {config.data?.enabledModules.shop && signedIn ? (
            <Link href="/explore/shop/cart" className="relative inline-flex size-10 items-center justify-center text-navy hover:bg-offwhite" aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}>
              <ShoppingBag className="size-5" strokeWidth={1.6} />
              {cartCount ? <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-teal text-[10px] text-white">{cartCount}</span> : null}
            </Link>
          ) : null}
          {!hydrated ? null : signedIn ? (
            <>
              <Button asChild variant="secondary" size="sm" className="hidden sm:inline-flex">
                <Link href="/overview"><LayoutGrid /> Workspace</Link>
              </Button>
              <AccountMenu variant="explore" />
            </>
          ) : (
            <Button asChild size="sm"><Link href="/">Employee sign in</Link></Button>
          )}
        </div>
      </div>
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <SheetContent side="left" title={config.data?.name ?? "Explore"} className="w-[min(86vw,320px)]">
          <nav aria-label="Explore mobile" className="py-2"><ul>{config.data ? links(() => setOpen(false), true) : null}</ul></nav>
          {signedIn ? <div className="border-t border-line p-4"><Button asChild className="w-full"><Link href="/overview" onClick={() => setOpen(false)}><LayoutGrid /> Go to Workspace</Link></Button></div> : null}
        </SheetContent>
      </DialogPrimitive.Root>
    </header>
  );
}

export function ExploreFooter() {
  const config = useExploreConfig();
  const c = config.data;
  return (
    <footer className="mt-24 border-t border-line bg-offwhite">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr] md:px-10">
        <div>
          {c ? <OrgWordmark config={c} className="h-6" /> : null}
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate">{c?.tagline}</p>
        </div>
        <nav aria-label="Footer">
          <p className="mb-3 text-xs font-medium tracking-[0.2em] text-slate uppercase">Explore</p>
          <ul className="space-y-2 text-sm">{c ? enabledSections(c).map((s) => <li key={s}><Link className="text-graphite hover:text-teal-strong" href={SECTION_PATH[s]}>{navLabel(c, s)}</Link></li>) : null}</ul>
        </nav>
        <div className="text-sm text-graphite">
          <p className="mb-3 text-xs font-medium tracking-[0.2em] text-slate uppercase">Contact</p>
          <p>{c?.contact.address}</p>
          <p className="mt-1">{c?.contact.email}</p>
          <p className="mt-1">{c?.contact.phone}</p>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-slate md:px-10">
          <span>© {new Date().getFullYear()} {c?.name}. Demonstration content.</span>
          <span className="flex items-center gap-2">Powered by <LogicOneLogo className="h-3.5" /></span>
        </div>
      </div>
    </footer>
  );
}

export function ExploreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <ExploreHeader />
      <main id="main-content" className="flex-1" tabIndex={-1}>
        {children}
      </main>
      <ExploreFooter />
    </div>
  );
}

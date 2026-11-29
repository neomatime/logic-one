import { cn } from "@/lib/utils";

/**
 * LOGIC ONE wordmark, cropped from the supplied brand artwork
 * (public/images/brand/logic-one-logo.png, 2172×724 with whitespace margins).
 */
export function LogicOneLogo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="LOGIC ONE"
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
  return (
    <span className={cn("flex items-center gap-5", className)}>
      <LogicOneLogo className={compact ? "h-[22px]" : "h-[26px]"} />
      {!compact && (
        <>
          <span aria-hidden className="hidden h-7 w-px bg-line sm:block" />
          <span className="tracking-label hidden text-[11px] font-medium text-navy sm:block">KNOWLEDGE &amp; COMPLIANCE</span>
        </>
      )}
    </span>
  );
}

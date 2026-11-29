import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Shared page header: the architectural monolith artwork with real HTML text on top.
 * The image is decorative and positioned so the monolith stays clear of the copy.
 */
export function PageHero({
  title,
  description,
  eyebrow,
  children,
  size = "md",
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  children?: React.ReactNode;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <section className={cn("relative isolate overflow-hidden bg-offwhite", size === "lg" ? "min-h-[232px]" : "min-h-[168px]", className)}>
      <Image
        src="/images/brand/logic-one-hero-background.png"
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 80vw, 100vw"
        className="l1-hero-image -z-10 object-cover object-[78%_44%] opacity-95 md:object-[right_42%]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-white via-white/85 to-white/0 md:via-white/70 md:to-transparent" />
      <div className={cn("relative px-6 md:px-11", size === "lg" ? "py-12" : "py-8")}>
        {eyebrow}
        <span aria-hidden className="mb-5 block h-[5px] w-16 bg-teal" />
        <h1 className={cn("font-light tracking-[-0.02em] text-navy", size === "lg" ? "text-4xl md:text-[46px] md:leading-[1.1]" : "text-3xl md:text-[40px] md:leading-[1.1]")}>
          {title}
        </h1>
        {description ? <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate md:text-[17px]">{description}</p> : null}
        {children}
      </div>
    </section>
  );
}

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge, type Tone } from "@/components/ui/display";
import { cn } from "@/lib/utils";

export function SectionCard({
  title,
  description,
  href,
  linkLabel,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("flex flex-col border border-line bg-white transition-colors duration-200 hover:border-[#d5dbe0]", className)} aria-label={title}>
      <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
        <div className="min-w-0">
          <h2 className="text-[19px] font-normal tracking-[-0.01em] text-navy">{title}</h2>
          {description ? <p className="mt-0.5 text-[13px] text-slate">{description}</p> : null}
        </div>
        {action ?? (href ? <TextLink href={href}>{linkLabel ?? "View all"}</TextLink> : null)}
      </header>
      <div className={cn("flex-1 px-5 pb-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function TextLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-teal-strong transition-colors hover:text-navy", className)}>
      {children}
      <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/** Maps domain statuses to display labels and tones in one place. */
const STATUS: Record<string, [string, Tone]> = {
  open: ["Open", "amber"],
  "in-progress": ["In Progress", "teal"],
  completed: ["Completed", "success"],
  withdrawn: ["Withdrawn", "neutral"],
  draft: ["Draft", "neutral"],
  published: ["Published", "teal"],
  active: ["Active", "teal"],
  archived: ["Archived", "neutral"],
  scheduled: ["Scheduled", "info"],
  investigating: ["Investigating", "amber"],
  resolved: ["Resolved", "success"],
  submitted: ["Submitted", "info"],
  approved: ["Approved", "success"],
  declined: ["Declined", "danger"],
  finalised: ["Finalised", "success"],
  planned: ["Planned", "info"],
  "not-started": ["Not Started", "neutral"],
  invited: ["Invited", "info"],
  deactivated: ["Deactivated", "neutral"],
  high: ["High", "danger"],
  medium: ["Medium", "amber"],
  low: ["Low", "neutral"],
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const [label, tone] = STATUS[status] ?? [status, "neutral" as Tone];
  return (
    <Badge tone={tone} className={className}>
      {label}
    </Badge>
  );
}

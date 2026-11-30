import { Badge } from "@/components/ui/display";
import { formatDate } from "@/lib/dates";
import type { CompetenceStatus } from "@/types/domain";
import { STATUS_LABEL } from "../services/competence";

export function competenceTone(status: CompetenceStatus) {
  if (status === "competent" || status === "completed") return "success" as const;
  if (status === "expired" || status === "not-yet-competent") return "danger" as const;
  if (status === "in-progress") return "info" as const;
  return "neutral" as const;
}

/** A learner's course status, reading "Competent until <date>" when the competence expires. */
export function CompetenceStatusBadge({ status, expiresAt, className }: { status: CompetenceStatus; expiresAt?: string | null; className?: string }) {
  return (
    <Badge tone={competenceTone(status)} className={className}>
      {status === "competent" && expiresAt ? `Competent until ${formatDate(expiresAt)}` : STATUS_LABEL[status]}
    </Badge>
  );
}

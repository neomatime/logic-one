import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

export function toDate(value: string | Date): Date {
  return typeof value === "string" ? parseISO(value) : value;
}

export function formatDate(value: string | Date | null | undefined, pattern = "dd MMM yyyy"): string {
  if (!value) return "-";
  const date = toDate(value);
  return isValid(date) ? format(date, pattern) : "-";
}

export function formatDateTime(value: string | Date | null | undefined): string {
  return formatDate(value, "dd MMM yyyy, HH:mm");
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatDate(start, "HH:mm")} – ${formatDate(end, "HH:mm")}`;
}

export function daysUntil(value: string | Date, today = new Date()): number {
  return differenceInCalendarDays(toDate(value), today);
}

export type DueTone = "overdue" | "today" | "soon" | "later";

export function dueStatus(value: string | Date, today = new Date()): { label: string; tone: DueTone; days: number } {
  const days = daysUntil(value, today);
  if (days < 0) return { label: `Overdue by ${-days} day${days === -1 ? "" : "s"}`, tone: "overdue", days };
  if (days === 0) return { label: "Due Today", tone: "today", days };
  if (days <= 14) return { label: `Due in ${days} day${days === 1 ? "" : "s"}`, tone: "soon", days };
  return { label: `Due in ${days} days`, tone: "later", days };
}

export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function quarterLabel(date = new Date()): string {
  return `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`;
}

/** The next employment anniversary on or after `today`. */
export function nextAnniversary(start: Date, today = new Date()): Date {
  const candidate = new Date(today.getFullYear(), start.getMonth(), start.getDate(), 17);
  if (differenceInCalendarDays(candidate, today) < 0) candidate.setFullYear(candidate.getFullYear() + 1);
  return candidate;
}

/** The most recent employment anniversary strictly before `today`. */
export function previousAnniversary(start: Date, today = new Date()): Date {
  const next = nextAnniversary(start, today);
  const previous = new Date(next);
  previous.setFullYear(next.getFullYear() - 1);
  return previous;
}

export function declarationCycleLabel(dueDate: Date): string {
  return `${dueDate.getFullYear() - 1}–${dueDate.getFullYear()}`;
}

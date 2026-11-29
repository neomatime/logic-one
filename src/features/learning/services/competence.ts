/**
 * Course competence rules: validity windows and competence status.
 * Pure functions only, so the mock adapters, seeds and UI share one source of truth.
 */

/**
 * Adds calendar months to an ISO timestamp (UTC), keeping the time of day.
 * The day is clamped to the end of the target month, so 31 Jan + 1 month is 28/29 Feb.
 */
export function addMonths(iso: string, months: number): string {
  const date = new Date(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString();
}

/**
 * Competence-record bookkeeping for the mock learning adapter: awards, failed attempts,
 * completion without a test, certificates, linked obligations and expiry.
 * A real backend runs refreshExpiry on a schedule; the demo runs it whenever records load.
 */

import { addMonths, competenceScope } from "@/features/learning/services/competence";
import { formatDate } from "@/lib/dates";
import { createId } from "@/lib/utils";
import type { CompetenceEvent, CompetenceRecord, Course, ID } from "@/types/domain";
import type { Viewer } from "./explore";
import { collection, getMockActor, nowIso, recordAudit } from "./runtime";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Reminders go out this many days before expiry; reopened obligations fall due this many days after it. */
export const REMINDER_DAYS = 30;

export const competenceRecords = collection("competenceRecords");
const courses = collection("courses");
const certifications = collection("certifications");
const obligations = collection("obligations");
const notifications = collection("notifications");

const users = collection("users");

/**
 * The learners whose competence the viewer manages: everyone (null) for learning authors,
 * HR and system admins; only direct reports for managers; nobody for anyone else.
 */
export async function managedLearners(v: Viewer): Promise<Set<ID> | null> {
  const scope = competenceScope(v.can);
  if (scope === "all") return null;
  if (scope === "none" || !v.userId) return new Set();
  return new Set((await users.all()).filter((u) => u.managerId === v.userId).map((u) => u.id));
}

export function canManageCompetence(v: Viewer) {
  return competenceScope(v.can) !== "none";
}

function event(type: CompetenceEvent["type"], detail: string, by: ID | null = getMockActor(), at = nowIso()): CompetenceEvent {
  return { at, type, by, detail };
}

async function notify(userId: ID, title: string, body: string) {
  await notifications.insert({ userId, title, body, href: "/learning", category: "learning", read: false }, "ntf");
}

export async function findRecord(userId: ID, courseId: ID) {
  return (await competenceRecords.all()).find((r) => r.userId === userId && r.courseId === courseId);
}

/** The learner's record for the course, created as in-progress on their first activity. */
export async function ensureRecord(course: Course, userId: ID): Promise<CompetenceRecord> {
  const existing = await findRecord(userId, course.id);
  if (existing) return existing;
  return competenceRecords.insert(
    {
      userId,
      courseId: course.id,
      status: "in-progress",
      awardedAt: null,
      expiresAt: null,
      score: null,
      attemptsAllowed: course.competence.maxAttempts,
      attemptsUsed: 0,
      history: [],
    },
    "cr",
  );
}

/** Closes the learner's open training obligations linked to the course. */
async function closeObligations(courseId: ID, userId: ID) {
  for (const o of (await obligations.all()).filter((o) => o.assigneeId === userId && o.linkedCourseId === courseId && o.status !== "completed" && o.status !== "withdrawn")) {
    await obligations.patch(o.id, { status: "completed", completedAt: nowIso() });
  }
}

/** Issues the course certificate, or renews the existing one with the new dates. */
async function issueCertificate(course: Course, userId: ID, expiresAt: string | null) {
  const existing = (await certifications.all()).find((c) => c.userId === userId && c.courseId === course.id && c.source === "internal");
  if (existing) {
    await certifications.patch(existing.id, { issuedAt: nowIso(), expiresAt });
    return;
  }
  await certifications.insert(
    { userId, name: course.title, issuer: "HIMARK Learning", issuedAt: nowIso(), expiresAt, credentialId: createId("HM").toUpperCase(), source: "internal", courseId: course.id },
    "cert",
  );
}

/** A passed final test: competent until the course's validity runs out (or for good). */
export async function awardCompetence(course: Course, record: CompetenceRecord, score: number, attemptsUsed: number) {
  const awardedAt = nowIso();
  const expiresAt = course.competence.validityMonths === null ? null : addMonths(awardedAt, course.competence.validityMonths);
  const wasExpired = record.status === "expired";
  const updated = await competenceRecords.patch(record.id, {
    status: "competent",
    awardedAt,
    expiresAt,
    score,
    attemptsUsed,
    history: [...record.history, event("awarded", `${wasExpired ? "Re-qualified" : "Passed the final test"} with ${score}%`, record.userId, awardedAt)],
  });
  await issueCertificate(course, record.userId, expiresAt);
  await closeObligations(course.id, record.userId);
  await recordAudit("learning.competence-awarded", "Course", course.id, `Competent in ${course.title} (${score}%)`);
  return updated;
}

/** A failed final test; when the attempts run out the learner is not yet competent. */
export async function recordFailedAttempt(course: Course, record: CompetenceRecord, score: number, attemptsUsed: number) {
  const exhausted = attemptsUsed >= record.attemptsAllowed;
  return competenceRecords.patch(record.id, {
    status: exhausted ? "not-yet-competent" : record.status === "expired" ? "expired" : "in-progress",
    attemptsUsed,
    history: [
      ...record.history,
      event("attempt-failed", `Scored ${score}% (pass mark ${course.competence.passMark}%), attempt ${attemptsUsed} of ${record.attemptsAllowed}`, record.userId),
    ],
  });
}

/** Every module done on a course without a test: completed, with a certificate that never expires. */
export async function recordCompletion(course: Course, record: CompetenceRecord) {
  if (record.status === "completed" || record.status === "competent") return record;
  const updated = await competenceRecords.patch(record.id, {
    status: "completed",
    awardedAt: nowIso(),
    expiresAt: null,
    history: [...record.history, event("completed", "Completed every module", record.userId)],
  });
  await issueCertificate(course, record.userId, null);
  await closeObligations(course.id, record.userId);
  await recordAudit("course.completed", "Course", course.id, `Completed ${course.title}`);
  return updated;
}

/**
 * Expires lapsed competence (fresh final-test attempts, a notification and reopened
 * linked obligations) and sends one reminder per award within REMINDER_DAYS of expiry.
 */
export async function refreshExpiry(now = new Date()) {
  const records = (await competenceRecords.all()).filter((r) => r.status === "competent" && r.expiresAt);
  if (records.length === 0) return;
  const courseById = new Map((await courses.all()).map((c) => [c.id, c]));
  const at = now.toISOString();

  for (const record of records) {
    const course = courseById.get(record.courseId);
    if (!course) continue;
    const expiresAt = new Date(record.expiresAt!);

    if (expiresAt.getTime() < now.getTime()) {
      await competenceRecords.patch(record.id, {
        status: "expired",
        attemptsUsed: 0,
        attemptsAllowed: course.competence.maxAttempts,
        history: [...record.history, event("expired", `Competence expired on ${formatDate(expiresAt)}`, null, at)],
      });
      await notify(record.userId, `${course.title} competence has expired`, "Retake the final test to be competent again.");
      const due = new Date(now.getTime() + REMINDER_DAYS * DAY_MS).toISOString();
      for (const o of (await obligations.all()).filter((o) => o.assigneeId === record.userId && o.linkedCourseId === course.id && o.status === "completed")) {
        await obligations.patch(o.id, { status: "open", dueDate: due, completedAt: null });
      }
      continue;
    }

    const remindable = expiresAt.getTime() - now.getTime() <= REMINDER_DAYS * DAY_MS;
    const reminded = record.history.some((e) => e.type === "reminder-sent" && (!record.awardedAt || e.at >= record.awardedAt));
    if (remindable && !reminded) {
      await notify(record.userId, `${course.title} competence expires on ${formatDate(expiresAt)}`, "Retake the final test before then to stay competent.");
      await competenceRecords.patch(record.id, {
        history: [...record.history, event("reminder-sent", `Expiry reminder for ${formatDate(expiresAt)}`, null, at)],
      });
    }
  }
}

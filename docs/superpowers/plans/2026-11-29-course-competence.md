# Course Competence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Courses can require a competence test: a short quiz after each module (checkpoints that unlock the next module) plus a final test with a pass mark, limited attempts and a validity period. Each person and course has a competence record with an auditable history.

**Architecture:** This extends the existing Learning model in `src/types/domain.ts`, the
repository contract in `src/lib/api/contracts/index.ts` and the IndexedDB mock adapter in
`src/lib/api/mock-adapters/learning.ts`.
- **Tests:** module quizzes and the final test are `Assessment` records with a `kind`. They are
  no longer lessons.
- **Unlock and expiry rules:** pure functions in `src/features/learning/services/competence.ts`,
  used by both the adapter and the UI.
- **Competence records:** a new `competenceRecords` collection.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 6, TanStack Query, React Hook Form + zod v4, Vitest + fake-indexeddb, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-29-course-competence-design.md`

## Global Constraints

- Questions are multiple choice with exactly one correct answer and **2 to 5 options**.
- Defaults: final test pass mark **80**, final test max attempts **3**, module quiz pass mark **70**, validity **12** months. Validity choices are **6 | 12 | 24 | 36 | null** (null = never expires).
- Module quizzes allow unlimited retries and don't count toward competence. Only the final test decides competence.
- After a failed attempt, the final test shows which questions were wrong but **never the correct answers**. Explanations are shown only after passing.
- Competence history is **append-only**.
- Reminders go out **30 days** before expiry and on expiry, as in-app notifications (`category: "learning"`).
- Extra attempts need a reason and the `learning.assign` or `learning.author` permission, and they're audited (`recordAudit`).
- UI rules: no side panels (modals or pages only), custom pickers (`Select`, `Input type="date"`), hard edges, light and dark tokens. See `docs/design-system.md`.
- Bump `DEMO_SEED_VERSION` in `src/data/demo-config.ts` (currently 19 → **20**).
- Status labels (exact copy): `Not started`, `In progress`, `Competent`, `Not yet competent`, `Expired`, `Completed`.

## Review Focus

1. **Lessons reordered or removed in a module after someone passed its quiz.** Their unlock state is recomputed from current lessons. A newly added lesson must be completed, but the passed quiz still counts. *Test in Task 2.*
2. **An admin deletes the module quiz or empties the final test while learners are mid-course.** A deleted quiz no longer gates. A course with an empty final test can't be published; if it's already published, the test shows "being prepared" and nobody is marked competent. *Tests in Tasks 2 and 3.*
3. **Expiry while someone is mid-retake.** On expiry, attempts reset to the base allowance. Attempts used before expiry don't count against the re-qualification. *Test in Task 3.*
4. **Granting extra attempts to someone already competent or not started.** This is refused with a clear message: you can only grant to `not-yet-competent`, or to `in-progress` with attempts used. *Test in Task 3.*
5. **Turning the test off on a course where people are Competent.** Records stay as they are. New finishers become `completed`. *Test in Task 3.*

---

### Task 1: Data model, migration and seeds

**Files:**
- Modify: `src/types/domain.ts`: the `Course`, `Assessment` and `LearningProgress` area (around lines 175–247)
- Modify: `src/data/seeds/learning.ts`: `buildModules`, `seedCourses`, `seedAssessments`, `seedLearningRecords`
- Modify: `src/data/seeds/index.ts`: add the `competenceRecords` collection
- Modify: `src/data/demo-config.ts`: `DEMO_SEED_VERSION = 20`
- Test: `tests/unit/competence-seeds.test.ts`

**Interfaces:**
- Produces (types in `src/types/domain.ts`):
  - `type CompetenceValidity = 6 | 12 | 24 | 36 | null`
  - `interface CourseCompetence { required: boolean; passMark: number; maxAttempts: number; validityMonths: CompetenceValidity }`
  - `Course` gains `competence: CourseCompetence` and `finalTestId: ID | null`
  - `Assessment` gains `kind: "module" | "final"` and `moduleId: ID | null`. For the final test, `passMark` and `maxAttempts` mirror `course.competence`, and the adapter keeps them in sync.
  - `type CompetenceStatus = "not-started" | "in-progress" | "competent" | "not-yet-competent" | "expired" | "completed"`
  - `interface CompetenceEvent { at: ISODate; type: "awarded" | "completed" | "expired" | "attempts-granted" | "attempt-failed" | "reminder-sent"; by: ID | null; detail: string; amount?: number }`
  - `interface CompetenceRecord extends Entity { userId: ID; courseId: ID; status: CompetenceStatus; awardedAt: ISODate | null; expiresAt: ISODate | null; score: number | null; attemptsAllowed: number; attemptsUsed: number; history: CompetenceEvent[] }`
  - `SeedData.competenceRecords: CompetenceRecord[]`
- The lesson type `"assessment"` stays in `LessonType` for type compatibility, but no seeded or new course uses it.

- [ ] **Step 1: Write the failing test** `tests/unit/competence-seeds.test.ts`. Build seeds with `createSeedData()` (from `src/data/seeds`) and assert:
  - every seeded course has `competence` equal to `{ required: true, passMark: 70, maxAttempts: 3, validityMonths: 12 }` (the existing pass mark of 70 is carried over), and `finalTestId === \`a-${course.id}\``;
  - no lesson in any course has `type === "assessment"`;
  - every assessment with an `id` starting `a-` has `kind === "final"` and `moduleId === null`;
  - course `c-logic-one` has a module quiz (`kind === "module"`) for every module, each with `passMark === 70` and ≥ 2 questions with 2–5 options;
  - `u-john` has a `competenceRecords` entry for `c-infosec` with `status === "competent"`, `expiresAt` 12 months after `awardedAt`, and `history[0].type === "awarded"`;
  - no `completedLessonIds` entry ends with `-assessment`.
- [ ] **Step 2: Run it to verify it fails.** Run `pnpm vitest run tests/unit/competence-seeds.test.ts`. Expected: FAIL (the `competence` property is undefined).
- [ ] **Step 3: Implement the types and seed changes.**
  - `buildModules` stops adding the "Final Assessment" lesson.
  - `seedAssessments` adds `kind: "final", moduleId: null`. For `c-logic-one` it adds module quizzes `mq-c-logic-one-m{n}` with 2 questions each, generated like `genericQuestions` but about that module.
  - `seedLearningRecords` drops the `-assessment` id. For every `fullyDone` record it pushes a `CompetenceRecord` (`competent`, `awardedAt` = attempt date, `expiresAt` = +12 months, `attemptsAllowed: 3`, `attemptsUsed: 1`, `history: [{ type: "awarded", … }]`).
  - Also export `addMonths(iso: string, months: number): string` from `src/features/learning/services/competence.ts` (created here; Task 2 extends the file) and use it.
- [ ] **Step 4: Run the test to verify it passes.** Same command. Expected: PASS. Then run `pnpm typecheck`. Expected: errors only in `mock-adapters/learning.ts` and the learning UI files that Tasks 2–5 fix. List them in the commit message.
- [ ] **Step 5: Commit.** `git commit -m "feat(learning): competence data model and seed migration"`

### Task 2: Unlock and status rules (pure functions)

**Files:**
- Modify: `src/features/learning/services/competence.ts`
- Test: `tests/unit/competence-rules.test.ts`

**Interfaces:**
- Consumes: the Task 1 types; `addMonths`.
- Produces:
  - `interface ModuleState { moduleId: ID; lessonsDone: boolean; quiz: Assessment | null; quizPassed: boolean; unlocked: boolean; complete: boolean }`
  - `moduleStates(course: Course, progress: LearningProgress | undefined, quizzes: Assessment[]): ModuleState[]`. Module 0 is unlocked. Module *n* is unlocked when module *n−1* is `complete`. A module is `complete` when all its **published** lessons are in `completedLessonIds` and its quiz (if it exists, is published and has ≥ 1 question) has a passed attempt in `progress.attempts`.
  - `finalTestUnlocked(states: ModuleState[]): boolean`, true when every module is complete.
  - `isTestUsable(a: Assessment | undefined): boolean`, true when it is published with ≥ 1 question.
  - `effectiveStatus(record: CompetenceRecord | undefined, now: Date): CompetenceStatus`. This returns `"expired"` when `status === "competent"` and `expiresAt` is before `now`; otherwise the stored status, or `"not-started"`.
  - `daysUntilExpiry(record: CompetenceRecord, now: Date): number | null`
  - `STATUS_LABEL: Record<CompetenceStatus, string>`, using the exact copy from Global Constraints.

- [ ] **Step 1: Write the failing tests** in `tests/unit/competence-rules.test.ts`:
  - `unlocks modules in order`: with no progress, `[true, false, false]` for `unlocked`.
  - `module with an unpassed quiz blocks the next`: lessons done, quiz not passed → `complete === false` and the next module stays locked.
  - `deleted or empty quiz does not gate`: a quiz that is `null` or has 0 questions, with lessons done → `complete === true`. *(Review focus 2.)*
  - `newly added lesson must be completed but a passed quiz still counts`. *(Review focus 1.)*
  - `final test unlocks only when every module is complete`.
  - `effectiveStatus turns competent into expired after expiresAt`: `expiresAt` one day ago → `"expired"`; `validityMonths` null (`expiresAt` null) → stays `"competent"`.
  - `addMonths("2026-01-31T10:00:00.000Z", 1)` returns a date in February (clamped, not March).
- [ ] **Step 2: Run them to verify they fail.** Run `pnpm vitest run tests/unit/competence-rules.test.ts`. Expected: FAIL (functions not exported).
- [ ] **Step 3: Implement the functions listed above.**
- [ ] **Step 4: Run them to verify they pass.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(learning): module unlock and competence status rules"`

### Task 3: Repository: tests, attempts, competence records, expiry

**Files:**
- Modify: `src/lib/api/contracts/index.ts`, the `LearningRepository` interface (lines 103–140)
- Modify: `src/lib/api/mock-adapters/learning.ts`
- Modify: `src/hooks/use-data.ts`: add `keys.competence = ["learning", "competence"]` and `useCompetence()`
- Test: `tests/integration/competence.test.ts`; update `tests/integration/repositories.test.ts` (the existing learning tests, lines 48–75, for the new shape)

**Interfaces:**
- Consumes: the Task 1 types and the Task 2 functions.
- Produces (new or changed `LearningRepository` methods):
  - `createCourse(input: Pick<Course, "title" | "summary" | "collection" | "level" | "tags"> & { competence: CourseCompetence }): Promise<Course>`. When `required` is true, it creates an empty final test (`kind: "final"`, title `"<course> - Final test"`, `status: "draft"`) and sets `finalTestId`.
  - `updateCompetence(courseId: ID, competence: CourseCompetence): Promise<Course>`. It creates the final test if it's newly required, syncs `passMark` and `maxAttempts` onto the final test, and never changes existing records. *(Review focus 5.)*
  - `createModuleQuiz(courseId: ID, moduleId: ID): Promise<Assessment>`. This makes a `kind: "module"` quiz with `passMark: 70`, `maxAttempts: 0` (unlimited) and status `"published"`, and rejects a second quiz for the same module.
  - `updateCourse(... status: "published")` rejects with `"Add at least one question to the final test before publishing."` when `competence.required` is true and the final test has 0 questions, and with `"Module quiz for <module> has no questions."` when any module quiz is empty.
  - `submitAssessment(assessmentId, answers)` returns `Promise<AssessmentAttempt & { revealAnswers: boolean }>`.
    - **Module quiz:** rejects unless the module is unlocked and its lessons are done (`"Finish this module's lessons first."`). Unlimited attempts; `revealAnswers: true`.
    - **Final test:** rejects unless `finalTestUnlocked` (`"Complete every module before the final test."`) and `attemptsUsed < attemptsAllowed`, and rejects when the person is already competent and not expired. It increments `attemptsUsed`.
      - On a pass: status `competent`, `awardedAt`, `expiresAt` (via `addMonths`, or null), an `awarded` history event, and the certificate created or renewed with the same `expiresAt`.
      - On a fail: an `attempt-failed` event. When attempts run out, status becomes `not-yet-competent`.
      - `revealAnswers` equals `passed`.
    - **Courses without a test:** when every module is complete, status becomes `completed`, a `completed` event is added, and a certificate is issued with no expiry. Linked obligations close as they do today.
  - `listCompetence(): Promise<CompetenceRecord[]>`. Holders of `learning.assign` or `learning.author` get all records; everyone else gets their own. Before returning, it runs `refreshExpiry()`.
  - `grantAttempts(courseId: ID, userId: ID, extra: number, reason: string): Promise<CompetenceRecord>`.
    - Requires `learning.assign` or `learning.author`, `extra` between 1 and 5 and a `reason` of at least 5 characters.
    - Only applies to `not-yet-competent` records, or to `in-progress` records with `attemptsUsed > 0`; anything else gets `"Extra attempts can only be granted to someone who has used final-test attempts and is not competent."` *(Review focus 4.)*
    - Adds an `attempts-granted` event (`by`, `amount`, `detail` = reason), sets status to `in-progress` and calls `recordAudit("learning.attempts-granted", …)`.
  - The internal `refreshExpiry(now = new Date())` handles three cases:
    1. **Competent and expired:** status `expired`, an `expired` event, `attemptsUsed = 0`, `attemptsAllowed = course.competence.maxAttempts`, a notification `"<course> competence has expired"`, and linked obligations with status `completed` reopened to `"open"` with `dueDate` = now + 30 days.
    2. **Competent with ≤ 30 days left and no `reminder-sent` since `awardedAt`:** a notification `"<course> competence expires on <date>"` and a `reminder-sent` event.
    3. **Expired, and the final test is passed again:** treated like a pass (re-qualification).

- [ ] **Step 1: Write the failing tests** in `tests/integration/competence.test.ts`. Use `database.reset()` and `setSessionActor("u-john")` per test, the way `tests/integration/office.test.ts` does.
  - `module quiz blocks until lessons done, then unlimited retries reveal answers`
  - `final test is locked until every module is complete`
  - `passing the final test awards competence with expiry and renews the certificate`. Use `c-logic-one`, completing lessons and module quizzes with the correct indexes.
  - `failing every attempt makes the learner not yet competent`
  - `grantAttempts requires permission and a reason, and reopens attempts`. As `u-naledi` (employee) it is refused; as `u-lerato` (HR) it works and the history gains `attempts-granted`.
  - `grantAttempts is refused for a competent or not-started learner` *(Review focus 4)*
  - `expiry resets attempts, notifies and reopens linked obligations`. Shift `expiresAt` to yesterday via `database.write`, call `listCompetence()`, and expect `expired`, `attemptsUsed === 0` and an `expired` event. *(Review focus 3)*
  - `a reminder is sent once within 30 days of expiry`
  - `publishing a course that needs a test requires final-test questions` *(Review focus 2)*
  - `turning the test off keeps existing competent records` *(Review focus 5)*
  - `turning the test on leaves past completers as completed until they pass the final test`
- [ ] **Step 2: Run them to verify they fail.** Run `pnpm vitest run tests/integration/competence.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the contract and adapter changes listed above.** Replace `completeCourseIfDone` with `evaluateCompletion(course, record)`, which uses `moduleStates`. Update `tests/integration/repositories.test.ts` so its learning tests use the final test via `course.finalTestId` and the new `revealAnswers` field.
- [ ] **Step 4: Run the tests to verify they pass.** Run `pnpm vitest run`. Expected: all pass. Then run `pnpm typecheck`. Expected: errors only in the learning UI (Tasks 4–5).
- [ ] **Step 5: Commit.** `git commit -m "feat(learning): competence records, module quizzes, final test rules"`

### Task 4: Admin: course competence settings and quiz editors

**Files:**
- Modify: `src/features/learning/components/course-dialogs.tsx`: `CourseDialog` (line 34), `AssessmentEditor` (line 220)
- Create: `src/features/learning/components/competence-settings.tsx`
- Modify: `src/features/learning/components/course-detail.tsx`: the course menu (around lines 140–155) and module menus
- Test: `tests/integration/components.test.tsx` (add cases)

**Interfaces:**
- Consumes: Task 3 `createCourse`, `updateCompetence` and `createModuleQuiz`, plus the existing `saveQuestion`, `removeQuestion` and `deleteAssessment`.
- Produces:
  - `CompetenceFields({ value, onChange })`: the shared form block. It's the question "Does this course need a competence test?" (Yes/No, required on create), and when Yes, the pass mark (1–100), max attempts (1–10) and "Competence valid for" (`Select`: 6 months, 12 months, 24 months, 36 months, Never expires).
  - `CompetenceSettingsDialog({ course, open, onOpenChange })`
  - `AssessmentEditor` gains a `kind` prop. For `"module"` it hides max attempts and labels the dialog "Module quiz". The question schema enforces 2–5 options and exactly one correct answer.

- [ ] **Step 1: Write the failing component tests:**
  - `CourseDialog requires the competence question on create`: submitting without an answer shows `"Choose whether this course needs a competence test"`.
  - `CompetenceFields hides pass mark, attempts and validity when No is chosen`
  - `AssessmentEditor rejects a question with fewer than 2 or more than 5 options`
- [ ] **Step 2: Run them to verify they fail.** Run `pnpm vitest run tests/integration/components.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement the components.**
  - The course menu gets "Competence settings" and "Edit final test" (when required); remove "Create assessment".
  - Each module's menu gets "Add quiz", or "Edit quiz" and "Remove quiz" when one exists.
  - Publishing surfaces the Task 3 error as a toast.
- [ ] **Step 4: Run the tests to verify they pass.** Same command, then `pnpm typecheck` and `pnpm lint`. Expected: PASS, 0 errors.
- [ ] **Step 5: Commit.** `git commit -m "feat(learning): course competence settings and quiz editors"`

### Task 5: Learner flow: locked modules, quizzes, final test, status

**Files:**
- Modify: `src/features/learning/components/course-detail.tsx`: module and lesson list, and the content area (around lines 160–270)
- Modify: `src/features/learning/components/lesson-player.tsx`: `AssessmentRunner` (line 66)
- Modify: `src/features/learning/components/my-learning.tsx`: course cards show the competence status
- Test: `e2e/learning.spec.ts` (rewrite the existing test); `tests/integration/components.test.tsx`

**Interfaces:**
- Consumes: `moduleStates`, `finalTestUnlocked`, `effectiveStatus` and `STATUS_LABEL` (Task 2); `useCompetence` and `submitAssessment` returning `revealAnswers` (Task 3).
- Produces:
  - `AssessmentRunner({ assessment, mode: "module" | "final", attempts, attemptsAllowed, onPassed })`. In `"final"` mode, after a failed attempt it shows a correct or incorrect mark per question and **no correct answer and no explanation**. In `"module"` mode it shows the correct answer and explanation for every question after each try, with unlimited "Try again".
  - `CompetenceBanner({ course, record })`. It shows `STATUS_LABEL`, "Valid until <dd MMM yyyy>" for competent, and the attempts left during the final test.

- [ ] **Step 1: Write the failing tests:**
  - Component: `final-mode runner hides correct answers after a failed attempt`. Render with a failed attempt and assert the correct option text isn't marked as the answer and no explanation renders.
  - Component: `module-mode runner shows explanations after a failed try`.
  - E2E rewrite of `e2e/learning.spec.ts`, signed in as John on `c-logic-one`:
    1. Module 2 shows as locked, and the final test shows "Complete every module first".
    2. Complete module 1's lessons, then fail module quiz 1 and see the explanation.
    3. Pass module quiz 1 and see module 2 unlock.
    4. Complete the remaining modules and quizzes. The final test unlocks.
    5. Fail the final test once: the correct answers aren't shown and "2 attempts left" appears.
    6. Pass the final test: the banner shows "Competent" and "Valid until".
- [ ] **Step 2: Run them to verify they fail.** Run `pnpm vitest run tests/integration/components.test.tsx`, then `pnpm build && pnpm exec playwright test e2e/learning.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the learner flow.**
  - Each module header shows a lock icon with "Finish module <n−1> first" when it's locked, and its lessons can't be selected.
  - A "Module quiz" entry appears after each module's lessons, and a "Final test" entry after the last module.
  - My Learning course cards show a status badge (`Competent until …`, `Expired`, `Not yet competent`).
- [ ] **Step 4: Run the tests to verify they pass.** Same commands. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat(learning): locked modules, module quizzes and final test flow"`

### Task 6: Managers and admins: status list and extra attempts; docs

**Files:**
- Create: `src/features/learning/components/competence-roster.tsx`
- Modify: `src/features/learning/components/course-detail.tsx`: a "Competence" section for `learning.author` or `learning.assign` holders
- Modify: `src/features/performance/components/performance-tabs.tsx`: `LearningPerformance` (line 64) adds a "Competence" table for the manager's team
- Modify: `docs/backend-integration.md`, `docs/crud-matrix.md`, `README.md`
- Test: `e2e/learning.spec.ts` (add a test); `e2e/accessibility.spec.ts` (no new routes, so only the existing course page is covered)

**Interfaces:**
- Consumes: `useCompetence`, `grantAttempts`, `effectiveStatus` and `STATUS_LABEL`.
- Produces:
  - `CompetenceRoster({ course })`: a table of assigned learners and anyone with a record, with columns Name, Status, Valid until, Attempts (used/allowed) and an actions menu containing "Grant extra attempts".
  - `GrantAttemptsDialog({ courseId, userId, onOpenChange })`: Extra attempts (1–5) and a required Reason.
  - `TeamCompetenceTable()` in `LearningPerformance`: one row per team member and test course, with columns Person, Course, Status and Valid until. It covers only the manager's reporting line (the users whose `managerId` is the signed-in user, as `TeamRepository` uses today). Expired and not-yet-competent rows come first.

- [ ] **Step 1: Write the failing E2E test** `managers grant extra attempts with a reason`. Seed a not-yet-competent record for `u-naledi` on `c-hse` by failing 3 times while signed in as Naledi, then sign in as Lerato (HR). Open `c-hse`: the Competence section shows Naledi as "Not yet competent". Grant 1 attempt with the reason "Coaching completed". The status becomes "In progress".
  Add the assertion `the team learning view lists expired and not-yet-competent first`: as John on `/performance/learning`, the Competence table's first row has status "Not yet competent" for Naledi on `c-hse`.
- [ ] **Step 2: Run it to verify it fails.** Run `pnpm build && pnpm exec playwright test e2e/learning.spec.ts -g "extra attempts"`. Expected: FAIL.
- [ ] **Step 3: Implement the roster, the dialog and the docs.**
  - `backend-integration.md` gains a "Course competence" row: server-side unlock order, attempt limits, never returning final-test answers before a pass, append-only history, scheduled expiry and reminders, and the permission for granting attempts.
  - `crud-matrix.md` gains rows for course competence settings, module quizzes, the final test, competence records and extra attempts.
  - The README's Learning line mentions module quizzes, the final test and competence validity.
- [ ] **Step 4: Run the full checks.** Run `pnpm typecheck && pnpm lint && pnpm vitest run && pnpm build && pnpm exec playwright test`. Expected: 0 type errors, 0 lint errors, everything passing.
- [ ] **Step 5: Commit.** `git commit -m "feat(learning): competence roster, extra attempts and docs"`

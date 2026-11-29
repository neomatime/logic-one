# Course competence: module quizzes, final test and validity

Status: design, awaiting approval · 2026-11-29

## Intent

Every course loaded into LOGIC ONE Learning should be able to prove that an employee is
**competent**, not just that they clicked through it. Employees work through the content,
answer a short quiz after each module, then take a final multiple-choice test. Reaching the
pass mark marks them **Competent** for that course, for a set period. Admins decide per course
whether a test is needed at all, build the questions and set the pass marks.

Why: competence must be robust and evidenced for every course that needs it, so managers and
compliance can rely on it, and it must stay current where re-qualification is required.

## Goals

- When an admin creates a course, they answer whether it needs a competence test.
- Module quizzes are learning checkpoints: there is a pass mark, retries are unlimited, and
  passing unlocks the next module.
- The final test unlocks only when every module is done. It has a pass mark, limited attempts,
  and alone decides competence.
- Competence lasts for a validity period set per course (6, 12, 24 or 36 months, or never), then
  expires. On expiry only the final test is retaken.
- Each person keeps a competence history (awarded, expired, extra attempts granted) for audit.
- Managers and Learning admins can see status per person and grant extra attempts with a reason.
- Questions are simple multiple choice: one correct answer, 2 to 5 options, optional explanation.

## Non-goals

- Other question types (multi-select, free text, matching), question banks or random draws.
- Timed tests or proctoring.
- A combined score across module quizzes and the final test (option 3 was rejected).
- Real email or Teams reminders (in-app notifications only, until the backend phase).

## Anti-goals (a failure even if it "works")

- Employees can reach the final test before finishing the content.
- An admin reordering lessons breaks the rules (for example the final test becoming a normal lesson).
- Competence silently stays valid past its expiry, or the history needed for audits is lost.
- A published course that needs a test has an empty final test.
- The final test reveals its correct answers, so a retake tests nothing.

## Decisions made together

| Topic | Decision |
|---|---|
| Structure | A short quiz after each module plus a final test |
| Module quizzes | Checkpoints: pass mark, unlimited retries, passing unlocks the next module; they don't count to competence |
| Final test | Decides competence; pass mark and limited attempts |
| Courses without a test | End as **Completed**, not Competent |
| Validity | Per-course setting; on expiry the person retakes the final test |
| Build approach | Option 1 (below) |

## Approaches considered

1. **Quizzes owned by modules, the final test by the course, plus competence records (chosen).**
   Module quiz and final test are first-class parts of the course rather than lessons. A
   separate competence record per person and course stores status, dates and history.
   It means more change to Learning's data model, but unlocking is easy to get right, the final
   test can't be misplaced, and expiry, reminders and audits have a proper home.
2. **Tests as special lessons inside modules** (extending today's "assessment" lesson). The least
   change, but "final" would just mean "last lesson", which reordering can break, and expiry and
   history would be bolted on.
3. **Competence worked out on the fly from attempts.** Nothing extra stored, but no lasting
   history (extra attempts granted, lapses), which is what audits need.

Option 1 was chosen because it stays robust as more courses are loaded.

## Design

### Course settings (admin)

`Course` gains a competence block:

- `competence.required: boolean`. This is asked when the course is created and editable later.
- `competence.passMark` (default 80), `competence.maxAttempts` (default 3),
  `competence.validityMonths: 6 | 12 | 24 | 36 | null` (null = never expires; default 12).
- `finalTestId`: the course's final test, present when `required` is true.

The Create course dialog adds the question "Does this course need a competence test?". If the
answer is Yes, the pass mark, attempts and validity fields appear. The course settings page can
change them later.

### Tests (one editor, two kinds)

`Assessment` gains `kind: "module" | "final"` and, for module quizzes, `moduleId`. Module
quizzes default to a pass mark of 70. The questions model is unchanged: one correct answer per
question, now validated to 2 to 5 options. A module has at most one quiz, and a course at most
one final test.

- An admin can add, edit or remove a module quiz from the module's menu ("Add quiz"), and the
  final test from the course menu.
- A course that requires a test cannot be published until its final test has at least one
  question. Module quizzes are optional, but one that exists must have questions before the
  course can be published.

### Learner flow

- Modules unlock in order. Module 1 is open. Module *n+1* opens when module *n*'s lessons are
  complete and its quiz (if any) is passed.
- **Module quiz:** submit to see the score. Each try shows which answers were right or wrong,
  with the correct answer and explanation. Retries are unlimited.
- **Final test:** locked until every module is done, with a tooltip explaining why. Each
  attempt counts toward `maxAttempts`. After a failed attempt, the learner sees which
  questions were wrong but **not** the correct answers. After passing, explanations are shown.
- **Outcome:** reaching the pass mark makes the person **Competent (valid until …)**. Using up
  all attempts without passing makes them **Not yet competent**, and they're told that a manager
  can grant more attempts.
- Courses without a test complete when all lessons and any module quizzes are done, with
  status **Completed**.
- Lessons can be reopened at any time for a refresher.

### Competence records

A new `CompetenceRecord` per person and course holds:

- `status`: not-started · in-progress · competent · not-yet-competent · expired · completed
  (the last for courses without a test).
- `awardedAt`, `expiresAt`, `score` of the passing attempt, `attemptsAllowed` (base plus any
  extra granted).
- `history[]`, which is append-only: awarded, expired, extra attempts granted (who, how many,
  reason), course settings changed, reset for re-qualification.

Effects:

- Passing the final test creates or updates the record and issues or renews the course
  certificate (existing behaviour; its expiry now follows `validityMonths`).
- When expiry passes, the record becomes `expired`. The person gets a fresh set of final-test
  attempts and only needs to retake the final test.
- Reminders are in-app notifications 30 days before expiry and again on expiry. Linked
  compliance obligations (`linkedCourseId`) reopen as due on expiry.
- Editing a test's questions doesn't change existing competence; the changes apply to future
  attempts.

### Managers and admins

- **Status view:** a per-course status list (Not started, In progress, Competent until …,
  Expired, Not yet competent) on the course page for Learning admins, and on team views for
  managers.
- **Extra attempts:** "Grant extra attempts" (number plus a required reason) for anyone holding
  `learning.assign` (managers, HR) or `learning.author`. It's recorded in the competence history
  and the audit log.

### Migration of existing demo data

- Courses with an assessment become `competence.required = true` with validity 12 months. Their
  assessment becomes the final test (`kind: "final"`), and the old "Final Assessment" lesson is
  removed from the module.
- Existing passed attempts become competence records (`competent`, expiring 12 months after the
  attempt). The demo seed version is bumped.

### Rules the backend must enforce

These go in `docs/backend-integration.md`: unlock order, attempt limits, never returning the
final test's correct answers before a pass, append-only competence history, scheduled expiry and
reminders, and permissions for granting attempts.

## Calls made during design review (to confirm)

- Turning a course's test **off** after people are competent keeps their records; new learners
  end as Completed. Turning it **on** leaves past completers as Completed until they take the test.
- Changing a course's validity or pass mark applies to new awards only. Existing expiry dates
  stay as awarded.
- Courses without a test still issue a certificate of completion (today's behaviour), with no
  expiry.
- When extra attempts are granted, a Not yet competent person returns to In progress.
- Module quizzes and the final test use separate questions, so module answers don't give away
  the final test.
- On expiry, lessons and module quizzes stay complete. Only the final test is retaken.

## Left to the builder

- Exact screen layout of the course page (module progress, lock states), within the existing
  design system: no side panels, custom pickers, hard edges.
- How expiry runs in the demo. Suggested: evaluated whenever learning data loads.
- Copy wording, empty states and the order of fields in dialogs.
- Unit, integration and Playwright tests covering unlock order, attempts, expiry, granting
  attempts, publishing rules and migration.

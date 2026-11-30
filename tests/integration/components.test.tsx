import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { StatusBadge } from "@/components/common/section";
import { NoResults } from "@/components/common/states";
import { ProgressBar } from "@/components/ui/display";
import { CompetenceFields, type CompetenceDraft } from "@/features/learning/components/competence-settings";
import { AssessmentEditor, CourseDialog } from "@/features/learning/components/course-dialogs";
import { CompetenceBanner } from "@/features/learning/components/course-detail";
import { AssessmentRunner } from "@/features/learning/components/lesson-player";
import { repositories } from "@/lib/repositories";
import type { Assessment, CompetenceRecord, Course, LearningProgress } from "@/types/domain";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

function withClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("shared components", () => {
  it("maps statuses to readable labels", () => {
    render(<StatusBadge status="in-progress" />);
    expect(screen.getByText("In Progress")).toBeInTheDocument();
  });

  it("exposes progress to assistive technology", () => {
    render(<ProgressBar value={64.4} label="Course progress" />);
    expect(screen.getByRole("progressbar", { name: "Course progress" })).toHaveAttribute("aria-valuenow", "64");
  });

  it("offers a filter reset when nothing matches", async () => {
    const onReset = vi.fn();
    render(<NoResults onReset={onReset} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("requires a reason before confirming a withdrawal", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(
      <ConfirmationDialog open onOpenChange={onOpenChange} title="Withdraw?" description="Recorded in the audit log." confirmLabel="Withdraw" requireReason onConfirm={onConfirm} />,
    );
    const confirm = screen.getByRole("button", { name: "Withdraw" });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Reason"), "Assigned in error");
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith("Assigned in error");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("course competence admin", () => {
  it("CourseDialog requires the competence question on create", async () => {
    withClient(<CourseDialog open onOpenChange={() => {}} />);
    await userEvent.type(screen.getByLabelText("Title"), "Safety basics");
    await userEvent.type(screen.getByLabelText("Summary"), "How we keep each other safe at work.");
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));
    expect(await screen.findByText("Choose whether this course needs a competence test")).toBeInTheDocument();
    const group = screen.getByRole("group", { name: "Does this course need a competence test?" });
    expect(within(group).getByRole("radio", { name: "Yes" })).not.toBeChecked();
    expect(within(group).getByRole("radio", { name: "No" })).not.toBeChecked();
  });

  it("CourseDialog resets a hidden invalid pass mark when the answer changes to No", async () => {
    const created = { id: "c-new" } as Course;
    const createCourse = vi.spyOn(repositories.learning, "createCourse").mockResolvedValue(created);
    withClient(<CourseDialog open onOpenChange={() => {}} />);
    await userEvent.type(screen.getByLabelText("Title"), "Safety basics");
    await userEvent.type(screen.getByLabelText("Summary"), "How we keep each other safe at work.");
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    const passMark = screen.getByLabelText("Pass mark (%)");
    await userEvent.clear(passMark);
    await userEvent.type(passMark, "150");
    await userEvent.click(screen.getByRole("radio", { name: "No" }));
    await userEvent.click(screen.getByRole("button", { name: "Create draft" }));
    await vi.waitFor(() => expect(createCourse).toHaveBeenCalledOnce());
    const { competence } = createCourse.mock.calls[0]![0];
    expect(competence.required).toBe(false);
    expect(competence.passMark).toBeGreaterThanOrEqual(1);
    expect(competence.passMark).toBeLessThanOrEqual(100);
    expect(competence.maxAttempts).toBeGreaterThanOrEqual(1);
    expect(competence.maxAttempts).toBeLessThanOrEqual(10);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    createCourse.mockRestore();
  });

  it("CompetenceFields hides pass mark, attempts and validity when No is chosen", async () => {
    const onChange = vi.fn();
    const base: CompetenceDraft = { required: true, passMark: 80, maxAttempts: 3, validityMonths: 12 };
    const { rerender } = render(<CompetenceFields value={base} onChange={onChange} />);
    expect(screen.getByLabelText("Pass mark (%)")).toBeInTheDocument();
    expect(screen.getByLabelText("Maximum attempts")).toBeInTheDocument();
    expect(screen.getByLabelText("Competence valid for")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "No" }));
    expect(onChange).toHaveBeenCalledWith({ ...base, required: false });
    rerender(<CompetenceFields value={{ ...base, required: false }} onChange={onChange} />);
    expect(screen.queryByLabelText("Pass mark (%)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Maximum attempts")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Competence valid for")).not.toBeInTheDocument();
  });

  it("AssessmentEditor rejects a question with fewer than 2 or more than 5 options", async () => {
    const quiz: Assessment = {
      id: "a-test",
      createdAt: "2026-11-29T00:00:00.000Z",
      updatedAt: "2026-11-29T00:00:00.000Z",
      courseId: "c-test",
      kind: "module",
      moduleId: "mod-1",
      title: "Module 1 - Quiz",
      passMark: 70,
      maxAttempts: 0,
      status: "published",
      questions: [
        { id: "q-few", prompt: "Which one is right?", options: ["Only"], correctIndex: 0 },
        { id: "q-many", prompt: "Pick the right colour", options: ["A", "B", "C", "D", "E", "F"], correctIndex: 1 },
      ],
    };
    withClient(<AssessmentEditor kind="module" assessment={quiz} open onOpenChange={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Module quiz" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Maximum attempts")).not.toBeInTheDocument();

    const edits = screen.getAllByRole("button", { name: "Edit" });
    await userEvent.click(edits[0]!);
    await userEvent.click(screen.getByRole("button", { name: "Save question" }));
    expect(await screen.findByText("Add at least 2 options")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Edit" })[1]!);
    await userEvent.click(screen.getByRole("button", { name: "Save question" }));
    expect(await screen.findByText("Use no more than 5 options")).toBeInTheDocument();
  });
});

describe("course competence learner flow", () => {
  const quiz: Assessment = {
    id: "a-learner-flow",
    createdAt: "2026-11-29T00:00:00.000Z",
    updatedAt: "2026-11-29T00:00:00.000Z",
    courseId: "c-test",
    kind: "final",
    moduleId: null,
    title: "Final test",
    passMark: 80,
    maxAttempts: 3,
    status: "published",
    questions: [
      {
        id: "q-learner-flow",
        prompt: "Which option is correct?",
        options: ["Correct option", "Wrong option"],
        correctIndex: 0,
        explanation: "The first option follows the course guidance.",
      },
    ],
  };

  it("final-mode runner hides correct answers after a failed attempt", async () => {
    const submit = vi.spyOn(repositories.learning, "submitAssessment").mockResolvedValue({
      id: "attempt-final",
      assessmentId: quiz.id,
      submittedAt: "2026-11-29T12:00:00.000Z",
      score: 0,
      passed: false,
      answers: [1],
      revealAnswers: false,
    });
    withClient(<AssessmentRunner assessment={quiz} mode="final" attempts={[]} attemptsAllowed={3} />);
    await userEvent.click(screen.getByRole("radio", { name: "Wrong option" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit answers" }));
    expect(await screen.findByText("Not yet passed")).toBeInTheDocument();
    expect(screen.queryByText(/Correct answer:/)).not.toBeInTheDocument();
    expect(screen.queryByText(quiz.questions[0]!.explanation!)).not.toBeInTheDocument();
    submit.mockRestore();
  });

  it("module-mode runner shows explanations after a failed try", async () => {
    const moduleQuiz = { ...quiz, id: "mq-learner-flow", kind: "module" as const, moduleId: "m-1", maxAttempts: 0 };
    const submit = vi.spyOn(repositories.learning, "submitAssessment").mockResolvedValue({
      id: "attempt-module",
      assessmentId: moduleQuiz.id,
      submittedAt: "2026-11-29T12:00:00.000Z",
      score: 0,
      passed: false,
      answers: [1],
      revealAnswers: true,
    });
    withClient(<AssessmentRunner assessment={moduleQuiz} mode="module" attempts={[]} attemptsAllowed={0} />);
    await userEvent.click(screen.getByRole("radio", { name: "Wrong option" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit answers" }));
    expect(await screen.findByText("Not yet passed")).toBeInTheDocument();
    expect(screen.getByText("Correct answer: Correct option")).toBeInTheDocument();
    expect(screen.getByText(moduleQuiz.questions[0]!.explanation!)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    submit.mockRestore();
  });

  const passedAttempt = { id: "attempt-old-pass", assessmentId: quiz.id, submittedAt: "2025-10-01T12:00:00.000Z", score: 100, passed: true, answers: [0] };

  it("final-mode runner offers a retake and hides answers once competence has expired", () => {
    withClient(
      <AssessmentRunner
        assessment={quiz}
        mode="final"
        attempts={[passedAttempt]}
        attemptsAllowed={3}
        competence={{ status: "expired", attemptsUsed: 0, attemptsAllowed: 3 }}
      />,
    );
    expect(screen.queryByText("Assessment passed")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit answers" })).toBeInTheDocument();
    expect(screen.getByText(/Attempt 1 of 3/)).toBeInTheDocument();
    expect(screen.queryByText(/Correct answer:/)).not.toBeInTheDocument();
    expect(screen.queryByText(quiz.questions[0]!.explanation!)).not.toBeInTheDocument();
  });

  it("final-mode runner counts remaining attempts from the competence record", async () => {
    const failed = { id: "attempt-old-fail", assessmentId: quiz.id, submittedAt: "2026-11-01T12:00:00.000Z", score: 0, passed: false, answers: [1] };
    const submit = vi.spyOn(repositories.learning, "submitAssessment").mockResolvedValue({
      id: "attempt-new-fail",
      assessmentId: quiz.id,
      submittedAt: "2026-11-29T12:00:00.000Z",
      score: 0,
      passed: false,
      answers: [1],
      revealAnswers: false,
    });
    // Four attempts on file (two before an extra-attempts grant), but the record says 1 of 4 used.
    withClient(
      <AssessmentRunner
        assessment={quiz}
        mode="final"
        attempts={[failed, { ...failed, id: "f2" }, { ...failed, id: "f3" }, { ...failed, id: "f4" }]}
        attemptsAllowed={3}
        competence={{ status: "in-progress", attemptsUsed: 1, attemptsAllowed: 4 }}
      />,
    );
    expect(screen.getByText(/Attempt 2 of 4/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Wrong option" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit answers" }));
    expect(await screen.findByText(/2 attempts left/)).toBeInTheDocument();
    submit.mockRestore();
  });

  it("CompetenceBanner shows In progress from progress when there is no record yet", () => {
    const course = {
      id: "c-test",
      title: "Course",
      modules: [{ id: "m-1", title: "Module 1", lessons: [{ id: "l-1", title: "Lesson", type: "reading", durationMinutes: 5, content: "", status: "published" }, { id: "l-2", title: "Lesson 2", type: "reading", durationMinutes: 5, content: "", status: "published" }] }],
      competence: { required: true, passMark: 80, maxAttempts: 3, validityMonths: 12 },
      finalTestId: quiz.id,
    } as unknown as Course;
    const progress = { id: "p-1", courseId: "c-test", userId: "u-1", completedLessonIds: ["l-1"], attempts: [] } as unknown as LearningProgress;
    const { rerender } = render(<CompetenceBanner course={course} record={undefined} progress={undefined} assessments={[quiz]} />);
    expect(screen.getByText("Not started")).toBeInTheDocument();
    rerender(<CompetenceBanner course={course} record={undefined as CompetenceRecord | undefined} progress={progress} assessments={[quiz]} />);
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.queryByText("Not started")).not.toBeInTheDocument();
  });
});

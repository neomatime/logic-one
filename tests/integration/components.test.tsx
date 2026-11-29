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
import { repositories } from "@/lib/repositories";
import type { Assessment, Course } from "@/types/domain";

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

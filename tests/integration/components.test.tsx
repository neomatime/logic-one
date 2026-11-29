import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { StatusBadge } from "@/components/common/section";
import { NoResults } from "@/components/common/states";
import { ProgressBar } from "@/components/ui/display";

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

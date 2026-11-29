"use client";

import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { CompetenceValidity, Course, CourseCompetence } from "@/types/domain";

/** Competence settings while they are being edited. `required` is null until the admin answers. */
export type CompetenceDraft = Omit<CourseCompetence, "required"> & { required: boolean | null };
export type CompetenceErrors = Partial<Record<"required" | "passMark" | "maxAttempts", string>>;

/** Defaults for a new course: the admin still has to answer the Yes/No question. */
export const NEW_COMPETENCE: CompetenceDraft = { required: null, passMark: 80, maxAttempts: 3, validityMonths: 12 };

export const REQUIRED_MESSAGE = "Choose whether this course needs a competence test";

export const competenceSchema = z
  .object({
    required: z.boolean().nullable(),
    // NaN while a number box is empty; checked below only when a test is required.
    passMark: z.number().or(z.nan()),
    maxAttempts: z.number().or(z.nan()),
    validityMonths: z.union([z.literal(6), z.literal(12), z.literal(24), z.literal(36), z.null()]),
  })
  .superRefine((v, ctx) => {
    if (v.required === null) ctx.addIssue({ code: "custom", path: ["required"], message: REQUIRED_MESSAGE });
    if (v.required !== true) return;
    if (!Number.isInteger(v.passMark) || v.passMark < 1 || v.passMark > 100) ctx.addIssue({ code: "custom", path: ["passMark"], message: "Enter a pass mark from 1 to 100" });
    if (!Number.isInteger(v.maxAttempts) || v.maxAttempts < 1 || v.maxAttempts > 10) ctx.addIssue({ code: "custom", path: ["maxAttempts"], message: "Enter between 1 and 10 attempts" });
  });

/** Turns a validated draft into the settings the repository stores. */
export function toCompetence(draft: CompetenceDraft): CourseCompetence {
  const required = draft.required === true;
  if (required) return { ...draft, required };
  // With No, the number fields are hidden but the repository still checks them, so an invalid
  // leftover (for example 150 typed before switching to No) falls back to the default.
  const inRange = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;
  return {
    ...draft,
    required,
    passMark: inRange(draft.passMark, 100) ? draft.passMark : NEW_COMPETENCE.passMark,
    maxAttempts: inRange(draft.maxAttempts, 10) ? draft.maxAttempts : NEW_COMPETENCE.maxAttempts,
  };
}

const VALIDITY_OPTIONS: { value: string; label: string; months: CompetenceValidity }[] = [
  { value: "6", label: "6 months", months: 6 },
  { value: "12", label: "12 months", months: 12 },
  { value: "24", label: "24 months", months: 24 },
  { value: "36", label: "36 months", months: 36 },
  { value: "never", label: "Never expires", months: null },
];

/** The shared competence block used by the create course dialog and the competence settings dialog. */
export function CompetenceFields({ value, onChange, errors = {} }: { value: CompetenceDraft; onChange: (v: CompetenceDraft) => void; errors?: CompetenceErrors }) {
  const set = (patch: Partial<CompetenceDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      <fieldset aria-describedby={errors.required ? "competence-required-error" : undefined}>
        <legend className="mb-2 text-[13px] font-medium text-graphite">Does this course need a competence test?</legend>
        <div className="flex gap-3">
          {[
            { answer: true, label: "Yes" },
            { answer: false, label: "No" },
          ].map((o) => (
            <label
              key={o.label}
              className={cn(
                "flex h-10 flex-1 cursor-pointer items-center gap-2 border bg-white px-3 text-sm text-graphite transition-colors duration-150 hover:border-steel",
                value.required === o.answer ? "border-teal text-navy" : "border-line",
                errors.required && "border-danger-fg",
              )}
            >
              <input
                type="radio"
                name="competence-required"
                checked={value.required === o.answer}
                onChange={() => set({ required: o.answer })}
                className="size-4 accent-[var(--color-teal)]"
              />
              {o.label}
            </label>
          ))}
        </div>
        {errors.required ? (
          <p id="competence-required-error" role="alert" className="mt-1.5 text-xs text-danger-fg">
            {errors.required}
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-slate">With a test, passing the final test marks a learner Competent. Without one, finishing the course records completion.</p>
        )}
      </fieldset>

      {value.required ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Pass mark (%)" htmlFor="competence-pass-mark" error={errors.passMark}>
            <Input id="competence-pass-mark" type="number" min={1} max={100} value={Number.isNaN(value.passMark) ? "" : value.passMark} onChange={(e) => set({ passMark: e.target.value === "" ? Number.NaN : Number(e.target.value) })} />
          </FormField>
          <FormField label="Maximum attempts" htmlFor="competence-max-attempts" error={errors.maxAttempts}>
            <Input id="competence-max-attempts" type="number" min={1} max={10} value={Number.isNaN(value.maxAttempts) ? "" : value.maxAttempts} onChange={(e) => set({ maxAttempts: e.target.value === "" ? Number.NaN : Number(e.target.value) })} />
          </FormField>
          <FormField label="Competence valid for" htmlFor="competence-validity">
            <Select
              id="competence-validity"
              value={value.validityMonths === null ? "never" : String(value.validityMonths)}
              onChange={(e) => set({ validityMonths: VALIDITY_OPTIONS.find((o) => o.value === e.target.value)?.months ?? null })}
            >
              {VALIDITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      ) : null}
    </div>
  );
}

/** Validates a draft, returning field messages (empty when valid). */
export function validateCompetence(draft: CompetenceDraft): CompetenceErrors {
  const result = competenceSchema.safeParse(draft);
  if (result.success) return {};
  const errors: CompetenceErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof CompetenceErrors;
    errors[key] ??= issue.message;
  }
  return errors;
}

/** Edit an existing course's competence settings. Open it with a fresh `key` so the draft resets. */
export function CompetenceSettingsDialog({ course, open, onOpenChange }: { course: Course; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [draft, setDraft] = useState<CompetenceDraft>(() => ({ ...course.competence }));
  const [errors, setErrors] = useState<CompetenceErrors>({});
  const mutation = useAppMutation({
    mutationFn: (competence: CourseCompetence) => repositories.learning.updateCompetence(course.id, competence),
    invalidate: ["learning"],
    success: "Competence settings saved",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const found = validateCompetence(draft);
            setErrors(found);
            if (Object.keys(found).length === 0) mutation.mutate(toCompetence(draft));
          }}
          noValidate
        >
          <DialogHeader title="Competence settings" description={course.title} />
          <DialogBody className="space-y-4">
            <CompetenceFields value={draft} onChange={setDraft} errors={errors} />
            {course.competence.required && draft.required === false ? (
              <p className="border border-line bg-offwhite px-3 py-2 text-xs text-slate" role="status">
                Learners who finish this course will be recorded as completed rather than Competent.
              </p>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              Save settings
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

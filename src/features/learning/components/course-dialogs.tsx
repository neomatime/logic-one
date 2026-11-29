"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation, useAssignments, useUsers } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import type { Assessment, Course, Lesson } from "@/types/domain";

export const COLLECTION_LABELS: Record<Course["collection"], string> = {
  products: "Products",
  commercial: "Commercial Offerings",
  services: "Services",
  foundations: "Foundations",
};

/* Course ------------------------------------------------------------------ */

const courseSchema = z.object({
  title: z.string().trim().min(3, "Enter a course title").max(90),
  summary: z.string().trim().min(10, "Describe the course in at least 10 characters").max(240),
  collection: z.enum(["products", "commercial", "services", "foundations"]),
  level: z.enum(["Foundation", "Intermediate", "Advanced"]),
  tags: z.string().optional(),
});

export function CourseDialog({ open, onOpenChange, course }: { open: boolean; onOpenChange: (o: boolean) => void; course?: Course }) {
  const router = useRouter();
  const form = useForm<z.infer<typeof courseSchema>>({
    resolver: zodResolver(courseSchema),
    values: course
      ? { title: course.title, summary: course.summary, collection: course.collection, level: course.level, tags: course.tags.join(", ") }
      : { title: "", summary: "", collection: "foundations", level: "Foundation", tags: "" },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof courseSchema>) => {
      const input = { ...v, tags: (v.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean) };
      return course ? repositories.learning.updateCourse(course.id, input) : repositories.learning.createCourse(input);
    },
    invalidate: ["learning"],
    success: course ? "Course updated" : "Draft course created",
    onSuccess: (c) => {
      onOpenChange(false);
      if (!course) router.push(`/learning/library/${c.id}`);
    },
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={course ? "Edit course" : "New course"} description={course ? undefined : "New courses start as drafts. Add modules and lessons, then publish."} />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField className="sm:col-span-2" label="Title" htmlFor="course-title" error={e.title?.message}>
              <Input id="course-title" {...form.register("title")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Summary" htmlFor="course-summary" error={e.summary?.message}>
              <Textarea id="course-summary" rows={3} {...form.register("summary")} />
            </FormField>
            <FormField label="Collection" htmlFor="course-collection">
              <Select id="course-collection" {...form.register("collection")}>
                {Object.entries(COLLECTION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Level" htmlFor="course-level">
              <Select id="course-level" {...form.register("level")}>
                <option>Foundation</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </Select>
            </FormField>
            <FormField className="sm:col-span-2" label="Tags" htmlFor="course-tags" hint="Separate tags with commas">
              <Input id="course-tags" {...form.register("tags")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              {course ? "Save course" : "Create draft"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Lesson ------------------------------------------------------------------ */

const lessonSchema = z.object({
  title: z.string().trim().min(3, "Enter a lesson title").max(100),
  type: z.enum(["video", "reading"]),
  durationMinutes: z.coerce.number<string | number>().int().min(1, "At least 1 minute").max(240, "Keep lessons under 4 hours"),
  content: z.string().trim().min(10, "Add lesson content"),
  status: z.enum(["draft", "published"]),
});

export function LessonDialog({ target, onOpenChange }: { target: { courseId: string; moduleId: string; lesson?: Lesson } | null; onOpenChange: (o: boolean) => void }) {
  const lesson = target?.lesson;
  const form = useForm<z.input<typeof lessonSchema>, unknown, z.output<typeof lessonSchema>>({
    resolver: zodResolver(lessonSchema),
    values: lesson && lesson.type !== "assessment"
      ? { title: lesson.title, type: lesson.type, durationMinutes: lesson.durationMinutes, content: lesson.content, status: lesson.status }
      : { title: "", type: "reading", durationMinutes: 10, content: "", status: "draft" },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.output<typeof lessonSchema>) =>
      lesson ? repositories.learning.updateLesson(target!.courseId, lesson.id, v) : repositories.learning.addLesson(target!.courseId, target!.moduleId, v),
    invalidate: ["learning"],
    success: lesson ? "Lesson updated" : "Lesson added",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={lesson ? "Edit lesson" : "Add lesson"} />
          <DialogBody className="grid gap-4 sm:grid-cols-4">
            <FormField className="sm:col-span-4" label="Title" htmlFor="lesson-title" error={e.title?.message}>
              <Input id="lesson-title" {...form.register("title")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Type" htmlFor="lesson-type">
              <Select id="lesson-type" {...form.register("type")}>
                <option value="reading">Reading</option>
                <option value="video">Video</option>
              </Select>
            </FormField>
            <FormField label="Minutes" htmlFor="lesson-duration" error={e.durationMinutes?.message}>
              <Input id="lesson-duration" type="number" min={1} {...form.register("durationMinutes")} />
            </FormField>
            <FormField label="Status" htmlFor="lesson-status">
              <Select id="lesson-status" {...form.register("status")}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </Select>
            </FormField>
            <FormField className="sm:col-span-4" label="Content" htmlFor="lesson-content" error={e.content?.message} hint="Use ## for headings and - for bullet points. Video lessons show a demo player placeholder.">
              <Textarea id="lesson-content" rows={9} {...form.register("content")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              {lesson ? "Save lesson" : "Add lesson"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Module title ----------------------------------------------------------- */

export function ModuleDialog({ target, onOpenChange }: { target: { courseId: string; moduleId?: string; title?: string } | null; onOpenChange: (o: boolean) => void }) {
  const [title, setTitle] = useState(target?.title ?? "");
  const [error, setError] = useState<string>();
  const mutation = useAppMutation({
    mutationFn: () => (target?.moduleId ? repositories.learning.updateModule(target.courseId, target.moduleId, title.trim()) : repositories.learning.addModule(target!.courseId, title.trim())),
    invalidate: ["learning"],
    success: target?.moduleId ? "Module renamed" : "Module added",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open={!!target} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim().length < 3) return setError("Enter a module title");
            mutation.mutate(undefined);
          }}
          noValidate
        >
          <DialogHeader title={target?.moduleId ? "Rename module" : "Add module"} />
          <DialogBody>
            <FormField label="Module title" htmlFor="module-title" error={error}>
              <Input id="module-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Module 1: Introduction" />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Assessment editor -------------------------------------------------------- */

const questionSchema = z.object({
  prompt: z.string().trim().min(5, "Enter the question"),
  options: z.array(z.object({ text: z.string().trim().min(1, "Option text is required") })).min(2).max(6),
  correctIndex: z.coerce.number<string | number>().int().min(0),
  explanation: z.string().optional(),
});

export function AssessmentEditor({ assessment, open, onOpenChange }: { assessment: Assessment | undefined; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [settings, setSettings] = useState(() => ({ passMark: assessment?.passMark ?? 70, maxAttempts: assessment?.maxAttempts ?? 3 }));
  const current = assessment?.questions.find((q) => q.id === editing);
  const form = useForm<z.input<typeof questionSchema>, unknown, z.output<typeof questionSchema>>({
    resolver: zodResolver(questionSchema),
    values: current
      ? { prompt: current.prompt, options: current.options.map((text) => ({ text })), correctIndex: current.correctIndex, explanation: current.explanation ?? "" }
      : { prompt: "", options: [{ text: "" }, { text: "" }, { text: "" }], correctIndex: 0, explanation: "" },
  });
  const options = useFieldArray({ control: form.control, name: "options" });
  const save = useAppMutation({
    mutationFn: (v: z.output<typeof questionSchema>) =>
      repositories.learning.saveQuestion(assessment!.id, { id: current?.id, prompt: v.prompt, options: v.options.map((o) => o.text), correctIndex: Math.min(v.correctIndex, v.options.length - 1), explanation: v.explanation }),
    invalidate: ["learning"],
    success: "Question saved",
    onSuccess: () => setEditing(null),
  });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.learning.removeQuestion(assessment!.id, id), invalidate: ["learning"], success: "Question removed" });
  const update = useAppMutation({
    mutationFn: (patch: Partial<Pick<Assessment, "passMark" | "maxAttempts" | "status">>) => repositories.learning.updateAssessment(assessment!.id, patch),
    invalidate: ["learning"],
    success: "Assessment settings saved",
  });

  if (!assessment) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="Manage assessment" description={assessment.title} />
        <DialogBody className="space-y-5">
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
            <FormField label="Pass mark (%)" htmlFor="pass-mark">
              <Input id="pass-mark" type="number" min={1} max={100} value={settings.passMark} onChange={(e) => setSettings((s) => ({ ...s, passMark: Number(e.target.value) }))} />
            </FormField>
            <FormField label="Maximum attempts" htmlFor="max-attempts">
              <Input id="max-attempts" type="number" min={1} max={10} value={settings.maxAttempts} onChange={(e) => setSettings((s) => ({ ...s, maxAttempts: Number(e.target.value) }))} />
            </FormField>
            <Button variant="secondary" pending={update.isPending} disabled={settings.passMark < 1 || settings.passMark > 100 || settings.maxAttempts < 1} onClick={() => update.mutate(settings)}>
              Save settings
            </Button>
            <Button variant={assessment.status === "draft" ? "teal" : "secondary"} disabled={assessment.questions.length === 0} onClick={() => update.mutate({ status: assessment.status === "draft" ? "published" : "draft" })}>
              {assessment.status === "draft" ? "Publish" : "Unpublish"}
            </Button>
          </div>

          <ol className="divide-y divide-line border border-line">
            {assessment.questions.length === 0 ? <li className="px-4 py-6 text-center text-sm text-slate">No questions yet. Add the first question.</li> : null}
            {assessment.questions.map((q, i) => (
              <li key={q.id} className="flex items-start gap-3 px-4 py-3 text-sm">
                <span className="w-6 text-slate tabular">{i + 1}.</span>
                <span className="flex-1">
                  <span className="block text-navy">{q.prompt}</span>
                  <span className="block text-xs text-slate">Correct: {q.options[q.correctIndex]}</span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => setEditing(q.id)}>
                  Edit
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Remove question ${i + 1}`} onClick={() => remove.mutate(q.id)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ol>

          {editing ? (
            <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-4 border border-teal bg-mist-soft/50 p-4" noValidate>
              <FormField label="Question" htmlFor="q-prompt" error={form.formState.errors.prompt?.message}>
                <Textarea id="q-prompt" rows={2} {...form.register("prompt")} />
              </FormField>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-[13px] font-medium text-graphite">Options (select the correct answer)</legend>
                {options.fields.map((field, i) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <input type="radio" value={i} aria-label={`Option ${i + 1} is correct`} {...form.register("correctIndex")} className="size-4 accent-[var(--color-teal)]" />
                    <Input aria-label={`Option ${i + 1}`} {...form.register(`options.${i}.text` as const)} />
                    {options.fields.length > 2 ? (
                      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove option ${i + 1}`} onClick={() => options.remove(i)}>
                        <Trash2 />
                      </Button>
                    ) : null}
                  </div>
                ))}
                {form.formState.errors.options ? <p className="text-xs text-danger-fg">Every option needs text.</p> : null}
                {options.fields.length < 6 ? (
                  <Button type="button" size="sm" variant="link" onClick={() => options.append({ text: "" })}>
                    <Plus /> Add option
                  </Button>
                ) : null}
              </fieldset>
              <FormField label="Explanation shown after answering (optional)" htmlFor="q-explanation">
                <Input id="q-explanation" {...form.register("explanation")} />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" pending={save.isPending}>
                  Save question
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="secondary" onClick={() => setEditing("new")}>
              <Plus /> Add question
            </Button>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

/* Assign ------------------------------------------------------------------- */

export function AssignDialog({ course, open, onOpenChange }: { course: Course; open: boolean; onOpenChange: (o: boolean) => void }) {
  const users = useUsers();
  const assignments = useAssignments();
  const [selected, setSelected] = useState<string[]>([]);
  const [due, setDue] = useState("");
  const [required, setRequired] = useState(true);
  const assigned = new Set((assignments.data ?? []).filter((a) => a.courseId === course.id).map((a) => a.userId));
  const mutation = useAppMutation({
    mutationFn: () => repositories.learning.assignCourse(course.id, selected, due ? new Date(`${due}T17:00:00`).toISOString() : null, required),
    invalidate: ["learning"],
    success: (r) => `Assigned to ${r.length} employee${r.length === 1 ? "" : "s"}`,
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Assign course" description={course.title} />
        <DialogBody className="space-y-4">
          <ul className="max-h-64 divide-y divide-line overflow-y-auto border border-line">
            {(users.data ?? [])
              .filter((u) => u.status === "active")
              .map((u) => {
                const already = assigned.has(u.id);
                return (
                  <li key={u.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm">
                      <Checkbox
                        disabled={already}
                        checked={already || selected.includes(u.id)}
                        onCheckedChange={(v) => setSelected((s) => (v ? [...s, u.id] : s.filter((x) => x !== u.id)))}
                        aria-label={`${u.firstName} ${u.lastName}`}
                      />
                      <span className="flex-1 text-navy">
                        {u.firstName} {u.lastName}
                      </span>
                      <span className="text-xs text-slate">{already ? "Already assigned" : u.jobTitle}</span>
                    </label>
                  </li>
                );
              })}
          </ul>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Due date (optional)" htmlFor="assign-due">
              <Input id="assign-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </FormField>
            <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
              <Checkbox checked={required} onCheckedChange={(v) => setRequired(v === true)} /> Required learning
            </label>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={selected.length === 0} pending={mutation.isPending} onClick={() => mutation.mutate(undefined)}>
            Assign {selected.length || ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, MapPin, MoreHorizontal, Pencil, Plus, Trash2, User, Users } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { EmptyState, ListSkeleton, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useCourses, useCurrentUser, usePermissions, useTrainingSessions } from "@/hooks/use-data";
import { formatDate, formatTimeRange } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { TrainingSession } from "@/types/domain";
import { LearningShell } from "./learning-shell";

const schema = z
  .object({
    title: z.string().trim().min(3, "Enter a session title"),
    courseId: z.string().optional(),
    date: z.string().min(1, "Choose a date"),
    start: z.string().min(1, "Start time required"),
    end: z.string().min(1, "End time required"),
    location: z.string().trim().min(2, "Enter a location"),
    facilitator: z.string().trim().min(2, "Enter a facilitator"),
    capacity: z.coerce.number<string | number>().int().min(1, "At least 1 seat").max(500),
    category: z.enum(["Learning", "Compliance", "Performance"]),
  })
  .refine((v) => v.end > v.start, { message: "End time must be after the start time", path: ["end"] });

function SessionDialog({ open, onOpenChange, session }: { open: boolean; onOpenChange: (o: boolean) => void; session?: TrainingSession }) {
  const courses = useCourses();
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    values: session
      ? {
          title: session.title,
          courseId: session.courseId ?? "",
          date: formatDate(session.startsAt, "yyyy-MM-dd"),
          start: formatDate(session.startsAt, "HH:mm"),
          end: formatDate(session.endsAt, "HH:mm"),
          location: session.location,
          facilitator: session.facilitator,
          capacity: session.capacity,
          category: session.category,
        }
      : { title: "", courseId: "", date: "", start: "10:00", end: "11:00", location: "Microsoft Teams", facilitator: "", capacity: 20, category: "Learning" },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.output<typeof schema>) => {
      const input = {
        title: v.title,
        courseId: v.courseId || undefined,
        startsAt: new Date(`${v.date}T${v.start}`).toISOString(),
        endsAt: new Date(`${v.date}T${v.end}`).toISOString(),
        location: v.location,
        facilitator: v.facilitator,
        capacity: v.capacity,
        category: v.category,
      };
      return session ? repositories.learning.updateSession(session.id, input) : repositories.learning.createSession({ ...input, registeredUserIds: [] });
    },
    invalidate: ["learning"],
    success: session ? "Session updated" : "Session scheduled",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={session ? "Edit session" : "Schedule session"} />
          <DialogBody className="grid gap-4 sm:grid-cols-3">
            <FormField className="sm:col-span-3" label="Title" htmlFor="ts-title" error={e.title?.message}>
              <Input id="ts-title" {...form.register("title")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Related course (optional)" htmlFor="ts-course">
              <Select id="ts-course" {...form.register("courseId")}>
                <option value="">None</option>
                {(courses.data ?? []).filter((c) => c.status === "published").map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Category" htmlFor="ts-category">
              <Select id="ts-category" {...form.register("category")}>
                <option>Learning</option>
                <option>Compliance</option>
                <option>Performance</option>
              </Select>
            </FormField>
            <FormField label="Date" htmlFor="ts-date" error={e.date?.message}>
              <Input id="ts-date" type="date" {...form.register("date")} />
            </FormField>
            <FormField label="Start" htmlFor="ts-start" error={e.start?.message}>
              <Input id="ts-start" type="time" {...form.register("start")} />
            </FormField>
            <FormField label="End" htmlFor="ts-end" error={e.end?.message}>
              <Input id="ts-end" type="time" {...form.register("end")} />
            </FormField>
            <FormField label="Location" htmlFor="ts-location" error={e.location?.message}>
              <Input id="ts-location" {...form.register("location")} />
            </FormField>
            <FormField label="Facilitator" htmlFor="ts-facilitator" error={e.facilitator?.message}>
              <Input id="ts-facilitator" {...form.register("facilitator")} />
            </FormField>
            <FormField label="Capacity" htmlFor="ts-capacity" error={e.capacity?.message}>
              <Input id="ts-capacity" type="number" min={1} {...form.register("capacity")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              Save session
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TrainingCalendar() {
  const { data: user } = useCurrentUser();
  const sessions = useTrainingSessions();
  const { can } = usePermissions();
  const manage = can("learning.assign");
  const [dialog, setDialog] = useState<{ session?: TrainingSession } | null>(null);
  const [deleting, setDeleting] = useState<TrainingSession | null>(null);
  const [showPast, setShowPast] = useState(false);
  const register = useAppMutation({
    mutationFn: (v: { id: string; on: boolean }) => repositories.learning.setRegistration(v.id, v.on),
    invalidate: ["learning"],
    success: (_s, v) => (v.on ? "You are registered" : "Registration cancelled"),
  });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.learning.deleteSession(id), invalidate: ["learning"], success: "Session cancelled" });

  return (
    <LearningShell
      title="Training Calendar"
      description="View upcoming sessions and register."
      actions={
        <>
          <Button variant="secondary" onClick={() => setShowPast((p) => !p)} aria-pressed={showPast}>
            {showPast ? "Hide past sessions" : "Show past sessions"}
          </Button>
          {manage ? (
            <Button onClick={() => setDialog({})}>
              <Plus /> Schedule Session
            </Button>
          ) : null}
        </>
      }
    >
      <QueryBoundary queries={[sessions]} skeleton={<ListSkeleton rows={5} />}>
        {() => {
          const now = new Date();
          const list = sessions.data!.filter((s) => showPast || new Date(s.endsAt) >= now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
          if (list.length === 0) return <div className="border border-line bg-white"><EmptyState icon={CalendarDays} title="No upcoming sessions" description="New training sessions will appear here." /></div>;
          const months = Array.from(new Set(list.map((s) => formatDate(s.startsAt, "MMMM yyyy"))));
          return (
            <div className="space-y-6">
              {months.map((month) => (
                <section key={month} aria-label={month}>
                  <h2 className="mb-3 text-lg font-normal text-navy">{month}</h2>
                  <ul className="divide-y divide-line border border-line bg-white">
                    {list.filter((s) => formatDate(s.startsAt, "MMMM yyyy") === month).map((s) => {
                      const registered = !!user && s.registeredUserIds.includes(user.id);
                      const past = new Date(s.endsAt) < now;
                      const full = s.registeredUserIds.length >= s.capacity;
                      return (
                        <li key={s.id} className="flex flex-col gap-4 p-4 md:flex-row md:items-center">
                          <div className="flex size-16 shrink-0 flex-col items-center justify-center bg-mist text-navy">
                            <span className="text-xl leading-none tabular">{formatDate(s.startsAt, "dd")}</span>
                            <span className="text-xs">{formatDate(s.startsAt, "MMM")}</span>
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="flex flex-wrap items-center gap-2 text-[16px] text-navy">
                              {s.title} <Badge tone={s.category === "Compliance" ? "amber" : s.category === "Performance" ? "info" : "teal"}>{s.category}</Badge>
                              {registered ? <Badge tone="success">Registered</Badge> : null}
                            </p>
                            <p className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-slate">
                              <span>{formatDate(s.startsAt, "EEE")} · {formatTimeRange(s.startsAt, s.endsAt)}</span>
                              <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden /> {s.location}</span>
                              <span className="flex items-center gap-1"><User className="size-3.5" aria-hidden /> {s.facilitator}</span>
                              <span className="flex items-center gap-1"><Users className="size-3.5" aria-hidden /> {s.registeredUserIds.length}/{s.capacity} seats</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {past ? (
                              <Badge>Completed</Badge>
                            ) : (
                              <Button
                                variant={registered ? "secondary" : "primary"}
                                size="sm"
                                disabled={!registered && full}
                                pending={register.isPending && register.variables?.id === s.id}
                                onClick={() => register.mutate({ id: s.id, on: !registered })}
                              >
                                {registered ? "Cancel registration" : full ? "Full" : "Register"}
                              </Button>
                            )}
                            {manage ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Actions for ${s.title}`}>
                                  <MoreHorizontal className="size-5" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  <DropdownMenuItem onSelect={() => setDialog({ session: s })}><Pencil /> Edit session</DropdownMenuItem>
                                  <DropdownMenuItem destructive onSelect={() => setDeleting(s)}><Trash2 /> Cancel session</DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          );
        }}
      </QueryBoundary>
      <SessionDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} session={dialog?.session} />
      <ConfirmationDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title="Cancel this session?"
        description={`“${deleting?.title}” will be removed from the calendar. ${deleting?.registeredUserIds.length ?? 0} registered attendee(s) would be notified once notifications are connected.`}
        confirmLabel="Cancel session"
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </LearningShell>
  );
}

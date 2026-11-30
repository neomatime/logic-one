"use client";

import { CheckCircle2, Pause, Play, RotateCcw, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ExpandButton, useExpandable } from "@/components/common/expandable";
import { Button } from "@/components/ui/button";
import { Badge, ProgressBar } from "@/components/ui/display";
import { useAppMutation } from "@/hooks/use-data";
import { formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { Assessment, AssessmentAttempt, CompetenceStatus, Course, Lesson } from "@/types/domain";
import { CourseCover } from "./course-cover";
import { RichText } from "./learning-shell";

/**
 * No real video assets exist yet, so this is a clearly labelled demo player that
 * simulates playback (accelerated) and reports completion.
 */
export function DemoVideoPlayer({ lesson, course, onFinished }: { lesson: Lesson; course: Course; onFinished: () => void }) {
  const total = lesson.durationMinutes * 60;
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const finished = useRef(false);
  const { attach: attachView, expanded: viewExpanded, toggle: toggleView, expandedClassName: viewExpandedClass } = useExpandable();

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setElapsed((e) => Math.min(total, e + 20)), 250);
    return () => clearInterval(timer);
  }, [playing, total]);

  useEffect(() => {
    if (elapsed >= total && !finished.current) {
      finished.current = true;
      setPlaying(false);
      onFinished();
    }
  }, [elapsed, total, onFinished]);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  return (
    <div ref={attachView} className={cn("border border-line", viewExpanded && "flex flex-col border-0", viewExpandedClass)}>
      <div className={cn("relative overflow-hidden bg-navy", viewExpanded ? "min-h-0 flex-1" : "aspect-video")}>
        <CourseCover seed={course.coverSeed} className="absolute inset-0 size-full opacity-70" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause demo playback" : "Play demo playback"}
            className="flex size-16 items-center justify-center rounded-full border border-white/70 bg-navy/40 backdrop-blur transition-transform hover:scale-105"
          >
            {playing ? <Pause className="size-7" /> : <Play className="ml-1 size-7" />}
          </button>
          <Badge className="bg-white/90 text-navy">Demo video placeholder</Badge>
          <p className="max-w-sm px-4 text-xs text-white/80">Video assets will be supplied by the content team. Playback here is simulated at accelerated speed.</p>
        </div>
      </div>
      <div className="flex items-center gap-3 bg-white px-4 py-3">
        <span className="w-12 text-xs text-slate tabular">{fmt(elapsed)}</span>
        <ProgressBar value={(elapsed / total) * 100} label="Playback position" className="flex-1" />
        <span className="w-12 text-right text-xs text-slate tabular">{fmt(total)}</span>
        <ExpandButton expanded={viewExpanded} onToggle={toggleView} label="video" variant="ghost" iconOnly />
      </div>
    </div>
  );
}

/** The learner's competence record as the final test needs it: the effective status and the server's attempt count. */
export interface FinalTestCompetence {
  status: CompetenceStatus;
  attemptsUsed: number;
  attemptsAllowed: number;
}

/**
 * Runs a module quiz or the final test. In final mode the competence record is the source of
 * truth: a passed attempt only counts while the learner is Competent (after expiry they retake
 * the test), attempts left are attemptsAllowed minus attemptsUsed, and correct answers and
 * explanations are never shown unless the learner is (or has just become) Competent.
 */
export function AssessmentRunner({
  assessment,
  mode,
  attempts,
  attemptsAllowed,
  competence,
  onPassed,
}: {
  assessment: Assessment | undefined;
  mode: "module" | "final";
  attempts: AssessmentAttempt[];
  /** Final mode: attempts allowed when the learner has no competence record yet. */
  attemptsAllowed: number;
  /** Final mode: the learner's competence record, when there is one. */
  competence?: FinalTestCompetence;
  onPassed?: () => void;
}) {
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [result, setResult] = useState<(AssessmentAttempt & { revealAnswers: boolean }) | null>(null);
  /** The record's attempt count when the latest attempt was submitted, so the count is right before the record refreshes. */
  const [usedAtSubmit, setUsedAtSubmit] = useState<number | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const recordUsed = competence?.attemptsUsed ?? 0;
  const submit = useAppMutation({
    mutationFn: () => repositories.learning.submitAssessment(assessment!.id, answers.map((a) => a ?? -1)),
    // A final-test result can award or fail competence, which closes obligations and writes notifications ("system" is always refreshed).
    invalidate: ["learning", "compliance", "system"],
    success: (r) => (r.passed ? `Passed with ${r.score}%` : `Scored ${r.score}%. The pass mark is ${assessment!.passMark}%.`),
    onSuccess: (r) => {
      setResult(r);
      if (r.passed) onPassed?.();
    },
  });

  if (!assessment || assessment.status !== "published" || assessment.questions.length === 0) {
    return <p className="border border-line bg-offwhite p-5 text-sm text-slate">This assessment is being prepared and is not available yet.</p>;
  }

  const mine = attempts.filter((a) => a.assessmentId === assessment.id);
  const isFinal = mode === "final";
  const competent = competence?.status === "competent";
  // A final-test pass only stands while the learner is competent; after expiry it's history.
  const passed = isFinal && !competent ? undefined : mine.findLast((a) => a.passed);
  const allowed = competence?.attemptsAllowed ?? attemptsAllowed;
  const used = usedAtSubmit === null ? recordUsed : Math.max(recordUsed, usedAtSubmit + 1);
  const remaining = isFinal ? Math.max(0, allowed - used) : null;
  const shown = result ?? passed ?? null;
  const revealAnswers = !isFinal || (!!shown?.passed && (competent || !!result?.revealAnswers));

  if (isFinal && competent && !shown) {
    return <p className="border border-line bg-offwhite p-5 text-sm text-slate">You are competent for this course. There is nothing to retake.</p>;
  }

  if (shown) {
    return (
      <div className="space-y-5">
        <div className={cn("flex items-start gap-4 border p-5", shown.passed ? "border-teal bg-mist-soft" : "border-danger-fg/40 bg-danger-bg/50")} role="status">
          {shown.passed ? <CheckCircle2 className="size-7 shrink-0 text-teal" /> : <XCircle className="size-7 shrink-0 text-danger-fg" />}
          <div className="space-y-1">
            <p className="text-lg text-navy">{shown.passed ? "Assessment passed" : "Not yet passed"}</p>
            <p className="text-sm text-slate">
              You scored <strong className="font-medium text-navy">{shown.score}%</strong> (pass mark {assessment.passMark}%) on {formatDateTime(shown.submittedAt)}.
            </p>
            {!shown.passed ? (
              <p className="text-sm text-slate">
                {mode === "module"
                  ? "Review the feedback below and try again. Module quiz retries are unlimited."
                  : remaining! > 0
                    ? `${remaining} attempt${remaining === 1 ? "" : "s"} left. Review the questions below and try again.`
                    : "You have used all attempts. Your manager can grant more attempts."}
              </p>
            ) : null}
          </div>
        </div>
        {shown.answers.length ? (
          <ol className="space-y-3">
            {assessment.questions.map((q, i) => {
              const correct = shown.answers[i] === q.correctIndex;
              return (
                <li key={q.id} className="border border-line p-4 text-sm">
                  <p className="flex items-start gap-2 text-navy">
                    {correct ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal" aria-label="Correct" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger-fg" aria-label="Incorrect" />}
                    {q.prompt}
                  </p>
                  {revealAnswers ? <p className="mt-1.5 pl-6 text-slate">Correct answer: {q.options[q.correctIndex]}</p> : null}
                  {revealAnswers && q.explanation ? <p className="mt-1.5 pl-6 text-slate">{q.explanation}</p> : null}
                  {!revealAnswers && !correct ? <p className="mt-1.5 pl-6 text-slate">Review this topic before your next attempt.</p> : null}
                </li>
              );
            })}
          </ol>
        ) : null}
        {!shown.passed && (mode === "module" || remaining! > 0) ? (
          <Button
            variant="secondary"
            onClick={() => {
              setResult(null);
              setAnswers([]);
              setShowErrors(false);
            }}
          >
            <RotateCcw /> {mode === "module" ? "Try again" : "Retake assessment"}
          </Button>
        ) : null}
      </div>
    );
  }

  if (mode === "final" && remaining! <= 0) return <p className="border border-line bg-offwhite p-5 text-sm text-slate">You have used all {allowed} attempts. Your manager can grant more attempts.</p>;

  const unanswered = assessment.questions.some((_, i) => answers[i] === undefined);
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (unanswered) return setShowErrors(true);
        const previous = usedAtSubmit;
        setUsedAtSubmit(recordUsed);
        submit.mutate(undefined, { onError: () => setUsedAtSubmit(previous) });
      }}
      noValidate
    >
      <p className="text-sm text-slate">
        {assessment.questions.length} questions · Pass mark {assessment.passMark}% · {mode === "module" ? "Unlimited attempts" : `Attempt ${used + 1} of ${allowed}`}
      </p>
      {assessment.questions.map((q, i) => (
        <fieldset key={q.id} className={cn("border p-4", showErrors && answers[i] === undefined ? "border-danger-fg" : "border-line")}>
          <legend className="px-1 text-[15px] text-navy">
            {i + 1}. {q.prompt}
          </legend>
          <div className="mt-2 space-y-1">
            {q.options.map((opt, j) => (
              <label key={j} className={cn("flex cursor-pointer items-center gap-3 px-2 py-2 text-sm transition-colors hover:bg-offwhite", answers[i] === j && "bg-mist-soft")}>
                <input
                  type="radio"
                  name={q.id}
                  checked={answers[i] === j}
                  onChange={() => setAnswers((a) => { const n = [...a]; n[i] = j; return n; })}
                  className="size-4 accent-[var(--color-teal)]"
                />
                {opt}
              </label>
            ))}
          </div>
          {showErrors && answers[i] === undefined ? <p className="mt-1 text-xs text-danger-fg" role="alert">Choose an answer.</p> : null}
        </fieldset>
      ))}
      <Button type="submit" pending={submit.isPending} pendingLabel="Submitting">
        Submit answers
      </Button>
    </form>
  );
}

export function LessonContent({ lesson, course, completed, onComplete, pending }: { lesson: Lesson; course: Course; completed: boolean; onComplete: () => void; pending: boolean }) {
  return (
    <div className="space-y-5">
      {lesson.type === "video" ? <DemoVideoPlayer key={lesson.id} lesson={lesson} course={course} onFinished={() => !completed && onComplete()} /> : null}
      <RichText text={lesson.content} />
      <div className="flex items-center gap-3 border-t border-line pt-4">
        {completed ? (
          <span className="flex items-center gap-2 text-sm text-teal-strong">
            <CheckCircle2 className="size-5" /> Lesson completed
          </span>
        ) : (
          <Button onClick={onComplete} pending={pending}>
            Mark as complete
          </Button>
        )}
      </div>
    </div>
  );
}

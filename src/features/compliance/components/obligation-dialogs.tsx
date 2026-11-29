"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation, usePolicies, useUsers } from "@/hooks/use-data";
import { formatDate, nextAnniversary } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { ComplianceObligation, Declaration, DeclarationStatement } from "@/types/domain";
import { DOMAINS } from "../services/selectors";

export const KIND_LABEL: Record<ComplianceObligation["kind"], string> = {
  "policy-acknowledgement": "Acknowledgement",
  declaration: "Declaration",
  training: "Training",
  task: "Task",
};

const schema = z.object({
  title: z.string().trim().min(4, "Enter a title").max(120),
  description: z.string().trim().min(5, "Describe what needs to be done").max(500),
  kind: z.enum(["task", "policy-acknowledgement"]),
  domain: z.enum(["Regulatory", "Internal Governance", "Information Security", "Health, Safety & Environment", "Operational Controls"]),
  assigneeId: z.string().min(1, "Choose an assignee"),
  dueDate: z.string().min(1, "Choose a due date"),
  linkedPolicyId: z.string().optional(),
}).refine((v) => v.kind !== "policy-acknowledgement" || !!v.linkedPolicyId, { message: "Choose the policy to acknowledge", path: ["linkedPolicyId"] });

/** Create a compliance task / acknowledgement assignment, or edit an existing obligation. */
export function ObligationDialog({ open, onOpenChange, obligation }: { open: boolean; onOpenChange: (o: boolean) => void; obligation?: ComplianceObligation }) {
  const users = useUsers();
  const policies = usePolicies();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    values: obligation
      ? {
          title: obligation.title,
          description: obligation.description,
          kind: obligation.kind === "policy-acknowledgement" ? "policy-acknowledgement" : "task",
          domain: obligation.domain,
          assigneeId: obligation.assigneeId,
          dueDate: formatDate(obligation.dueDate, "yyyy-MM-dd"),
          linkedPolicyId: obligation.linkedPolicyId ?? "",
        }
      : { title: "", description: "", kind: "task", domain: "Regulatory", assigneeId: "", dueDate: "", linkedPolicyId: "" },
  });
  const kind = form.watch("kind");
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof schema>) => {
      const dueDate = new Date(`${v.dueDate}T17:00:00`).toISOString();
      if (obligation) return repositories.compliance.updateObligation(obligation.id, { title: v.title, description: v.description, domain: v.domain, assigneeId: v.assigneeId, dueDate });
      return repositories.compliance.createObligation({ title: v.title, description: v.description, kind: v.kind, domain: v.domain, assigneeId: v.assigneeId, dueDate, linkedPolicyId: v.kind === "policy-acknowledgement" ? v.linkedPolicyId : undefined });
    },
    invalidate: ["compliance"],
    success: obligation ? "Obligation updated" : "Compliance item assigned",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={obligation ? "Edit obligation" : "New compliance item"} description={obligation ? undefined : "Assign a compliance task or a policy acknowledgement to an employee."} />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            {!obligation ? (
              <FormField label="Type" htmlFor="ob-kind">
                <Select id="ob-kind" {...form.register("kind")}>
                  <option value="task">Compliance task</option>
                  <option value="policy-acknowledgement">Policy acknowledgement</option>
                </Select>
              </FormField>
            ) : null}
            <FormField label="Domain" htmlFor="ob-domain">
              <Select id="ob-domain" {...form.register("domain")}>
                {DOMAINS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </FormField>
            {kind === "policy-acknowledgement" && !obligation ? (
              <FormField className="sm:col-span-2" label="Policy" htmlFor="ob-policy" error={e.linkedPolicyId?.message}>
                <Select id="ob-policy" {...form.register("linkedPolicyId")}>
                  <option value="">Choose a policy</option>
                  {(policies.data ?? []).filter((p) => p.status === "active").map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.title}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : null}
            <FormField className="sm:col-span-2" label="Title" htmlFor="ob-title" error={e.title?.message}>
              <Input id="ob-title" {...form.register("title")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Description" htmlFor="ob-description" error={e.description?.message}>
              <Textarea id="ob-description" rows={3} {...form.register("description")} />
            </FormField>
            <FormField label="Assignee" htmlFor="ob-assignee" error={e.assigneeId?.message}>
              <Select id="ob-assignee" {...form.register("assigneeId")}>
                <option value="">Choose an employee</option>
                {(users.data ?? []).filter((u) => u.status === "active").map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Due date" htmlFor="ob-due" error={e.dueDate?.message}>
              <Input id="ob-due" type="date" {...form.register("dueDate")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              {obligation ? "Save changes" : "Assign"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Declarations ---------------------------------------------------------------- */

export const DECLARATION_TEXT = [
  "I have complied with the HIMARK Code of Conduct during the past year.",
  "I have no undisclosed conflicts of interest with clients, suppliers or competitors.",
  "I have disclosed all gifts and hospitality above R1,000 that I received or offered.",
  "I have not shared confidential company or client information without authorisation.",
];

/**
 * The annual declaration of compliance. Unlike a policy acknowledgement (I have
 * read this policy), a declaration confirms conduct and discloses exceptions.
 */
export function DeclarationDialog({ declaration, onOpenChange }: { declaration: Declaration | null; onOpenChange: (o: boolean) => void }) {
  // Remounted per declaration (keyed by the caller), so initial state is enough.
  const [answers, setAnswers] = useState<DeclarationStatement[]>(() => DECLARATION_TEXT.map((text, i) => ({ id: `s${i + 1}`, text, answer: "confirm" })));
  const [error, setError] = useState<string>();
  const submitted = !!declaration?.submittedAt;
  const shown = submitted ? declaration!.statements : answers;
  const mutation = useAppMutation({
    mutationFn: () => repositories.compliance.submitDeclaration(declaration!.id, answers),
    invalidate: ["compliance"],
    success: "Annual declaration submitted",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open={!!declaration} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader
          title={`Annual Compliance Declaration ${declaration?.cycleLabel ?? ""}`}
          description={submitted ? `Submitted ${formatDate(declaration?.submittedAt)}. Submitted declarations are retained as compliance evidence.` : `Due ${formatDate(declaration?.dueDate)} — your employment anniversary.`}
        />
        <DialogBody className="space-y-4">
          {!submitted ? (
            <p className="bg-offwhite p-3 text-sm text-slate">
              A declaration confirms your conduct over the past year. Answer honestly: disclosing an exception is not a breach, and lets the Compliance Office help you manage it.
            </p>
          ) : null}
          <ol className="space-y-3">
            {shown.map((s, i) => (
              <li key={s.id} className="border border-line p-4">
                <p className="text-sm text-navy">
                  {i + 1}. {s.text}
                </p>
                {submitted ? (
                  <p className="mt-2 text-sm text-slate">{s.answer === "confirm" ? "Confirmed" : `Disclosed: ${s.disclosure}`}</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    <div className="flex gap-2" role="radiogroup" aria-label={`Answer for statement ${i + 1}`}>
                      {(["confirm", "disclose"] as const).map((a) => (
                        <button
                          key={a}
                          type="button"
                          role="radio"
                          aria-checked={s.answer === a}
                          onClick={() => setAnswers((prev) => prev.map((x) => (x.id === s.id ? { ...x, answer: a } : x)))}
                          className={cn("border px-3 py-1.5 text-sm transition-colors", s.answer === a ? "border-teal bg-mist text-teal-strong" : "border-line text-slate hover:border-steel")}
                        >
                          {a === "confirm" ? "I confirm" : "I need to disclose"}
                        </button>
                      ))}
                    </div>
                    {s.answer === "disclose" ? (
                      <Textarea
                        aria-label={`Disclosure for statement ${i + 1}`}
                        rows={2}
                        placeholder="Describe the exception"
                        value={s.disclosure ?? ""}
                        onChange={(e) => setAnswers((prev) => prev.map((x) => (x.id === s.id ? { ...x, disclosure: e.target.value } : x)))}
                      />
                    ) : null}
                  </div>
                )}
              </li>
            ))}
          </ol>
          {error ? <p role="alert" className="text-sm text-danger-fg">{error}</p> : null}
        </DialogBody>
        {!submitted ? (
          <DialogFooter>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              pending={mutation.isPending}
              onClick={() => {
                if (answers.some((a) => a.answer === "disclose" && !a.disclosure?.trim())) return setError("Describe each disclosure before submitting.");
                mutation.mutate(undefined);
              }}
            >
              Submit declaration
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function RequestDeclarationDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const users = useUsers();
  const [userId, setUserId] = useState("");
  const [due, setDue] = useState("");
  const mutation = useAppMutation({
    mutationFn: () => repositories.compliance.createDeclarationRequirement({ userId, dueDate: new Date(`${due}T17:00:00`).toISOString() }),
    invalidate: ["compliance"],
    success: "Declaration requested",
    onSuccess: () => onOpenChange(false),
  });
  const choose = (id: string) => {
    setUserId(id);
    const u = users.data?.find((x) => x.id === id);
    if (u) setDue(formatDate(nextAnniversary(new Date(u.employmentStartDate)), "yyyy-MM-dd"));
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader title="Request annual declaration" description="The due date defaults to the employee's next employment anniversary." />
        <DialogBody className="space-y-4">
          <FormField label="Employee" htmlFor="rd-user">
            <Select id="rd-user" value={userId} onChange={(e) => choose(e.target.value)}>
              <option value="">Choose an employee</option>
              {(users.data ?? []).filter((u) => u.status === "active").map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName} · started {formatDate(u.employmentStartDate)}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Due date" htmlFor="rd-due">
            <Input id="rd-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!userId || !due} pending={mutation.isPending} onClick={() => mutation.mutate(undefined)}>
            Request declaration
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

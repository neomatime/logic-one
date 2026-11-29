"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { Award, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { MetricCard } from "@/components/charts/charts";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { DataTable } from "@/components/common/data-table";
import { EmptyState, QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { FormField, Input } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useCertifications, useCurrentUser } from "@/hooks/use-data";
import { daysUntil, formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { Certification } from "@/types/domain";
import { LearningShell } from "./learning-shell";

export function certificationState(c: Certification, today = new Date()): { label: string; tone: "success" | "amber" | "danger" | "neutral" } {
  if (!c.expiresAt) return { label: "No expiry", tone: "neutral" };
  const days = daysUntil(c.expiresAt, today);
  if (days < 0) return { label: "Expired", tone: "danger" };
  if (days <= 60) return { label: `Expires in ${days} days`, tone: "amber" };
  return { label: "Valid", tone: "success" };
}

const schema = z
  .object({
    name: z.string().trim().min(3, "Enter the certification name"),
    issuer: z.string().trim().min(2, "Enter the issuing body"),
    issuedAt: z.string().min(1, "Enter the issue date"),
    expiresAt: z.string().optional(),
    credentialId: z.string().optional(),
  })
  .refine((v) => !v.expiresAt || v.expiresAt > v.issuedAt, { message: "Expiry must be after the issue date", path: ["expiresAt"] });

function CertificationDialog({ open, onOpenChange, cert }: { open: boolean; onOpenChange: (o: boolean) => void; cert?: Certification }) {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    values: cert
      ? { name: cert.name, issuer: cert.issuer, issuedAt: cert.issuedAt.slice(0, 10), expiresAt: cert.expiresAt?.slice(0, 10) ?? "", credentialId: cert.credentialId ?? "" }
      : { name: "", issuer: "", issuedAt: "", expiresAt: "", credentialId: "" },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof schema>) => {
      const input = { name: v.name, issuer: v.issuer, issuedAt: new Date(v.issuedAt).toISOString(), expiresAt: v.expiresAt ? new Date(v.expiresAt).toISOString() : null, credentialId: v.credentialId };
      return cert ? repositories.learning.updateCertification(cert.id, input) : repositories.learning.createCertification({ ...input, source: "external" });
    },
    invalidate: ["learning", "performance"],
    success: cert ? "Certification updated" : "Certification added",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={cert ? "Edit certification" : "Add external certification"} description="Record certifications earned outside HIMARK Learning." />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField className="sm:col-span-2" label="Certification" htmlFor="cert-name" error={e.name?.message}>
              <Input id="cert-name" {...form.register("name")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Issuer" htmlFor="cert-issuer" error={e.issuer?.message}>
              <Input id="cert-issuer" {...form.register("issuer")} />
            </FormField>
            <FormField label="Issued" htmlFor="cert-issued" error={e.issuedAt?.message}>
              <Input id="cert-issued" type="date" {...form.register("issuedAt")} />
            </FormField>
            <FormField label="Expires (optional)" htmlFor="cert-expires" error={e.expiresAt?.message}>
              <Input id="cert-expires" type="date" {...form.register("expiresAt")} />
            </FormField>
            <FormField className="sm:col-span-2" label="Credential ID (optional)" htmlFor="cert-id">
              <Input id="cert-id" {...form.register("credentialId")} />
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

export function CertificationsPage() {
  const { data: user } = useCurrentUser();
  const certs = useCertifications();
  const [dialog, setDialog] = useState<{ cert?: Certification } | null>(null);
  const [deleting, setDeleting] = useState<Certification | null>(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.learning.deleteCertification(id), invalidate: ["learning"], success: "Certification removed" });

  const columns: ColumnDef<Certification, unknown>[] = [
    {
      id: "name",
      header: "Certification",
      accessorFn: (c) => c.name,
      cell: ({ row }) => (
        <span className="flex items-center gap-3">
          <Award className="size-5 shrink-0 text-teal" strokeWidth={1.5} aria-hidden />
          <span>
            <span className="block text-navy">{row.original.name}</span>
            {row.original.credentialId ? <span className="block text-xs text-slate">ID {row.original.credentialId}</span> : null}
          </span>
        </span>
      ),
    },
    { id: "issuer", header: "Issuer", accessorFn: (c) => c.issuer },
    { id: "source", header: "Source", accessorFn: (c) => c.source, cell: ({ row }) => <Badge tone={row.original.source === "internal" ? "teal" : "info"}>{row.original.source === "internal" ? "HIMARK Learning" : "External"}</Badge> },
    { id: "issued", header: "Issued", accessorFn: (c) => c.issuedAt, cell: ({ row }) => formatDate(row.original.issuedAt) },
    { id: "expires", header: "Expires", accessorFn: (c) => c.expiresAt ?? "9999", cell: ({ row }) => formatDate(row.original.expiresAt) },
    {
      id: "status",
      header: "Status",
      accessorFn: (c) => certificationState(c).label,
      cell: ({ row }) => {
        const s = certificationState(row.original);
        return <Badge tone={s.tone}>{s.label}</Badge>;
      },
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      size: 56,
      cell: ({ row }) =>
        row.original.source === "external" ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Actions for ${row.original.name}`}>
              <MoreHorizontal className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => setDialog({ cert: row.original })}><Pencil /> Edit</DropdownMenuItem>
              <DropdownMenuItem destructive onSelect={() => setDeleting(row.original)}><Trash2 /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null,
    },
  ];

  return (
    <LearningShell
      title="Certifications"
      description="Manage your achievements and keep track of expiry dates."
      actions={
        <Button onClick={() => setDialog({})}>
          <Plus /> Add Certification
        </Button>
      }
    >
      <QueryBoundary queries={[certs]} skeleton={<TableSkeleton />}>
        {() => {
          const mine = certs.data!.filter((c) => c.userId === user?.id);
          const states = mine.map((c) => certificationState(c));
          return (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <MetricCard icon={Award} value={String(mine.length)} label="Certifications held" />
                <MetricCard icon={Award} value={String(states.filter((s) => s.tone === "amber").length)} label="Expiring within 60 days" />
                <MetricCard icon={Award} value={String(states.filter((s) => s.tone === "danger").length)} label="Expired" />
              </div>
              <div className="border border-line bg-white">
                <DataTable
                  caption="My certifications"
                  data={mine}
                  columns={columns}
                  getRowId={(c) => c.id}
                  initialSorting={[{ id: "expires", desc: false }]}
                  empty={<EmptyState icon={Award} title="No certifications yet" description="Complete a course or add an external certification." />}
                />
              </div>
            </div>
          );
        }}
      </QueryBoundary>
      <CertificationDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} cert={dialog?.cert} />
      <ConfirmationDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title="Delete certification?"
        description={`“${deleting?.name}” will be removed from your record.`}
        confirmLabel="Delete"
        onConfirm={() => remove.mutateAsync(deleting!.id)}
      />
    </LearningShell>
  );
}

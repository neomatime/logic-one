"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/form-controls";

/**
 * Confirmation for destructive or sensitive actions. Waits for the repository
 * response before closing so failures stay visible.
 */
export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  destructive,
  onConfirm,
  requireReason,
  reasonLabel = "Reason",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: (reason: string) => Promise<unknown>;
  requireReason?: boolean;
  reasonLabel?: string;
}) {
  const [pending, setPending] = useState(false);
  const [reason, setReason] = useState("");

  const confirm = async () => {
    setPending(true);
    try {
      await onConfirm(reason.trim());
      onOpenChange(false);
      setReason("");
    } catch {
      /* the mutation reports the error; keep the dialog open */
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent size="sm" role="alertdialog">
        <DialogHeader title={title} />
        <DialogBody className="space-y-4">
          <div className="text-sm leading-relaxed text-slate">{description}</div>
          {requireReason ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirm-reason">{reasonLabel}</Label>
              <Textarea id="confirm-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Recorded in the audit log" />
            </div>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant={destructive ? "danger" : "primary"} pending={pending} onClick={confirm} disabled={requireReason && reason.trim().length < 5}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";

/** Edit / delete menu for an employee-owned record, with a confirmation before deleting. */
export function ItemActions({ label, onEdit, onDelete, deleteWhat }: { label: string; onEdit?: () => void; onDelete?: () => Promise<unknown>; deleteWhat?: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!onEdit && !onDelete) return null;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label={`Actions for ${label}`} className="size-8 shrink-0"><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onEdit ? <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit</DropdownMenuItem> : null}
          {onDelete ? <DropdownMenuItem destructive onSelect={() => setConfirming(true)}><Trash2 /> Delete</DropdownMenuItem> : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {confirming && onDelete ? (
        <ConfirmationDialog
          open
          onOpenChange={setConfirming}
          title={`Delete ${deleteWhat ?? "this record"}?`}
          description={`“${label}” will be removed from My Journey. This can't be undone.`}
          confirmLabel="Delete"
          destructive
          onConfirm={async () => {
            await onDelete();
            setConfirming(false);
          }}
        />
      ) : null}
    </>
  );
}

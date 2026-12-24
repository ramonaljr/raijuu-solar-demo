"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { ago, emptyTrash, removeTrashItem, restoreTrashItem } from "./store";
import { Card, PillButton } from "./ui";
import type { CrmState, TrashItem } from "./types";

const KIND_LABEL: Record<TrashItem["kind"], string> = {
  deal: "Lead",
  record: "Record",
  task: "Task",
};

/** Trash & Restore panel showing soft-deleted deals, records, and tasks. */
export function TrashView({
  state,
  change,
}: {
  state: CrmState;
  change: (fn: (s: CrmState) => CrmState, notice?: string) => void;
}) {
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const items = [...(state.trash ?? [])].sort(
    (a, b) => b.deletedAt - a.deletedAt,
  );

  return (
    <Card
      title="Trash & restore"
      note={items.length ? `${items.length} deleted` : "Empty"}
      action={
        items.length > 0 && (
          <div className="flex items-center gap-2">
            {confirmEmpty ? (
              <>
                <span className="text-[12px] text-[var(--c-muted)]">
                  Delete all permanently?
                </span>
                <PillButton
                  solid
                  onClick={() => {
                    change((s) => emptyTrash(s), "Trash emptied");
                    setConfirmEmpty(false);
                  }}
                >
                  Confirm
                </PillButton>
                <PillButton onClick={() => setConfirmEmpty(false)}>
                  Cancel
                </PillButton>
              </>
            ) : (
              <PillButton onClick={() => setConfirmEmpty(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Empty trash
              </PillButton>
            )}
          </div>
        )
      }
    >
      {!items.length ? (
        <p className="py-4 text-[14px] text-[var(--c-muted)]">
          Deleted leads, records, and tasks appear here so you can restore them
          any time.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--c-line)]">
          {items.map((item) => {
            const relTasks = item.related?.tasks?.length ?? 0;
            const relFiles = item.related?.files?.length ?? 0;
            const extra = [
              relTasks && `${relTasks} task${relTasks === 1 ? "" : "s"}`,
              relFiles && `${relFiles} file${relFiles === 1 ? "" : "s"}`,
            ]
              .filter(Boolean)
              .join(", ");

            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[var(--c-p)] bg-[var(--c-bg)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--c-muted)]">
                      {KIND_LABEL[item.kind]}
                    </span>
                    <span className="truncate text-[14px] font-medium">
                      {item.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--c-muted)]">
                    Deleted {ago(item.deletedAt).toLowerCase()}
                    {extra ? ` · includes ${extra}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <PillButton
                    aria-label={`Restore ${item.label}`}
                    onClick={() =>
                      change(
                        (s) => restoreTrashItem(s, item.id),
                        `Restored ${item.label}`,
                      )
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Restore
                  </PillButton>
                  <button
                    type="button"
                    aria-label={`Permanently delete ${item.label}`}
                    title="Delete permanently"
                    onClick={() =>
                      change(
                        (s) => removeTrashItem(s, item.id),
                        `Permanently deleted ${item.label}`,
                      )
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--c-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

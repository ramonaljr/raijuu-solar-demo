"use client";

import { useEffect, useRef, useState } from "react";
import { Check, GitMerge, X } from "lucide-react";
import { findDuplicates, mergeDeals, type DuplicateGroup } from "./store";
import { Avatar, PillButton } from "./ui";
import { formatMoney, type CrmState } from "./types";

const REASON_LABEL: Record<DuplicateGroup["reason"], string> = {
  email: "Same email",
  phone: "Same phone",
  name: "Same name",
};

/** Modal listing duplicate deal groups with side-by-side comparison and one-click merge. */
export function DuplicatesModal({
  open,
  close,
  state,
  change,
}: {
  open: boolean;
  close: () => void;
  state: CrmState;
  change: (fn: (s: CrmState) => CrmState, notice?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [pickedKeep, setPickedKeep] = useState<Record<string, string>>({});

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const groups = findDuplicates(state);
  const cur = state.settings?.currency ?? "USD";
  const stageLabel = (id: string) =>
    state.stages.find((s) => s.id === id)?.label ?? id;

  function mergeGroup(group: DuplicateGroup, keepId: string) {
    const others = group.deals.filter((d) => d.id !== keepId);
    if (!others.length) return;
    const keeper = group.deals.find((d) => d.id === keepId);
    change(
      (s) => others.reduce((acc, dup) => mergeDeals(acc, keepId, dup.id), s),
      `Merged ${others.length} duplicate${others.length === 1 ? "" : "s"} into ${keeper?.name ?? "record"}`,
    );
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="crm-duplicates-title"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-0 m-auto max-h-[88dvh] w-[min(780px,calc(100vw-2rem))] overflow-y-auto rounded-[var(--c-r)] bg-[var(--c-card)] p-0 text-[var(--c-ink)] backdrop:bg-black/45"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[var(--c-line)] bg-[var(--c-card)] px-5 py-4">
        <div>
          <h2
            id="crm-duplicates-title"
            className="flex items-center gap-2 font-[family-name:var(--c-head)] text-[1.35rem] leading-tight"
          >
            <GitMerge className="h-5 w-5" aria-hidden="true" />
            Duplicate detector
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--c-muted)]">
            Matches by normalized email, phone digits, or full name. Missing
            fields, messages, notes, tasks, and files are combined into the kept
            record.
          </p>
        </div>
        <PillButton onClick={close} aria-label="Close duplicates modal">
          <X className="h-4 w-4" aria-hidden="true" />
          Close
        </PillButton>
      </div>

      <div className="space-y-4 p-5">
        {!groups.length && (
          <div className="rounded-[calc(var(--c-r)*0.75)] bg-[var(--c-bg)] p-8 text-center">
            <Check
              className="mx-auto mb-2 h-6 w-6 text-[var(--c-ink)]"
              aria-hidden="true"
            />
            <p className="text-[15px] font-semibold">No duplicates found</p>
            <p className="mt-1 text-[13px] text-[var(--c-muted)]">
              Every record has a unique name, email, and phone number.
            </p>
          </div>
        )}

        {groups.map((group) => {
          const keepId =
            pickedKeep[group.key] &&
            group.deals.some((d) => d.id === pickedKeep[group.key])
              ? pickedKeep[group.key]
              : group.deals[0].id;
          const keeper = group.deals.find((d) => d.id === keepId)!;

          return (
            <section
              key={group.key}
              className="rounded-[calc(var(--c-r)*0.8)] border border-[var(--c-line)] bg-[var(--c-bg)] p-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-[var(--c-p)] bg-[var(--c-hi)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--c-hi-ink)]">
                    {REASON_LABEL[group.reason]}
                  </span>
                  <span className="text-[13px] text-[var(--c-muted)]">
                    {group.deals.length} matching records
                  </span>
                </div>
                <PillButton
                  solid
                  onClick={() => mergeGroup(group, keepId)}
                >
                  <GitMerge className="h-4 w-4" aria-hidden="true" />
                  Merge into {keeper.name}
                </PillButton>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {group.deals.map((d) => {
                  const isKeep = d.id === keepId;
                  const taskCount = state.tasks.filter(
                    (t) => t.dealId === d.id,
                  ).length;
                  const fileCount = state.files.filter(
                    (f) => f.owner === d.id,
                  ).length;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={isKeep}
                      onClick={() =>
                        setPickedKeep((prev) => ({
                          ...prev,
                          [group.key]: d.id,
                        }))
                      }
                      className={`flex flex-col rounded-[calc(var(--c-r)*0.65)] border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                        isKeep
                          ? "border-[var(--c-dark)] bg-[var(--c-card)] shadow-[0_6px_18px_-12px_rgba(0,0,0,0.4)]"
                          : "border-[var(--c-line)] bg-[var(--c-card)] opacity-80 hover:opacity-100"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar name={d.name} size={32} />
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-semibold">
                              {d.name}
                            </p>
                            <p className="truncate text-[12px] text-[var(--c-muted)]">
                              {d.title || "—"}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-[var(--c-p)] px-2.5 py-0.5 text-[11px] font-semibold ${
                            isKeep
                              ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                              : "bg-[var(--c-bg)] text-[var(--c-muted)]"
                          }`}
                        >
                          {isKeep ? "Keep" : "Merge"}
                        </span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
                        <div>
                          <dt className="text-[var(--c-muted)]">Stage</dt>
                          <dd className="truncate font-medium">
                            {stageLabel(d.stage)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--c-muted)]">Value</dt>
                          <dd className="font-medium tabular-nums">
                            {formatMoney(d.value, cur)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--c-muted)]">Email</dt>
                          <dd className="truncate font-medium">
                            {d.email || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--c-muted)]">Phone</dt>
                          <dd className="truncate font-medium">
                            {d.phone || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--c-muted)]">Company</dt>
                          <dd className="truncate font-medium">
                            {d.company || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--c-muted)]">Activity</dt>
                          <dd className="font-medium tabular-nums">
                            {d.messages.length} msg · {(d.notes ?? []).length}{" "}
                            notes · {taskCount} tasks · {fileCount} files
                          </dd>
                        </div>
                      </dl>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </dialog>
  );
}

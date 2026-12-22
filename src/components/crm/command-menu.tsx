"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

export interface Command {
  id: string;
  label: string;
  /** Shown on the right, e.g. "Patient" */
  kind: string;
  /** Extra text to search, such as an email */
  text?: string;
  run: () => void;
}

const MAX = 9;

/** Search everything and jump to it. Opens with Command K or Control K. */
export function CommandMenu({
  open,
  close,
  commands,
}: {
  open: boolean;
  close: () => void;
  commands: Command[];
}) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      setQuery("");
      setAt(0);
      el.showModal();
    }
    if (!open && el.open) el.close();
  }, [open]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = commands
    .filter((c) => {
      const text = `${c.label} ${c.kind} ${c.text ?? ""}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .slice(0, MAX);

  function run(command?: Command) {
    if (!command) return;
    close();
    command.run();
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Search the CRM"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="fixed inset-x-0 top-[12vh] m-0 mx-auto w-[min(560px,calc(100vw-2rem))] max-w-none overflow-hidden rounded-[min(var(--c-r),20px)] bg-[var(--c-card)] p-0 text-[var(--c-ink)] backdrop:bg-black/45"
    >
      <div className="flex items-center gap-3 border-b border-[var(--c-line)] px-4">
        <Search
          className="h-4 w-4 shrink-0 text-[var(--c-muted)]"
          aria-hidden="true"
        />
        <input
          role="combobox"
          aria-expanded="true"
          aria-controls="crm-commands"
          aria-activedescendant={found[at] ? `crm-command-${at}` : undefined}
          aria-label="Search the CRM"
          autoComplete="off"
          placeholder="Search people, records and screens"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const by = e.key === "ArrowDown" ? 1 : -1;
              setAt((n) => (n + by + found.length) % Math.max(1, found.length));
            } else if (e.key === "Enter") {
              e.preventDefault();
              run(found[at]);
            }
          }}
          className="min-h-14 w-full bg-transparent text-[16px] outline-none placeholder:text-[var(--c-muted)]"
        />
      </div>
      <ul id="crm-commands" role="listbox" aria-label="Results" className="p-2">
        {found.map((c, i) => (
          <li
            key={c.id}
            id={`crm-command-${i}`}
            role="option"
            aria-selected={i === at}
            onPointerMove={() => setAt(i)}
            onClick={() => run(c)}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[min(var(--c-r),12px)] px-3 text-[14px] ${i === at ? "bg-[var(--c-hi)] text-[var(--c-hi-ink)]" : ""}`}
          >
            <span className="min-w-0 truncate font-medium">{c.label}</span>
            <span className="shrink-0 text-[12px]">{c.kind}</span>
          </li>
        ))}
      </ul>
      {!found.length && (
        <p className="px-5 pb-5 pt-2 text-[14px] text-[var(--c-muted)]">
          Nothing found.
        </p>
      )}
    </dialog>
  );
}

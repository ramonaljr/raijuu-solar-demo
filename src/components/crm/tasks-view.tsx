"use client";

import { useRef } from "react";
import { Check, X } from "lucide-react";
import { FieldInput } from "./fields";
import { addTask, day, formatValue, removeTask, setTask } from "./store";
import { personField } from "./sources";
import { Card, PillButton, inputClass } from "./ui";
import type { Task } from "./types";
import type { ViewProps } from "./views";

const DUE = { id: "due", label: "Due", type: "date" } as const;
const TITLE = { id: "title", label: "Task", type: "text" } as const;

export function TaskCheck({
  task,
  change,
}: { task: Task } & Pick<ViewProps, "change">) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={task.done}
      aria-label={`Done: ${task.title}`}
      onClick={() => change((s) => setTask(s, task.id, { done: !task.done }))}
      className="flex h-10 w-8 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
    >
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${task.done ? "border-transparent bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : "border-[var(--c-muted)]"}`}
      >
        {task.done && <Check className="h-3 w-3" aria-hidden="true" />}
      </span>
    </button>
  );
}

export function TaskRow({
  task,
  state,
  change,
  openDeal,
  hidePerson,
}: Pick<ViewProps, "state" | "change" | "openDeal"> & {
  task: Task;
  hidePerson?: boolean;
}) {
  const person = state.deals.find((d) => d.id === task.dealId);
  const late = !task.done && task.due && task.due < day();
  return (
    <li className="flex flex-wrap items-center gap-x-2 py-1.5">
      <TaskCheck task={task} change={change} />
      <div
        className={`min-w-[180px] flex-1 ${task.done ? "line-through opacity-70" : "font-medium"}`}
      >
        <FieldInput
          plain
          required
          field={TITLE}
          value={task.title}
          onSave={(v) =>
            change((s) => setTask(s, task.id, { title: String(v) }))
          }
        />
      </div>
      <div className="flex min-w-0 items-center gap-2 max-sm:w-full max-sm:pl-10">
        {late && (
          <span className="rounded-[var(--c-p)] bg-[var(--c-b)] px-2 py-0.5 text-[12px] font-semibold text-[var(--c-b-ink)]">
            Late
          </span>
        )}
        <div className="w-[150px] shrink-0">
          <FieldInput
            plain
            field={DUE}
            label={`Due date for ${task.title}`}
            value={task.due}
            onSave={(v) =>
              change((s) =>
                setTask(s, task.id, { due: v ? String(v) : undefined }),
              )
            }
          />
        </div>
        {!hidePerson && person && (
          <button
            type="button"
            onClick={() => openDeal(person.id)}
            className="min-h-9 w-[130px] min-w-0 truncate px-1 text-left text-[13px] text-[var(--c-muted)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
          >
            {person.name}
          </button>
        )}
        <button
          type="button"
          aria-label={`Delete task: ${task.title}`}
          onClick={() =>
            change((s) => removeTask(s, task.id), `Deleted "${task.title}"`)
          }
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export function Tasks({ config, state, change, openDeal }: ViewProps) {
  const form = useRef<HTMLFormElement | null>(null);
  const today = day();
  const open = state.tasks.filter((t) => !t.done);
  const byDate = (list: Task[]) =>
    [...list].sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""));
  const groups = [
    { label: "Late", list: byDate(open.filter((t) => t.due && t.due < today)) },
    { label: "Today", list: open.filter((t) => t.due === today) },
    {
      label: "Coming up",
      list: byDate(open.filter((t) => t.due && t.due > today)),
    },
    { label: "No date", list: open.filter((t) => !t.due) },
    { label: "Done", list: state.tasks.filter((t) => t.done) },
  ].filter((g) => g.list.length);
  const people = personField(state, config.person);

  return (
    <div className="space-y-3">
      <Card title="Add a task">
        <form
          ref={form}
          className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const title = String(data.get("title") ?? "").trim();
            if (!title) return;
            const due = String(data.get("due") ?? "") || undefined;
            const dealId = String(data.get("person") ?? "") || undefined;
            change(
              (s) => addTask(s, { title, due, dealId }),
              due && due !== today
                ? `Task added for ${formatValue(DUE, due)}`
                : "Task added",
            );
            form.current?.reset();
          }}
        >
          <input
            name="title"
            required
            maxLength={200}
            autoComplete="off"
            placeholder="What needs doing?"
            aria-label="Task"
            className={`${inputClass} px-4`}
          />
          <input
            name="due"
            type="date"
            defaultValue={today}
            aria-label="Due date"
            className={`${inputClass} px-4`}
          />
          <select
            name="person"
            aria-label={people.label}
            className={`${inputClass} px-4 md:max-w-[200px]`}
          >
            <option value="">No {config.person}</option>
            {people.choices?.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <PillButton solid type="submit">
            Add task
          </PillButton>
        </form>
      </Card>
      {groups.map((g) => (
        <Card key={g.label} title={g.label} note={`${g.list.length}`}>
          <ul className="divide-y divide-[var(--c-line)]">
            {g.list.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                state={state}
                change={change}
                openDeal={openDeal}
              />
            ))}
          </ul>
        </Card>
      ))}
      {!groups.length && (
        <Card>
          <p className="py-6 text-center text-[14px] text-[var(--c-muted)]">
            Nothing to do. Add a task above.
          </p>
        </Card>
      )}
    </div>
  );
}

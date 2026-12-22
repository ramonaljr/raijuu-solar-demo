"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { opLabel } from "./list";
import { FilterRow, firstFilter } from "./record-list";
import { choicesOf, dealFields, formatValue, parseValue, uid } from "./store";
import { Card, PillButton, inputClass } from "./ui";
import type { CrmState, FieldDef, Rule, RuleAction } from "./types";
import type { ViewProps } from "./views";

const stageName = (state: CrmState, id: string) =>
  state.stages.find((s) => s.id === id)?.label ?? "a removed stage";

function describe(
  rule: Rule,
  state: CrmState,
  fields: FieldDef[],
  person: string,
) {
  const when =
    rule.when.type === "created"
      ? `When a new ${person} comes in`
      : `When a ${person} reaches ${stageName(state, rule.when.stage)}`;
  const field = fields.find((f) => f.id === rule.if?.field);
  const only =
    rule.if && field
      ? `Only if ${field.label} ${opLabel(rule.if.op, field.type)}${
          rule.if.op === "empty" || rule.if.op === "filled"
            ? ""
            : ` ${formatValue(field, parseValue(field, rule.if.value)) || rule.if.value}`
        }`
      : null;
  const { then } = rule;
  const action =
    then.type === "task"
      ? `Add the task "${then.title}", due ${then.days === 0 ? "the same day" : then.days === 1 ? "the next day" : `in ${then.days} days`}`
      : then.type === "message"
        ? `Send "${then.text}"`
        : then.type === "owner"
          ? `Assign ${then.owner}`
          : `Move to ${stageName(state, then.stage)}`;
  return { when, only, action };
}

/** Rules people can write themselves. They run in store.ts whenever a person is added or moved. */
export function Workflows({ config, state, change }: ViewProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const fields = dealFields(state, config);

  function save(rule: Rule) {
    const isNew = !state.rules.some((r) => r.id === rule.id);
    change(
      (s) => ({
        ...s,
        rules: isNew
          ? [...s.rules, rule]
          : s.rules.map((r) => (r.id === rule.id ? rule : r)),
      }),
      isNew ? "Automation added" : "Automation saved",
    );
    setEditing(null);
  }

  return (
    <Card
      title="Your automations"
      note={`${state.rules.filter((r) => r.on).length} on`}
      action={
        <PillButton onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add automation
        </PillButton>
      }
    >
      {editing === "new" && (
        <RuleForm
          state={state}
          fields={fields}
          person={config.person}
          onSave={save}
          cancel={() => setEditing(null)}
        />
      )}
      <ul className="divide-y divide-[var(--c-line)]">
        {state.rules.map((rule) => {
          const { when, only, action } = describe(
            rule,
            state,
            fields,
            config.person,
          );
          return (
            <li key={rule.id} className="py-4">
              {editing === rule.id ? (
                <RuleForm
                  rule={rule}
                  state={state}
                  fields={fields}
                  person={config.person}
                  onSave={save}
                  cancel={() => setEditing(null)}
                />
              ) : (
                <div className="flex flex-wrap items-start gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.on}
                    aria-label={`${when}: ${action}`}
                    onClick={() =>
                      change((s) => ({
                        ...s,
                        rules: s.rules.map((r) =>
                          r.id === rule.id ? { ...r, on: !r.on } : r,
                        ),
                      }))
                    }
                    className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full border border-[var(--c-ink)] p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)] ${rule.on ? "justify-end bg-[var(--c-a)]" : "justify-start bg-[var(--c-bg)]"}`}
                  >
                    <span className="h-4 w-4 rounded-full bg-[var(--c-ink)]" />
                  </button>
                  <div className="min-w-[200px] flex-1">
                    <h3 className="text-[15px] font-semibold">{when}</h3>
                    {only && <p className="text-[14px]">{only}</p>}
                    <p className="text-[14px] text-[var(--c-muted)]">
                      {action}
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--c-muted)]">
                      {rule.runs === 0
                        ? "Has not run yet"
                        : rule.runs === 1
                          ? "Ran once"
                          : `Ran ${rule.runs} times`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <PillButton
                      className="!px-3"
                      aria-label={`Edit: ${when}`}
                      onClick={() => setEditing(rule.id)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </PillButton>
                    <PillButton
                      className="!px-3"
                      aria-label={`Delete: ${when}`}
                      onClick={() =>
                        change(
                          (s) => ({
                            ...s,
                            rules: s.rules.filter((r) => r.id !== rule.id),
                          }),
                          "Automation deleted",
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </PillButton>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!state.rules.length && editing !== "new" && (
        <p className="py-4 text-[14px] text-[var(--c-muted)]">
          No automations yet.
        </p>
      )}
    </Card>
  );
}

function RuleForm({
  rule,
  state,
  fields,
  person,
  onSave,
  cancel,
}: {
  rule?: Rule;
  state: CrmState;
  fields: FieldDef[];
  person: string;
  onSave: (rule: Rule) => void;
  cancel: () => void;
}) {
  const [when, setWhen] = useState(
    rule?.when ?? ({ type: "created" } as const),
  );
  const [only, setOnly] = useState(rule?.if);
  const [then, setThen] = useState<RuleAction>(
    rule?.then ?? { type: "task", title: "Call {name}", days: 0 },
  );
  const input = `${inputClass} px-4`;
  const [first] = state.stages;
  const complete =
    then.type === "task"
      ? then.title.trim()
      : then.type === "message"
        ? then.text.trim()
        : then.type === "owner"
          ? then.owner.trim()
          : then.stage;

  function pick(type: RuleAction["type"]) {
    if (type === then.type) return;
    setThen(
      type === "task"
        ? { type, title: "Call {name}", days: 0 }
        : type === "message"
          ? {
              type,
              text: "Hi {name}, thanks for reaching out about {interest}.",
            }
          : type === "owner"
            ? { type, owner: "" }
            : { type, stage: first.id },
    );
  }

  return (
    <form
      className="mb-4 space-y-4 rounded-[calc(var(--c-r)*0.7)] bg-[var(--c-bg)] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!complete) return;
        onSave({
          id: rule?.id ?? uid("rule"),
          on: rule?.on ?? true,
          runs: rule?.runs ?? 0,
          when,
          if: only,
          then,
        });
      }}
    >
      <label className="block text-[13px] font-semibold">
        When
        <select
          value={when.type === "created" ? "" : when.stage}
          onChange={(e) =>
            setWhen(
              e.target.value
                ? { type: "stage", stage: e.target.value }
                : { type: "created" },
            )
          }
          className={`${input} mt-1.5 font-normal`}
        >
          <option value="">A new {person} comes in</option>
          {state.stages.map((s) => (
            <option key={s.id} value={s.id}>
              A {person} reaches {s.label}
            </option>
          ))}
        </select>
      </label>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Only if</p>
        {only ? (
          <FilterRow
            fields={fields}
            filter={only}
            onChange={setOnly}
            onRemove={() => setOnly(undefined)}
          />
        ) : (
          <PillButton
            onClick={() =>
              setOnly(
                firstFilter(fields.find((f) => f.id === "value") ?? fields[0]),
              )
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add a condition
          </PillButton>
        )}
      </div>

      <div className="space-y-2">
        <label className="block text-[13px] font-semibold">
          Then
          <select
            value={then.type}
            onChange={(e) => pick(e.target.value as RuleAction["type"])}
            className={`${input} mt-1.5 font-normal`}
          >
            <option value="task">Add a task</option>
            <option value="message">Send a message</option>
            <option value="owner">Assign an owner</option>
            <option value="stage">Move to a stage</option>
          </select>
        </label>
        {then.type === "task" && (
          <div className="grid gap-2 sm:grid-cols-[1fr_150px]">
            <input
              aria-label="Task"
              value={then.title}
              onChange={(e) => setThen({ ...then, title: e.target.value })}
              className={input}
            />
            <select
              aria-label="Due"
              value={then.days}
              onChange={(e) =>
                setThen({ ...then, days: Number(e.target.value) })
              }
              className={input}
            >
              {[...new Set([0, 1, 2, 3, 7, 14, 30, then.days])].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "Same day" : n === 1 ? "Next day" : `In ${n} days`}
                </option>
              ))}
            </select>
          </div>
        )}
        {then.type === "message" && (
          <textarea
            aria-label="Message"
            rows={3}
            value={then.text}
            onChange={(e) => setThen({ ...then, text: e.target.value })}
            className={`${input} !rounded-[min(var(--c-p),16px)] py-2.5`}
          />
        )}
        {(then.type === "task" || then.type === "message") && (
          <p className="text-[12px] text-[var(--c-muted)]">
            {
              "{name} becomes the first name. {interest} becomes what they asked about."
            }
          </p>
        )}
        {then.type === "owner" && (
          <>
            <input
              aria-label="Owner"
              list="crm-rule-owners"
              placeholder="Who takes it?"
              value={then.owner}
              onChange={(e) => setThen({ ...then, owner: e.target.value })}
              className={input}
            />
            <datalist id="crm-rule-owners">
              {fields
                .find((f) => f.id === "owner")
                ?.suggest?.map((o) => (
                  <option key={o} value={o} />
                ))}
            </datalist>
          </>
        )}
        {then.type === "stage" && (
          <select
            aria-label="Stage"
            value={then.stage}
            onChange={(e) => setThen({ type: "stage", stage: e.target.value })}
            className={input}
          >
            {choicesOf(fields.find((f) => f.id === "stage") ?? fields[0]).map(
              (c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ),
            )}
          </select>
        )}
      </div>

      <div className="flex gap-2">
        <PillButton solid type="submit" disabled={!complete}>
          {rule ? "Save" : "Add automation"}
        </PillButton>
        <PillButton onClick={cancel}>Cancel</PillButton>
      </div>
    </form>
  );
}

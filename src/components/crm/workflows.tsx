"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { opLabel } from "./list";
import { FilterRow, firstFilter } from "./record-list";
import {
  choicesOf,
  dealFields,
  formatValue,
  isAction,
  parseValue,
  removeRule,
  skipWait,
  switchRule,
  uid,
} from "./store";
import { Card, PillButton, inputClass } from "./ui";
import type {
  CrmState,
  FieldDef,
  Filter,
  Rule,
  RuleStep,
  WaitUnit,
} from "./types";
import type { ViewProps } from "./views";

const stageName = (state: CrmState, id: string) =>
  state.stages.find((s) => s.id === id)?.label ?? "a removed stage";

function condition(filter: Filter, fields: FieldDef[]) {
  const field = fields.find((f) => f.id === filter.field);
  if (!field) return "a removed field matches";
  const text = `${field.label} ${opLabel(filter.op, field.type)}`;
  return filter.op === "empty" || filter.op === "filled"
    ? text
    : `${text} ${formatValue(field, parseValue(field, filter.value)) || filter.value}`;
}

function stepText(step: RuleStep, state: CrmState, fields: FieldDef[]) {
  switch (step.type) {
    case "wait":
      return `Wait ${step.amount} ${step.amount === 1 ? step.unit.slice(0, -1) : step.unit}`;
    case "check":
      return `Continue only if ${condition(step.filter, fields)}`;
    case "task":
      return `Add the task "${step.title}", due ${step.days === 0 ? "the same day" : step.days === 1 ? "the next day" : `in ${step.days} days`}`;
    case "message":
      return `Send "${step.text}"`;
    case "owner":
      return `Assign ${step.owner}`;
    case "stage":
      return `Move to ${stageName(state, step.stage)}`;
  }
}

function describe(
  rule: Rule,
  state: CrmState,
  fields: FieldDef[],
  person: string,
) {
  return {
    when:
      rule.when.type === "created"
        ? `When a new ${person} comes in`
        : `When a ${person} reaches ${stageName(state, rule.when.stage)}`,
    only: rule.if ? `Only if ${condition(rule.if, fields)}` : null,
    steps: rule.steps.map((x) => stepText(x, state, fields)),
  };
}

const until = (at: number) =>
  new Date(at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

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
          const { when, only, steps } = describe(
            rule,
            state,
            fields,
            config.person,
          );
          const waits = state.waits.filter((w) => w.rule === rule.id);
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
                    aria-label={`${when}: ${steps.join(". ")}`}
                    onClick={() => change((s) => switchRule(s, rule.id))}
                    className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full border border-[var(--c-ink)] p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)] ${rule.on ? "justify-end bg-[var(--c-a)]" : "justify-start bg-[var(--c-bg)]"}`}
                  >
                    <span className="h-4 w-4 rounded-full bg-[var(--c-ink)]" />
                  </button>
                  <div className="min-w-[200px] flex-1">
                    <h3 className="text-[15px] font-semibold">{when}</h3>
                    {only && <p className="text-[14px]">{only}</p>}
                    {steps.length === 1 ? (
                      <p className="text-[14px] text-[var(--c-muted)]">
                        {steps[0]}
                      </p>
                    ) : (
                      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-[14px] text-[var(--c-muted)]">
                        {steps.map((text, i) => (
                          <li key={i}>{text}</li>
                        ))}
                      </ol>
                    )}
                    <p className="mt-1 text-[12px] text-[var(--c-muted)]">
                      {rule.runs === 0
                        ? "Has not run yet"
                        : rule.runs === 1
                          ? "Ran once"
                          : `Ran ${rule.runs} times`}
                    </p>
                    {waits.length > 0 && (
                      <ul
                        aria-label="Waiting"
                        className="mt-3 space-y-1 rounded-[calc(var(--c-r)*0.5)] bg-[var(--c-bg)] px-3 py-1.5"
                      >
                        {waits.map((w) => {
                          const name =
                            state.deals.find((d) => d.id === w.dealId)?.name ??
                            "Someone";
                          return (
                            <li
                              key={w.id}
                              className="flex flex-wrap items-center justify-between gap-x-3 text-[13px]"
                            >
                              <span>
                                <strong className="font-semibold">
                                  {name}
                                </strong>{" "}
                                waits until {until(w.until)}
                              </span>
                              <button
                                type="button"
                                aria-label={`Run the next step for ${name} now`}
                                onClick={() =>
                                  change(
                                    (s) => skipWait(s, w.id),
                                    `Ran the next step for ${name}`,
                                  )
                                }
                                className="min-h-9 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                              >
                                Run now
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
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
                          (s) => removeRule(s, rule.id),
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
      {state.rules.some((r) => r.steps.some((x) => x.type === "wait")) && (
        <p className="border-t border-[var(--c-line)] pt-4 text-[13px] text-[var(--c-muted)]">
          In this demo, waits run while the CRM is open. If it was closed, they
          catch up when you come back.
        </p>
      )}
    </Card>
  );
}

const STEPS: Record<RuleStep["type"], string> = {
  task: "Add a task",
  message: "Send a message",
  owner: "Assign an owner",
  stage: "Move to a stage",
  wait: "Wait",
  check: "Continue only if",
};

const MAX_WAIT = 365;

const isComplete = (step: RuleStep) =>
  step.type === "task"
    ? Boolean(step.title.trim())
    : step.type === "message"
      ? Boolean(step.text.trim())
      : step.type === "owner"
        ? Boolean(step.owner.trim())
        : step.type === "wait"
          ? step.amount >= 1 && step.amount <= MAX_WAIT
          : true;

function newStep(
  type: RuleStep["type"],
  state: CrmState,
  fields: FieldDef[],
): RuleStep {
  switch (type) {
    case "task":
      return { type, title: "Call {name}", days: 0 };
    case "message":
      return {
        type,
        text: "Hi {name}, thanks for reaching out about {interest}.",
      };
    case "owner":
      return { type, owner: "" };
    case "stage":
      return { type, stage: state.stages[0].id };
    case "wait":
      return { type, amount: 1, unit: "days" };
    case "check":
      return {
        type,
        filter: {
          ...firstFilter(fields.find((f) => f.id === "stage") ?? fields[0]),
          value: state.stages[0].id,
        },
      };
  }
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
  const [steps, setSteps] = useState<RuleStep[]>(
    rule?.steps ?? [newStep("task", state, fields)],
  );
  const input = `${inputClass} px-4`;
  const last = steps[steps.length - 1];
  // A wait or a check with nothing after it would do nothing
  const why = !steps.every(isComplete)
    ? "Fill in every step first."
    : !last || !isAction(last)
      ? "The last step has to do something, such as add a task."
      : null;

  const put = (i: number, step: RuleStep) =>
    setSteps(steps.map((x, n) => (n === i ? step : x)));
  function shift(i: number, by: number) {
    const next = [...steps];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setSteps(next);
  }

  return (
    <form
      className="mb-4 space-y-4 rounded-[calc(var(--c-r)*0.7)] bg-[var(--c-bg)] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (why) return;
        onSave({
          id: rule?.id ?? uid("rule"),
          on: rule?.on ?? true,
          runs: rule?.runs ?? 0,
          when,
          if: only,
          steps,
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

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Then</p>
        <ol className="space-y-2">
          {steps.map((step, i) => (
            <li
              key={i}
              className="space-y-2 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-card)] p-3"
            >
              {/* On a phone the name gets its own line, or it would be cut off */}
              <div className="flex flex-wrap items-center gap-1 sm:flex-nowrap">
                <span
                  aria-hidden="true"
                  className="w-6 shrink-0 text-center text-[13px] font-semibold max-sm:mr-auto"
                >
                  {i + 1}
                </span>
                <select
                  aria-label={`Step ${i + 1}`}
                  value={step.type}
                  onChange={(e) =>
                    put(
                      i,
                      newStep(
                        e.target.value as RuleStep["type"],
                        state,
                        fields,
                      ),
                    )
                  }
                  className={`${input} font-semibold max-sm:order-last`}
                >
                  {Object.entries(STEPS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
                <StepButton
                  label={`Move step ${i + 1} up`}
                  disabled={i === 0}
                  onClick={() => shift(i, -1)}
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </StepButton>
                <StepButton
                  label={`Move step ${i + 1} down`}
                  disabled={i === steps.length - 1}
                  onClick={() => shift(i, 1)}
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </StepButton>
                <StepButton
                  label={`Delete step ${i + 1}`}
                  disabled={steps.length === 1}
                  onClick={() => setSteps(steps.filter((_, n) => n !== i))}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </StepButton>
              </div>
              <StepFields
                step={step}
                at={i + 1}
                fields={fields}
                onChange={(next) => put(i, next)}
                onRemove={() => {
                  if (steps.length > 1)
                    setSteps(steps.filter((_, n) => n !== i));
                }}
              />
            </li>
          ))}
        </ol>
        <div className="mt-2 flex flex-wrap gap-2">
          <PillButton
            onClick={() => setSteps([...steps, newStep("task", state, fields)])}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add a step
          </PillButton>
          <PillButton
            onClick={() =>
              setSteps([
                ...steps,
                newStep("wait", state, fields),
                newStep("message", state, fields),
              ])
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Wait, then follow up
          </PillButton>
        </div>
        {steps.some((x) => x.type === "task" || x.type === "message") && (
          <p className="mt-2 text-[12px] text-[var(--c-muted)]">
            {
              "{name} becomes the first name. {interest} becomes what they asked about."
            }
          </p>
        )}
      </div>

      {why && <p className="text-[13px]">{why}</p>}
      <div className="flex gap-2">
        <PillButton solid type="submit" disabled={Boolean(why)}>
          {rule ? "Save" : "Add automation"}
        </PillButton>
        <PillButton onClick={cancel}>Cancel</PillButton>
      </div>
    </form>
  );
}

function StepButton({
  label,
  children,
  ...rest
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...rest}
      className="flex h-9 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/** The settings of one step */
function StepFields({
  step,
  at,
  fields,
  onChange,
  onRemove,
}: {
  step: RuleStep;
  at: number;
  fields: FieldDef[];
  onChange: (step: RuleStep) => void;
  onRemove: () => void;
}) {
  const input = `${inputClass} px-4`;
  switch (step.type) {
    case "task":
      return (
        <div className="grid gap-2 sm:grid-cols-[1fr_150px]">
          <input
            aria-label={`Task in step ${at}`}
            value={step.title}
            onChange={(e) => onChange({ ...step, title: e.target.value })}
            className={input}
          />
          <select
            aria-label={`Due in step ${at}`}
            value={step.days}
            onChange={(e) =>
              onChange({ ...step, days: Number(e.target.value) })
            }
            className={input}
          >
            {[...new Set([0, 1, 2, 3, 7, 14, 30, step.days])].map((n) => (
              <option key={n} value={n}>
                {n === 0 ? "Same day" : n === 1 ? "Next day" : `In ${n} days`}
              </option>
            ))}
          </select>
        </div>
      );
    case "message":
      return (
        <textarea
          aria-label={`Message in step ${at}`}
          rows={3}
          value={step.text}
          onChange={(e) => onChange({ ...step, text: e.target.value })}
          className={`${input} !rounded-[min(var(--c-p),16px)] py-2.5`}
        />
      );
    case "owner":
      return (
        <>
          <input
            aria-label={`Owner in step ${at}`}
            list={`crm-rule-owners-${at}`}
            placeholder="Who takes it?"
            value={step.owner}
            onChange={(e) => onChange({ ...step, owner: e.target.value })}
            className={input}
          />
          <datalist id={`crm-rule-owners-${at}`}>
            {fields
              .find((f) => f.id === "owner")
              ?.suggest?.map((o) => (
                <option key={o} value={o} />
              ))}
          </datalist>
        </>
      );
    case "stage":
      return (
        <select
          aria-label={`Stage in step ${at}`}
          value={step.stage}
          onChange={(e) => onChange({ ...step, stage: e.target.value })}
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
      );
    case "wait":
      return (
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={1}
            max={MAX_WAIT}
            step={1}
            aria-label={`How long to wait in step ${at}`}
            value={step.amount || ""}
            onChange={(e) =>
              onChange({ ...step, amount: Math.floor(Number(e.target.value)) })
            }
            className={input}
          />
          <select
            aria-label={`Unit of the wait in step ${at}`}
            value={step.unit}
            onChange={(e) =>
              onChange({ ...step, unit: e.target.value as WaitUnit })
            }
            className={input}
          >
            <option value="minutes">Minutes</option>
            <option value="hours">Hours</option>
            <option value="days">Days</option>
          </select>
        </div>
      );
    case "check":
      return (
        <FilterRow
          fields={fields}
          filter={step.filter}
          onChange={(filter) => onChange({ ...step, filter })}
          onRemove={onRemove}
        />
      );
  }
}

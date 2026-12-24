"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  History,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { opLabel } from "./list";
import { FilterRow, firstFilter } from "./record-list";
import {
  choicesOf,
  dealFields,
  formatValue,
  isAction,
  parseValue,
  removeRule,
  runDateRules,
  skipWait,
  switchRule,
  testRule,
  uid,
} from "./store";
import { Card, PillButton, inputClass } from "./ui";
import type {
  CrmState,
  FieldDef,
  FieldValues,
  Filter,
  MessageChannel,
  Rule,
  RuleRunLog,
  RuleStep,
  RuleTrigger,
  WaitUnit,
} from "./types";
import type { ViewProps } from "./views";

const stageName = (state: CrmState, id: string) =>
  state.stages.find((s) => s.id === id)?.label ?? "a removed stage";

const objectName = (state: CrmState, id: string) =>
  state.objects.find((o) => o.id === id)?.label ?? id;

function condition(filter: Filter, fields: FieldDef[], state?: CrmState) {
  const field = fields.find((f) => f.id === filter.field);
  if (!field) return "a removed field matches";
  const text = `${field.label} ${opLabel(filter.op, field.type)}`;
  return filter.op === "empty" || filter.op === "filled"
    ? text
    : `${text} ${formatValue(field, parseValue(field, filter.value), state) || filter.value}`;
}

function triggerText(
  when: RuleTrigger,
  state: CrmState,
  fields: FieldDef[],
  person: string,
): string {
  switch (when.type) {
    case "created":
      return `When a new ${person} comes in`;
    case "stage":
      return `When a ${person} reaches ${stageName(state, when.stage)}`;
    case "fieldChanged": {
      const f = fields.find((x) => x.id === when.field)?.label ?? when.field;
      return `When ${f} changes`;
    }
    case "objectCreated":
      return `When a ${objectName(state, when.object)} record is created`;
    case "objectUpdated": {
      const label = objectName(state, when.object);
      if (when.field && when.value) {
        return `When ${label}.${when.field} updates to "${when.value}"`;
      }
      if (when.field) {
        return `When ${label}.${when.field} is updated`;
      }
      return `When a ${label} record is updated`;
    }
    case "dateDue": {
      const offset =
        when.offsetDays === 0
          ? "on"
          : when.offsetDays > 0
            ? `${when.offsetDays}d after`
            : `${Math.abs(when.offsetDays)}d before`;
      const scopeLabel =
        when.scope === "deals" ? person : objectName(state, when.scope);
      return `When ${offset} ${scopeLabel}.${when.dateField}`;
    }
    case "webhook":
      return "When an inbound webhook fires";
  }
}

function stepText(step: RuleStep, state: CrmState, fields: FieldDef[]) {
  switch (step.type) {
    case "wait":
      return `Wait ${step.amount} ${step.amount === 1 ? step.unit.slice(0, -1) : step.unit}`;
    case "check":
      return `Continue only if ${condition(step.filter, fields, state)}`;
    case "task":
      return `Add the task "${step.title}", due ${step.days === 0 ? "the same day" : step.days === 1 ? "the next day" : `in ${step.days} days`}`;
    case "message":
      return `Send ${step.channel ? `${step.channel.toUpperCase()} ` : ""}"${step.text}"`;
    case "owner":
      return `Assign ${step.owner}`;
    case "stage":
      return `Move to ${stageName(state, step.stage)}`;
    case "setField": {
      const label = fields.find((f) => f.id === step.field)?.label ?? step.field;
      return `Set ${label} to "${step.value}"`;
    }
    case "createRecord": {
      const count = Object.keys(step.values).length;
      return `Create ${objectName(state, step.object)} record (${count} ${count === 1 ? "field" : "fields"})`;
    }
    case "updateRecord": {
      const count = Object.keys(step.values).length;
      return `Update ${objectName(state, step.object)} record${step.matchField ? ` matching ${step.matchField}` : ""} (${count} ${count === 1 ? "field" : "fields"})`;
    }
    case "webhook":
      return `Send webhook "${step.event}" to ${step.url}`;
  }
}

function describe(
  rule: Rule,
  state: CrmState,
  fields: FieldDef[],
  person: string,
) {
  return {
    when: triggerText(rule.when, state, fields, person),
    only: rule.if ? `Only if ${condition(rule.if, fields, state)}` : null,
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

const logTime = (at: number) =>
  new Date(at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });

function statusBadgeClass(status: RuleRunLog["status"]): string {
  switch (status) {
    case "ok":
      return "bg-[var(--c-a)] text-[var(--c-a-ink)]";
    case "queued":
      return "bg-[var(--c-b)] text-[var(--c-b-ink)]";
    case "error":
      return "bg-red-500/15 text-red-700";
    case "skipped":
    default:
      return "bg-[var(--c-hi)] text-[var(--c-hi-ink)]";
  }
}

function extractHttpStatus(log: RuleRunLog): number | null {
  const extra = (log as RuleRunLog & { httpStatus?: number; statusCode?: number });
  if (typeof extra.httpStatus === "number") return extra.httpStatus;
  if (typeof extra.statusCode === "number") return extra.statusCode;
  const match = log.summary.match(/\bHTTP\s+(\d{3})\b/i);
  return match ? Number(match[1]) : null;
}

function httpStatusBadgeClass(code: number): string {
  if (code >= 200 && code < 300) return "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200";
  if (code >= 400) return "bg-red-500/15 text-red-700 dark:text-red-300";
  return "bg-[var(--c-hi)] text-[var(--c-hi-ink)]";
}

/** Rules people can write themselves. They run in store.ts whenever a person or record changes. */
export function Workflows({ config, state, deals, change, notify }: ViewProps) {
  const [tab, setTab] = useState<"rules" | "history">("rules");
  const [editing, setEditing] = useState<string | null>(null);
  const [testingRuleId, setTestingRuleId] = useState<string | null>(null);
  const [testDealId, setTestDealId] = useState(deals[0]?.id ?? "");
  const [testTrace, setTestTrace] = useState<Record<string, RuleRunLog[]>>({});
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

  function runTest(ruleId: string) {
    const targetId = testDealId || deals[0]?.id;
    if (!targetId) return;
    let produced: RuleRunLog[] = [];
    change((s) => {
      const res = testRule(s, ruleId, targetId);
      produced = res.logs;
      return res.state;
    }, "Test run executed");
    setTestTrace((prev) => ({ ...prev, [ruleId]: produced }));
    notify(`Test run finished (${produced.length} log entries)`);
  }

  return (
    <Card
      title="Your automations"
      note={`${state.rules.filter((r) => r.on).length} on`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-[var(--c-p)] bg-[var(--c-bg)] p-1">
            <button
              type="button"
              aria-pressed={tab === "rules"}
              onClick={() => setTab("rules")}
              className={`min-h-8 rounded-[var(--c-p)] px-3 text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                tab === "rules"
                  ? "bg-[var(--c-card)] text-[var(--c-ink)] shadow-sm"
                  : "text-[var(--c-muted)]"
              }`}
            >
              Rules ({state.rules.length})
            </button>
            <button
              type="button"
              aria-pressed={tab === "history"}
              onClick={() => setTab("history")}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-[var(--c-p)] px-3 text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                tab === "history"
                  ? "bg-[var(--c-card)] text-[var(--c-ink)] shadow-sm"
                  : "text-[var(--c-muted)]"
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Run history ({state.ruleLogs.length})
            </button>
          </div>
          {tab === "rules" && (
            <>
              {state.rules.some((r) => r.when.type === "dateDue") && (
                <PillButton
                  className="!min-h-9 !px-3 text-[12px]"
                  onClick={() => {
                    change((s) => runDateRules(s), "Date rules checked");
                    notify("Evaluated date-based automations");
                  }}
                >
                  Check dates
                </PillButton>
              )}
              <PillButton onClick={() => setEditing("new")}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add automation
              </PillButton>
            </>
          )}
        </div>
      }
    >
      {tab === "history" ? (
        state.ruleLogs.length ? (
          <div className="max-h-[540px] overflow-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-[var(--c-line)] text-[11px] uppercase tracking-wide text-[var(--c-muted)]">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">Target</th>
                  <th className="py-2 pr-3 font-semibold">Summary</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-line)]">
                {state.ruleLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-[12px] tabular-nums text-[var(--c-muted)]">
                      {logTime(log.at)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">
                      {log.targetName}
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--c-muted)]">
                      {log.summary}
                    </td>
                    <td className="py-2.5">
                      {(() => {
                        const httpCode = extractHttpStatus(log);
                        return (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-[var(--c-p)] px-2 py-0.5 text-[11px] font-semibold uppercase ${statusBadgeClass(log.status)}`}
                            >
                              {log.status}
                            </span>
                            {httpCode !== null && (
                              <span
                                className={`inline-flex rounded-[var(--c-p)] px-2 py-0.5 font-[ui-monospace,Menlo,monospace] text-[10px] font-semibold tabular-nums ${httpStatusBadgeClass(httpCode)}`}
                              >
                                HTTP {httpCode}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-6 text-center text-[14px] text-[var(--c-muted)]">
            No automation runs recorded yet. Use Test Run on any rule or move a{" "}
            {config.person}.
          </p>
        )
      ) : (
        <>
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
              const isTesting = testingRuleId === rule.id;
              const trace = testTrace[rule.id];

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
                    <div className="space-y-2.5">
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
                                  state.deals.find((d) => d.id === w.dealId)
                                    ?.name ?? "Someone";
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
                        <div className="flex flex-wrap gap-1.5">
                          <PillButton
                            className="!min-h-9 !px-3 text-[12px]"
                            aria-expanded={isTesting}
                            onClick={() =>
                              setTestingRuleId(isTesting ? null : rule.id)
                            }
                          >
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            Test run
                          </PillButton>
                          <PillButton
                            className="!min-h-9 !px-3"
                            aria-label={`Edit: ${when}`}
                            onClick={() => setEditing(rule.id)}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </PillButton>
                          <PillButton
                            className="!min-h-9 !px-3"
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

                      {isTesting && (
                        <div className="rounded-[calc(var(--c-r)*0.55)] bg-[var(--c-bg)] p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Select ${config.person} to test rule`}
                              value={testDealId || deals[0]?.id || ""}
                              onChange={(e) => setTestDealId(e.target.value)}
                              className={`${inputClass} !min-h-9 !w-auto min-w-[180px] flex-1 px-3 text-[13px]`}
                            >
                              {deals.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name} — {d.title}
                                </option>
                              ))}
                            </select>
                            <PillButton
                              solid
                              className="!min-h-9 !px-3 text-[12px]"
                              disabled={!deals.length}
                              onClick={() => runTest(rule.id)}
                            >
                              Run test
                            </PillButton>
                          </div>
                          {trace && trace.length > 0 && (
                            <ul className="mt-2.5 space-y-1.5">
                              {trace.map((entry) => (
                                <li
                                  key={entry.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-[calc(var(--c-r)*0.4)] bg-[var(--c-card)] px-3 py-1.5 text-[12px]"
                                >
                                  <span>
                                    <strong className="font-semibold">
                                      {entry.targetName}:
                                    </strong>{" "}
                                    {entry.summary}
                                  </span>
                                  {(() => {
                                    const httpCode = extractHttpStatus(entry);
                                    return (
                                      <span className="flex shrink-0 items-center gap-1.5">
                                        <span
                                          className={`inline-flex rounded-[var(--c-p)] px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(entry.status)}`}
                                        >
                                          {entry.status}
                                        </span>
                                        {httpCode !== null && (
                                          <span
                                            className={`inline-flex rounded-[var(--c-p)] px-2 py-0.5 font-[ui-monospace,Menlo,monospace] text-[10px] font-semibold tabular-nums ${httpStatusBadgeClass(httpCode)}`}
                                          >
                                            HTTP {httpCode}
                                          </span>
                                        )}
                                      </span>
                                    );
                                  })()}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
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
              In this demo, waits run while the CRM is open. If it was closed,
              they catch up when you come back.
            </p>
          )}
        </>
      )}
    </Card>
  );
}

const TRIGGERS: Record<RuleTrigger["type"], string> = {
  created: "New lead created",
  stage: "Stage reached",
  fieldChanged: "Field changed",
  objectCreated: "Object record created",
  objectUpdated: "Object record updated",
  dateDue: "Date due",
  webhook: "Inbound webhook",
};

const STEPS: Record<RuleStep["type"], string> = {
  task: "Add a task",
  message: "Send a message",
  owner: "Assign an owner",
  stage: "Move to a stage",
  setField: "Set a field",
  createRecord: "Create a record",
  updateRecord: "Update a record",
  webhook: "Send a webhook",
  wait: "Wait",
  check: "Continue only if",
};

const MAX_WAIT = 365;

const isComplete = (step: RuleStep) => {
  switch (step.type) {
    case "task":
      return Boolean(step.title.trim());
    case "message":
      return Boolean(step.text.trim());
    case "owner":
      return Boolean(step.owner.trim());
    case "setField":
      return Boolean(step.field.trim());
    case "createRecord":
    case "updateRecord":
      return Boolean(step.object.trim());
    case "webhook":
      return Boolean(step.url.trim() && step.event.trim());
    case "wait":
      return step.amount >= 1 && step.amount <= MAX_WAIT;
    default:
      return true;
  }
};

function newTrigger(
  type: RuleTrigger["type"],
  state: CrmState,
  fields: FieldDef[],
): RuleTrigger {
  const firstObj = state.objects[0]?.id ?? "companies";
  switch (type) {
    case "created":
      return { type };
    case "stage":
      return { type, stage: state.stages[0].id };
    case "fieldChanged":
      return { type, field: fields[0]?.id ?? "stage" };
    case "objectCreated":
      return { type, object: firstObj };
    case "objectUpdated":
      return { type, object: firstObj };
    case "dateDue":
      return { type, scope: "deals", dateField: "slot", offsetDays: 0 };
    case "webhook":
      return { type };
  }
}

function newStep(
  type: RuleStep["type"],
  state: CrmState,
  fields: FieldDef[],
): RuleStep {
  const firstObj = state.objects[0]?.id ?? "companies";
  switch (type) {
    case "task":
      return { type, title: "Call {name}", days: 0 };
    case "message":
      return {
        type,
        channel: "sms",
        text: "Hi {name}, thanks for reaching out about {interest}.",
      };
    case "owner":
      return { type, owner: "" };
    case "stage":
      return { type, stage: state.stages[0].id };
    case "setField":
      return { type, field: fields[0]?.id ?? "source", value: "" };
    case "createRecord":
      return { type, object: firstObj, values: { name: "{name}" } };
    case "updateRecord":
      return { type, object: firstObj, values: {} };
    case "webhook":
      return { type, url: "https://", event: "deal.stage_changed" };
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
  const [when, setWhen] = useState<RuleTrigger>(
    rule?.when ?? ({ type: "created" } as const),
  );
  const [only, setOnly] = useState(rule?.if);
  const [steps, setSteps] = useState<RuleStep[]>(
    rule?.steps ?? [newStep("task", state, fields)],
  );
  const input = `${inputClass} px-4`;
  const last = steps[steps.length - 1];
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
      <div className="space-y-2">
        <label className="block text-[13px] font-semibold">
          When
          <select
            value={when.type}
            onChange={(e) =>
              setWhen(
                newTrigger(e.target.value as RuleTrigger["type"], state, fields),
              )
            }
            className={`${input} mt-1.5 font-normal`}
          >
            {Object.entries(TRIGGERS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>

        {when.type === "stage" && (
          <select
            aria-label="Trigger stage"
            value={when.stage}
            onChange={(e) => setWhen({ type: "stage", stage: e.target.value })}
            className={input}
          >
            {state.stages.map((s) => (
              <option key={s.id} value={s.id}>
                A {person} reaches {s.label}
              </option>
            ))}
          </select>
        )}

        {when.type === "fieldChanged" && (
          <select
            aria-label="Trigger field"
            value={when.field}
            onChange={(e) =>
              setWhen({ type: "fieldChanged", field: e.target.value })
            }
            className={input}
          >
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        )}

        {when.type === "objectCreated" && (
          <select
            aria-label="Trigger object"
            value={when.object}
            onChange={(e) =>
              setWhen({ type: "objectCreated", object: e.target.value })
            }
            className={input}
          >
            {state.objects.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        )}

        {when.type === "objectUpdated" && (
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              aria-label="Trigger object"
              value={when.object}
              onChange={(e) =>
                setWhen({ ...when, object: e.target.value, field: undefined })
              }
              className={input}
            >
              {state.objects.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Trigger object field"
              value={when.field ?? ""}
              onChange={(e) =>
                setWhen({
                  ...when,
                  field: e.target.value || undefined,
                })
              }
              className={input}
            >
              <option value="">Any field</option>
              {(
                state.objects.find((o) => o.id === when.object)?.fields ?? []
              ).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <input
              aria-label="Trigger target value"
              value={when.value ?? ""}
              onChange={(e) =>
                setWhen({ ...when, value: e.target.value || undefined })
              }
              placeholder="Optional value match"
              className={input}
            />
          </div>
        )}

        {when.type === "dateDue" && (
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              aria-label="Date due scope"
              value={when.scope}
              onChange={(e) => setWhen({ ...when, scope: e.target.value })}
              className={input}
            >
              <option value="deals">Deals ({person})</option>
              {state.objects.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              aria-label="Date field id"
              value={when.dateField}
              onChange={(e) => setWhen({ ...when, dateField: e.target.value })}
              placeholder="Date field id"
              className={input}
            />
            <input
              type="number"
              aria-label="Offset days"
              value={when.offsetDays}
              onChange={(e) =>
                setWhen({ ...when, offsetDays: Number(e.target.value) || 0 })
              }
              placeholder="Offset days (0 = same day)"
              className={input}
            />
          </div>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-[13px] font-semibold">Only if</p>
        {only ? (
          <FilterRow
            fields={fields}
            filter={only}
            onChange={setOnly}
            onRemove={() => setOnly(undefined)}
            state={state}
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
                state={state}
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
        <p className="mt-2 text-[12px] text-[var(--c-muted)]">
          {"{name} becomes the first name. {interest} becomes what they asked about."}
        </p>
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

function parseValuesText(text: string): FieldValues {
  const out: FieldValues = {};
  for (const line of text.split("\n")) {
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

function formatValuesText(values: FieldValues): string {
  return Object.entries(values)
    .map(([k, v]) => `${k}: ${String(v ?? "")}`)
    .join("\n");
}

/** The settings of one step */
function StepFields({
  step,
  at,
  state,
  fields,
  onChange,
  onRemove,
}: {
  step: RuleStep;
  at: number;
  state: CrmState;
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
        <div className="space-y-2">
          <select
            aria-label={`Channel in step ${at}`}
            value={step.channel ?? "sms"}
            onChange={(e) =>
              onChange({
                ...step,
                channel: e.target.value as MessageChannel,
              })
            }
            className={`${input} sm:max-w-[180px]`}
          >
            <option value="sms">SMS</option>
            <option value="email">Email</option>
            <option value="call">Call log</option>
            <option value="internal">Internal note</option>
          </select>
          <textarea
            aria-label={`Message in step ${at}`}
            rows={3}
            value={step.text}
            onChange={(e) => onChange({ ...step, text: e.target.value })}
            className={`${input} !rounded-[min(var(--c-p),16px)] py-2.5`}
          />
        </div>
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
    case "setField":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <select
            aria-label={`Field in step ${at}`}
            value={step.field}
            onChange={(e) => onChange({ ...step, field: e.target.value })}
            className={input}
          >
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <input
            aria-label={`Value in step ${at}`}
            value={step.value}
            onChange={(e) => onChange({ ...step, value: e.target.value })}
            placeholder="New value"
            className={input}
          />
        </div>
      );
    case "createRecord":
      return (
        <div className="space-y-2">
          <select
            aria-label={`Object to create in step ${at}`}
            value={step.object}
            onChange={(e) => onChange({ ...step, object: e.target.value })}
            className={input}
          >
            {state.objects.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <textarea
            aria-label={`Field values in step ${at}`}
            rows={2}
            defaultValue={formatValuesText(step.values)}
            onBlur={(e) =>
              onChange({ ...step, values: parseValuesText(e.target.value) })
            }
            placeholder={"name: {name}\nstatus: New"}
            className={`${input} !rounded-[min(var(--c-p),14px)] py-2 font-[ui-monospace,Menlo,monospace] text-[12px]`}
          />
        </div>
      );
    case "updateRecord":
      return (
        <div className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              aria-label={`Object to update in step ${at}`}
              value={step.object}
              onChange={(e) => onChange({ ...step, object: e.target.value })}
              className={input}
            >
              {state.objects.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              aria-label={`Match field in step ${at}`}
              value={step.matchField ?? ""}
              onChange={(e) =>
                onChange({
                  ...step,
                  matchField: e.target.value || undefined,
                })
              }
              placeholder="Optional match field (default: linked deal)"
              className={input}
            />
          </div>
          <textarea
            aria-label={`Fields to update in step ${at}`}
            rows={2}
            defaultValue={formatValuesText(step.values)}
            onBlur={(e) =>
              onChange({ ...step, values: parseValuesText(e.target.value) })
            }
            placeholder={"status: Done"}
            className={`${input} !rounded-[min(var(--c-p),14px)] py-2 font-[ui-monospace,Menlo,monospace] text-[12px]`}
          />
        </div>
      );
    case "webhook":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            aria-label={`Webhook URL in step ${at}`}
            type="url"
            value={step.url}
            onChange={(e) => onChange({ ...step, url: e.target.value })}
            placeholder="https://hooks.zapier.com/..."
            className={input}
          />
          <input
            aria-label={`Webhook event in step ${at}`}
            value={step.event}
            onChange={(e) => onChange({ ...step, event: e.target.value })}
            placeholder="deal.stage_changed"
            className={input}
          />
        </div>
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
          state={state}
        />
      );
  }
}

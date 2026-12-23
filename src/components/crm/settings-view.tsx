"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { RECORD_ID } from "./csv";
import { FieldInput } from "./fields";
import { companyTotals } from "./sources";
import {
  COMPANIES,
  addObject,
  removeField,
  removeObject,
  removeStage,
  setFields,
  shiftStage,
  uid,
} from "./store";
import { QuickAdd } from "./panels";
import { Card, PillButton, inputClass } from "./ui";
import { cap, type CrmState, type FieldDef, type FieldType } from "./types";
import type { ViewProps } from "./views";

const TYPES: Record<FieldType, string> = {
  text: "Text",
  number: "Number",
  money: "Money",
  date: "Date",
  choice: "Choice",
  yesno: "Yes or no",
};

const NAME = { id: "label", label: "Name", type: "text" } as const;
const ODDS = { id: "odds", label: "Chance", type: "number" } as const;

const splitOptions = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  ),
];

type EditProps = Pick<ViewProps, "state" | "change" | "notify">;

export function Settings({ config, state, change, notify, reset }: ViewProps) {
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Stages state={state} change={change} notify={notify} />
      <Card title={`${cap(config.person)} fields`}>
        <p className="mb-3 text-[13px] text-[var(--c-muted)]">
          Shown on every {config.person}, in tables, filters and automations.
        </p>
        <Fields
          scope="deals"
          fields={state.fields}
          taken={[...BUILT_IN, config.valueLabel]}
          change={change}
          notify={notify}
        />
      </Card>
      {state.objects.map((o) => (
        <Card
          key={o.id}
          title={o.label}
          note={`${state.records.filter((r) => r.object === o.id).length} saved`}
          action={
            // People link to companies, so that record type always stays
            o.id !== COMPANIES && (
              <PillButton
                aria-label={`Delete ${o.label}`}
                onClick={() =>
                  change((s) => removeObject(s, o.id), `Deleted ${o.label}`)
                }
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </PillButton>
            )
          }
        >
          <Fields
            scope={o.id}
            fields={o.fields}
            taken={
              o.id === COMPANIES
                ? companyTotals(config).map((f) => f.label)
                : [config.person]
            }
            keepFirst
            change={change}
            notify={notify}
          />
        </Card>
      ))}
      <Card title="Add a record type">
        <p className="mb-3 text-[13px] text-[var(--c-muted)]">
          Track anything else you need, such as suppliers, rooms or contracts.
          It gets its own board, table and fields.
        </p>
        <QuickAdd
          label="Name of the new record type"
          placeholder="Suppliers"
          onAdd={(text) => {
            const label = cap(text.slice(0, 24));
            if (
              state.objects.some(
                (o) => o.label.toLowerCase() === label.toLowerCase(),
              )
            )
              return notify(`You already have ${label}`);
            change(
              (s) => addObject(s, uid("obj"), label),
              `Added ${label} to the menu`,
            );
          }}
        />
      </Card>
      <Card title="Your data">
        <p className="text-[14px] leading-relaxed text-[var(--c-muted)]">
          This is a demo with sample {config.people}. Your changes and files are
          saved in this browser only and are not sent anywhere.
        </p>
        <PillButton className="mt-4" onClick={reset}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset sample data
        </PillButton>
      </Card>
    </div>
  );
}

function Stages({ state, change, notify }: EditProps) {
  const rename = (id: string, next: Partial<CrmState["stages"][number]>) =>
    change((s) => ({
      ...s,
      stages: s.stages.map((x) => (x.id === id ? { ...x, ...next } : x)),
    }));
  return (
    <Card title="Pipeline stages">
      <p className="mb-3 text-[13px] text-[var(--c-muted)]">
        The chance of closing sets the weighted pipeline on the overview.
      </p>
      <ul className="space-y-1">
        {state.stages.map((s, i) => (
          <li key={s.id} className="flex items-center gap-1">
            <div className="min-w-0 flex-1 font-medium">
              <FieldInput
                plain
                required
                field={NAME}
                label={`Name of stage ${i + 1}`}
                value={s.label}
                onSave={(v) => rename(s.id, { label: String(v) })}
              />
            </div>
            <div className="w-14">
              <FieldInput
                plain
                required
                field={ODDS}
                label={`Chance of closing at ${s.label}, in percent`}
                value={Math.round(s.odds * 100)}
                onSave={(v) =>
                  rename(s.id, {
                    odds: Math.min(100, Math.max(0, Number(v))) / 100,
                  })
                }
              />
            </div>
            <span aria-hidden="true" className="text-[13px]">
              %
            </span>
            <IconButton
              label={`Move ${s.label} up`}
              disabled={i === 0}
              onClick={() => change((now) => shiftStage(now, s.id, -1))}
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton
              label={`Move ${s.label} down`}
              disabled={i === state.stages.length - 1}
              onClick={() => change((now) => shiftStage(now, s.id, 1))}
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton
              label={`Delete ${s.label}`}
              disabled={state.stages.length === 1}
              onClick={() =>
                change((now) => removeStage(now, s.id), `Deleted ${s.label}`)
              }
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <QuickAdd
          label="Name of the new stage"
          placeholder="Add a stage"
          onAdd={(text) => {
            const label = text.slice(0, 30);
            if (
              state.stages.some(
                (s) => s.label.toLowerCase() === label.toLowerCase(),
              )
            )
              return notify(`You already have ${label}`);
            change((s) => ({
              ...s,
              stages: [...s.stages, { id: uid("stage"), label, odds: 0.5 }],
            }));
          }}
        />
      </div>
    </Card>
  );
}

// Two columns with one name would clash when a CSV file is read back in
const BUILT_IN = [
  "name",
  "interested in",
  "stage",
  "score",
  "owner",
  "time",
  "company",
  "email",
  "phone",
  "source",
  RECORD_ID.toLowerCase(),
];

function Fields({
  scope,
  fields,
  taken,
  keepFirst,
  change,
  notify,
}: Omit<EditProps, "state"> & {
  scope: string;
  fields: FieldDef[];
  taken: string[];
  /** The first field names the record, so it cannot be deleted */
  keepFirst?: boolean;
}) {
  const [type, setType] = useState<FieldType>("text");
  const isTaken = (label: string, except?: string) =>
    [
      ...taken,
      ...fields.filter((f) => f.id !== except).map((f) => f.label),
    ].some((t) => t.toLowerCase() === label.toLowerCase());
  const edit = (id: string, next: Partial<FieldDef>) =>
    change((s) =>
      setFields(s, scope, (all) =>
        all.map((f) => (f.id === id ? { ...f, ...next } : f)),
      ),
    );

  return (
    <>
      <ul className="space-y-1">
        {fields.map((f, i) => (
          <li key={f.id}>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1 font-medium">
                <FieldInput
                  plain
                  required
                  field={NAME}
                  label={`Name of the ${f.label} field`}
                  value={f.label}
                  onSave={(v) => {
                    const label = String(v).slice(0, 30);
                    if (isTaken(label, f.id)) {
                      notify(`There is already a field called ${label}`);
                      return false;
                    }
                    edit(f.id, { label });
                  }}
                />
              </div>
              <span className="shrink-0 text-[12px] text-[var(--c-muted)]">
                {TYPES[f.type]}
              </span>
              <IconButton
                label={`Delete the ${f.label} field`}
                disabled={keepFirst && i === 0}
                onClick={() =>
                  change(
                    (s) => removeField(s, scope, f.id),
                    `Deleted the ${f.label} field`,
                  )
                }
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
            {f.type === "choice" && (
              <div className="pb-1 pl-3 text-[13px] text-[var(--c-muted)]">
                <FieldInput
                  plain
                  required
                  field={{ id: "options", label: "Options", type: "text" }}
                  label={`Options for ${f.label}, separated by commas`}
                  value={(f.options ?? []).join(", ")}
                  onSave={(v) => {
                    const options = splitOptions(String(v));
                    if (options.length) edit(f.id, { options });
                  }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      <form
        className="mt-3 flex flex-wrap gap-2 border-t border-[var(--c-line)] pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const label = String(data.get("label") ?? "").trim();
          const options = splitOptions(String(data.get("options") ?? ""));
          if (!label) return;
          if (isTaken(label))
            return notify(`There is already a field called ${label}`);
          change(
            (s) =>
              setFields(s, scope, (all) => [
                ...all,
                {
                  id: uid("field"),
                  label,
                  type,
                  ...(type === "choice" ? { options } : {}),
                },
              ]),
            `Added the ${label} field`,
          );
          form.reset();
          setType("text");
        }}
      >
        <input
          name="label"
          required
          maxLength={30}
          autoComplete="off"
          placeholder="New field"
          aria-label="Name of the new field"
          className={`${inputClass} min-w-[140px] flex-1 px-4`}
        />
        <select
          aria-label="Type of the new field"
          value={type}
          onChange={(e) => setType(e.target.value as FieldType)}
          className={`${inputClass} !w-auto px-4`}
        >
          {Object.entries(TYPES).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        {type === "choice" && (
          <input
            name="options"
            required
            autoComplete="off"
            placeholder="Options, separated by commas"
            aria-label="Options, separated by commas"
            className={`${inputClass} order-last px-4`}
          />
        )}
        <PillButton solid type="submit">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add
        </PillButton>
      </form>
    </>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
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
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] disabled:opacity-30"
    >
      {children}
    </button>
  );
}

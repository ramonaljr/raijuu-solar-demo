"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eraser,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import type { CrmBackendMode } from "./adapters/types";
import { RECORD_ID } from "./csv";
import { FieldInput } from "./fields";
import { companyTotals } from "./sources";
import {
  COMPANIES,
  addObject,
  clearSampleData as clearSampleDataState,
  removeField,
  removeObject,
  removeStage,
  setFields,
  shiftStage,
  stageKind,
  uid,
  updateSettings,
} from "./store";
import { QuickAdd } from "./panels";
import { TrashView } from "./trash-view";
import { Card, PillButton, inputClass } from "./ui";
import {
  cap,
  type CrmState,
  type CurrencyCode,
  type FieldDef,
  type FieldType,
  type StageKind,
} from "./types";
import type { ViewProps } from "./views";

const TYPES: Record<FieldType, string> = {
  text: "Text",
  number: "Number",
  money: "Money",
  percent: "Percent",
  date: "Date",
  datetime: "Date & time",
  choice: "Choice",
  multiselect: "Multi-select",
  yesno: "Yes or no",
  email: "Email",
  phone: "Phone",
  url: "URL",
  relation: "Relation",
  formula: "Formula",
};

const CURRENCIES: { code: CurrencyCode; label: string }[] = [
  { code: "USD", label: "USD ($)" },
  { code: "PHP", label: "PHP (₱)" },
  { code: "EUR", label: "EUR (€)" },
  { code: "GBP", label: "GBP (£)" },
];

const MODE_LABEL: Record<CrmBackendMode, string> = {
  sandbox: "Sandbox · Sample data",
  supabase: "Supabase · Live",
  twenty: "Twenty · Live",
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

type EditProps = Pick<ViewProps, "state" | "change" | "notify"> & {
  isAdmin: boolean;
};

export function Settings({
  config,
  state,
  change,
  notify,
  reset,
  mode = "sandbox",
  userRole = "admin",
  clearSampleData,
  exportBackupJson,
  importBackupJson,
}: ViewProps) {
  const isAdmin = userRole !== "staff";
  const [confirmClear, setConfirmClear] = useState(false);
  const backupInput = useRef<HTMLInputElement | null>(null);
  const cur = state.settings?.currency ?? config.currency ?? "USD";
  const target = state.settings?.monthlyTarget ?? config.monthlyTarget ?? 0;

  function handleExport() {
    const json = exportBackupJson
      ? exportBackupJson()
      : JSON.stringify(state, null, 2);
    const url = URL.createObjectURL(
      new Blob([json], { type: "application/json;charset=utf-8" }),
    );
    const a = document.createElement("a");
    const slug = config.brand.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `${slug}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Exported JSON backup");
  }

  async function handleImport(file: File) {
    const text = await file.text();
    if (importBackupJson) {
      const res = importBackupJson(text);
      if (!res.ok) notify(res.error ?? "Could not import backup");
      else notify("Backup restored");
      return;
    }
    try {
      const parsed = JSON.parse(text) as CrmState;
      if (!parsed || !Array.isArray(parsed.deals)) {
        notify("Invalid backup JSON file");
        return;
      }
      change(() => parsed, "Backup restored");
    } catch {
      notify("Could not read JSON file");
    }
  }

  function handleClearSample() {
    if (clearSampleData) {
      clearSampleData();
      notify("Cleared sample data");
    } else {
      change((s) => clearSampleDataState(s), "Cleared sample data");
    }
    setConfirmClear(false);
  }

  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <Card title="Workspace" note={MODE_LABEL[mode]}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-[13px] font-semibold">
            Currency
            <select
              aria-label="Workspace currency"
              value={cur}
              onChange={(e) =>
                change(
                  (s) =>
                    updateSettings(s, {
                      currency: e.target.value as CurrencyCode,
                    }),
                  `Currency set to ${e.target.value}`,
                )
              }
              className={`${inputClass} mt-1.5 px-4 font-normal`}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[13px] font-semibold">
            Monthly revenue target
            <div className="mt-1.5">
              <FieldInput
                field={{
                  id: "monthlyTarget",
                  label: "Monthly revenue target",
                  type: "money",
                }}
                value={target}
                currency={cur}
                onSave={(v) => {
                  const num = Number(v);
                  if (!Number.isFinite(num) || num < 0) return false;
                  change(
                    (s) => updateSettings(s, { monthlyTarget: Math.round(num) }),
                    "Monthly target updated",
                  );
                }}
              />
            </div>
          </label>
        </div>
      </Card>

      <Card title="Your data" note={MODE_LABEL[mode]}>
        <p className="text-[14px] leading-relaxed text-[var(--c-muted)]">
          {mode === "sandbox"
            ? `Running in browser sandbox mode with sample ${config.people}. Export a JSON backup any time or connect Supabase / Twenty in Connections.`
            : `Connected to ${MODE_LABEL[mode]}. Changes sync automatically and you can still export a local JSON backup below.`}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <PillButton onClick={handleExport}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export JSON backup
          </PillButton>
          {isAdmin && (
            <>
              <PillButton onClick={() => backupInput.current?.click()}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                Import JSON backup
              </PillButton>
              <input
                ref={backupInput}
                type="file"
                accept=".json,application/json"
                aria-label="Import CRM JSON backup"
                tabIndex={-1}
                className="sr-only"
                onChange={(e) => {
                  const [f] = e.target.files ?? [];
                  e.target.value = "";
                  if (f) void handleImport(f);
                }}
              />
            </>
          )}
        </div>
        {isAdmin ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--c-line)] pt-3">
            {confirmClear ? (
              <>
                <span className="text-[13px] text-[var(--c-muted)]">
                  Remove sample leads and start blank?
                </span>
                <PillButton solid onClick={handleClearSample}>
                  Confirm clear
                </PillButton>
                <PillButton onClick={() => setConfirmClear(false)}>
                  Cancel
                </PillButton>
              </>
            ) : (
              <PillButton onClick={() => setConfirmClear(true)}>
                <Eraser className="h-4 w-4" aria-hidden="true" />
                Clear sample data (Start blank)
              </PillButton>
            )}
            <PillButton onClick={reset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset sample data
            </PillButton>
          </div>
        ) : (
          <p className="mt-3 border-t border-[var(--c-line)] pt-3 text-[12px] text-[var(--c-muted)]">
            Signed in as Staff. Admin access is required to import backups,
            clear or reset sample data, or delete workspace schema.
          </p>
        )}
      </Card>

      <Stages state={state} change={change} notify={notify} isAdmin={isAdmin} />

      <Card title={`${cap(config.person)} fields`}>
        <p className="mb-3 text-[13px] text-[var(--c-muted)]">
          Shown on every {config.person}, in tables, filters and automations.
        </p>
        <Fields
          scope="deals"
          state={state}
          fields={state.fields}
          taken={[...BUILT_IN, config.valueLabel]}
          change={change}
          notify={notify}
          isAdmin={isAdmin}
        />
      </Card>

      {state.objects.map((o) => (
        <Card
          key={o.id}
          title={o.label}
          note={`${state.records.filter((r) => r.object === o.id).length} saved`}
          action={
            isAdmin &&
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
            state={state}
            fields={o.fields}
            taken={
              o.id === COMPANIES
                ? companyTotals(config).map((f) => f.label)
                : [config.person]
            }
            keepFirst
            change={change}
            notify={notify}
            isAdmin={isAdmin}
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

      <div className="lg:col-span-2">
        {isAdmin ? (
          <TrashView state={state} change={change} />
        ) : (
          <Card
            title="Trash & restore"
            note={
              state.trash?.length ? `${state.trash.length} deleted` : "Empty"
            }
          >
            <p className="py-2 text-[14px] text-[var(--c-muted)]">
              Admin access is required to empty trash or permanently delete
              items.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

function Stages({ state, change, notify, isAdmin }: EditProps) {
  const rename = (id: string, next: Partial<CrmState["stages"][number]>) =>
    change((s) => ({
      ...s,
      stages: s.stages.map((x) => (x.id === id ? { ...x, ...next } : x)),
    }));
  return (
    <Card title="Pipeline stages">
      <p className="mb-3 text-[13px] text-[var(--c-muted)]">
        Set each stage&apos;s outcome (open, won, or lost) to drive closed
        revenue, win rate, and lost-reason tracking.
      </p>
      <ul className="space-y-1.5">
        {state.stages.map((s, i) => {
          const kind = stageKind(s);
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-1">
              <div className="min-w-[120px] flex-1 font-medium">
                <FieldInput
                  plain
                  required
                  field={NAME}
                  label={`Name of stage ${i + 1}`}
                  value={s.label}
                  onSave={(v) => rename(s.id, { label: String(v) })}
                />
              </div>
              <select
                aria-label={`Outcome for ${s.label}`}
                value={kind}
                onChange={(e) => {
                  const nextKind = e.target.value as StageKind;
                  rename(s.id, {
                    kind: nextKind,
                    ...(nextKind === "won"
                      ? { odds: 1 }
                      : nextKind === "lost"
                        ? { odds: 0 }
                        : {}),
                  });
                }}
                className={`min-h-8 rounded-[var(--c-p)] border border-[var(--c-line)] px-2 text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                  kind === "won"
                    ? "bg-emerald-600/15 text-emerald-800 dark:text-emerald-200"
                    : kind === "lost"
                      ? "bg-rose-600/15 text-rose-800 dark:text-rose-200"
                      : "bg-[var(--c-bg)] text-[var(--c-ink)]"
                }`}
              >
                <option value="open">Open</option>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
              </select>
              <div className="w-12">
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
              {isAdmin && (
                <IconButton
                  label={`Delete ${s.label}`}
                  disabled={state.stages.length === 1}
                  onClick={() =>
                    change(
                      (now) => removeStage(now, s.id),
                      `Deleted ${s.label}`,
                    )
                  }
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </IconButton>
              )}
            </li>
          );
        })}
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
              stages: [
                ...s.stages,
                { id: uid("stage"), label, odds: 0.5, kind: "open" },
              ],
            }));
          }}
        />
      </div>
    </Card>
  );
}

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
  state,
  fields,
  taken,
  keepFirst,
  change,
  notify,
  isAdmin,
}: EditProps & {
  scope: string;
  fields: FieldDef[];
  taken: string[];
  /** The first field names the record, so it cannot be deleted */
  keepFirst?: boolean;
}) {
  const [type, setType] = useState<FieldType>("text");
  const [targetObject, setTargetObject] = useState<string>("deals");
  const [multi, setMulti] = useState(false);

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

  const targetOptions = [
    { id: "deals", label: "Deals / Contacts" },
    ...state.objects.map((o) => ({ id: o.id, label: o.label })),
  ];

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
                {f.type === "relation" && f.targetObject
                  ? ` → ${
                      targetOptions.find((t) => t.id === f.targetObject)
                        ?.label ?? f.targetObject
                    }${f.multi ? " (multi)" : ""}`
                  : ""}
              </span>
              {isAdmin && (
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
              )}
            </div>
            {(f.type === "choice" || f.type === "multiselect") && (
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
                  ...(type === "choice" || type === "multiselect"
                    ? { options }
                    : {}),
                  ...(type === "relation" ? { targetObject, multi } : {}),
                  ...(type === "formula" ? { computed: true } : {}),
                },
              ]),
            `Added the ${label} field`,
          );
          form.reset();
          setType("text");
          setMulti(false);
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
        {(type === "choice" || type === "multiselect") && (
          <input
            name="options"
            required
            autoComplete="off"
            placeholder="Options, separated by commas"
            aria-label="Options, separated by commas"
            className={`${inputClass} order-last px-4`}
          />
        )}
        {type === "relation" && (
          <div className="order-last flex w-full flex-wrap items-center gap-3 pt-1">
            <select
              aria-label="Target record type"
              value={targetObject}
              onChange={(e) => setTargetObject(e.target.value)}
              className={`${inputClass} !w-auto flex-1 px-3`}
            >
              {targetOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  Links to: {o.label}
                </option>
              ))}
            </select>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                checked={multi}
                onChange={(e) => setMulti(e.target.checked)}
                className="h-4 w-4 accent-[var(--c-dark)]"
              />
              Allow multiple
            </label>
          </div>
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

"use client";

import { useRef, useState } from "react";
import { Building2, Check, Mail, Plus, Trash2, X } from "lucide-react";
import { FieldInput, FieldList } from "./fields";
import { FileList } from "./file-list";
import {
  COMPANIES,
  addNote,
  addTask,
  ago,
  companyKey,
  dealFields,
  dealValue,
  findCompany,
  formatValue,
  moveDeal,
  removeDeals,
  removeNote,
  removeRecords,
  setDealValue,
} from "./store";
import { PERSON, objectSource, titleOf } from "./sources";
import { TaskRow } from "./tasks-view";
import { Avatar, PillButton, inputClass } from "./ui";
import {
  cap,
  usd,
  type CrmDeal,
  type FieldDef,
  type FieldValues,
  type ObjectRecord,
} from "./types";
import type { ViewProps } from "./views";

type PanelProps = Pick<
  ViewProps,
  | "config"
  | "state"
  | "change"
  | "notify"
  | "files"
  | "openDeal"
  | "openRecord"
  | "openNew"
> & { close: () => void };

function PanelHead({
  title,
  note,
  avatar,
  close,
}: {
  title: string;
  note?: string;
  avatar?: boolean;
  close: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {avatar && <Avatar name={title} size={52} />}
        <div className="min-w-0">
          <h2
            id="crm-panel-title"
            className="break-words font-[family-name:var(--c-head)] text-[1.5rem] leading-tight"
          >
            {title}
          </h2>
          {note && <p className="text-[13px] text-[var(--c-muted)]">{note}</p>}
        </div>
      </div>
      <PillButton onClick={close}>Close</PillButton>
    </div>
  );
}

export function StagePath({
  state,
  deal,
  change,
}: Pick<ViewProps, "state" | "change"> & { deal: CrmDeal }) {
  const at = state.stages.findIndex((s) => s.id === deal.stage);
  return (
    <div role="group" aria-label="Stage" className="flex flex-col gap-1.5">
      {state.stages.map((s, i) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={i === at}
          onClick={() => change((now) => moveDeal(now, deal.id, s.id))}
          className={`flex min-h-10 items-center justify-between gap-3 rounded-[calc(var(--c-r)*0.6)] px-3.5 text-left text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)] ${
            i === at
              ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
              : i < at
                ? "bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
                : "bg-[var(--c-bg)] text-[var(--c-ink)]"
          }`}
        >
          {s.label}
          {i <= at && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

/** Every field of a person except the stage, which has its own buttons */
export function DealFields({
  config,
  state,
  change,
  deal,
}: Pick<ViewProps, "config" | "state" | "change"> & { deal: CrmDeal }) {
  return (
    <FieldList
      key={deal.id}
      fields={dealFields(state, config).filter((f) => f.id !== "stage")}
      get={(id) => dealValue(deal, id)}
      onSave={(field, value) =>
        change((s) => setDealValue(s, deal.id, field, value))
      }
    />
  );
}

/* ------------------------------------------------------------------ Person */

const TABS = [
  "details",
  "records",
  "files",
  "tasks",
  "notes",
  "history",
] as const;

export function DealPanel({
  deal,
  config,
  state,
  change,
  notify,
  files,
  openRecord,
  openNew,
  openDeal,
  close,
  openInbox,
}: PanelProps & { deal: CrmDeal; openInbox: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("details");
  const tasks = state.tasks.filter((t) => t.dealId === deal.id);
  const linked = state.records.filter((r) => r.dealId === deal.id);
  const notes = deal.notes ?? [];
  const company = findCompany(state, deal.company);
  const counts: Partial<Record<(typeof TABS)[number], number>> = {
    records: linked.length,
    files: state.files.filter((f) => f.owner === deal.id).length,
    tasks: tasks.filter((t) => !t.done).length,
    notes: notes.length,
  };

  return (
    <div className="p-5 sm:p-6">
      <PanelHead avatar title={deal.name} note={deal.title} close={close} />
      {company && (
        <PillButton
          className="mt-4 max-w-full"
          onClick={() => openRecord(company.id)}
        >
          <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{String(company.values.name)}</span>
        </PillButton>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-a)] p-4 text-[var(--c-a-ink)]">
          <p className="text-[12px]">{config.valueLabel}</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">
            {usd(deal.value)}
          </p>
        </div>
        <div className="rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-hi)] p-4 text-[var(--c-hi-ink)]">
          <p className="text-[12px]">Lead score</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">
            {deal.score}
          </p>
        </div>
      </div>

      <div
        role="group"
        aria-label={`Sections for ${deal.name}`}
        className="mt-5 flex flex-wrap gap-1 rounded-[calc(var(--c-r)*0.7)] bg-[var(--c-bg)] p-1"
      >
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-9 flex-1 rounded-[calc(var(--c-r)*0.55)] px-2.5 text-[13px] font-semibold capitalize focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${tab === t ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : ""}`}
          >
            {t}
            {counts[t] ? ` ${counts[t]}` : ""}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === "details" && (
          <>
            <StagePath state={state} change={change} deal={deal} />
            <h3 className="mb-1 mt-6 text-[14px] font-semibold">Details</h3>
            <DealFields
              config={config}
              state={state}
              change={change}
              deal={deal}
            />
          </>
        )}

        {tab === "records" && (
          <div className="space-y-5">
            {state.objects
              .filter((o) => o.id !== COMPANIES)
              .map((o) => {
                const source = objectSource(state, config, o);
                const rows = linked.filter((r) => r.object === o.id);
                return (
                  <section key={o.id}>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-[14px] font-semibold">{o.label}</h3>
                      <PillButton
                        aria-label={`Add ${source.single} for ${deal.name}`}
                        onClick={() => openNew(o.id, { [PERSON]: deal.id })}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add
                      </PillButton>
                    </div>
                    <ul className="mt-2 space-y-2">
                      {rows.map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            onClick={() => openRecord(r.id)}
                            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] px-3.5 py-2 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                          >
                            <span className="min-w-0 truncate font-medium">
                              {titleOf(source, r)}
                            </span>
                            {source.boardField && (
                              <span className="shrink-0 text-[12px] text-[var(--c-muted)]">
                                {formatValue(
                                  source.boardField,
                                  r.values[source.boardField.id],
                                )}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                    {!rows.length && (
                      <p className="mt-1 text-[13px] text-[var(--c-muted)]">
                        None yet.
                      </p>
                    )}
                  </section>
                );
              })}
          </div>
        )}

        {tab === "files" && (
          <FileList
            owner={deal.id}
            name={deal.name}
            state={state}
            change={change}
            notify={notify}
            files={files}
          />
        )}

        {tab === "tasks" && (
          <>
            <QuickAdd
              label={`Add a task for ${deal.name}`}
              placeholder="Add a task"
              onAdd={(title) =>
                change((s) => addTask(s, { title, dealId: deal.id }))
              }
            />
            <ul className="mt-3 divide-y divide-[var(--c-line)]">
              {tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  state={state}
                  change={change}
                  openDeal={openDeal}
                  hidePerson
                />
              ))}
            </ul>
          </>
        )}

        {tab === "notes" && (
          <>
            <QuickAdd
              label={`Add a note about ${deal.name}`}
              placeholder="Write a note"
              onAdd={(text) => change((s) => addNote(s, deal.id, text))}
            />
            <ul className="mt-3 space-y-2">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="flex items-start gap-2 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] p-3.5 text-[14px]"
                >
                  <p className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                    {n.text}
                    <span className="mt-1 block text-[12px] text-[var(--c-muted)]">
                      {ago(n.at)}
                    </span>
                  </p>
                  <button
                    type="button"
                    aria-label="Delete this note"
                    onClick={() => change((s) => removeNote(s, deal.id, n.id))}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {tab === "history" && (
          <ol className="space-y-4 border-l-2 border-[var(--c-line)] pl-4">
            {(deal.log ?? []).map((l) => (
              <li key={l.id} className="text-[14px]">
                {l.text}
                <span className="block text-[12px] text-[var(--c-muted)]">
                  {ago(l.at)}
                </span>
              </li>
            ))}
            <li className="text-[14px]">
              Source: {deal.source || "not known"}
              {!deal.createdAt && (
                <span className="block text-[12px] text-[var(--c-muted)]">
                  {deal.age}
                </span>
              )}
            </li>
          </ol>
        )}
      </div>

      <div className="mt-6 flex gap-2">
        <PillButton solid className="flex-1" onClick={openInbox}>
          <Mail className="h-4 w-4" aria-hidden="true" />
          Open messages
        </PillButton>
        <PillButton
          onClick={() => {
            close();
            change((s) => removeDeals(s, [deal.id]), `Deleted ${deal.name}`);
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </PillButton>
      </div>
    </div>
  );
}

export function QuickAdd({
  label,
  placeholder,
  onAdd,
}: {
  label: string;
  placeholder: string;
  onAdd: (text: string) => void;
}) {
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const text = String(new FormData(form).get("text") ?? "").trim();
        if (!text) return;
        onAdd(text);
        form.reset();
      }}
    >
      <input
        name="text"
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={500}
        className={`${inputClass} px-4`}
      />
      <PillButton solid type="submit">
        Add
      </PillButton>
    </form>
  );
}

/* ----------------------------------------------------------- Other records */

export function RecordPanel({
  record,
  config,
  state,
  change,
  notify,
  files,
  openDeal,
  openNew,
  close,
}: PanelProps & { record: ObjectRecord }) {
  const object = state.objects.find((o) => o.id === record.object);
  if (!object) return null;
  const source = objectSource(state, config, object);
  const person = state.deals.find((d) => d.id === record.dealId);
  const title = titleOf(source, record);
  const people =
    object.id === COMPANIES
      ? state.deals.filter(
          (d) => companyKey(d.company) === companyKey(record.values.name),
        )
      : [];
  return (
    <div className="p-5 sm:p-6">
      <PanelHead title={title} note={object.single} close={close} />
      <div className="mt-5">
        <FieldList
          key={record.id}
          fields={source.fields}
          get={(id) => source.get(record, id)}
          onSave={(field, value) => {
            const why = source.refuse?.(record.id, field, value);
            if (why) {
              notify(why);
              return false;
            }
            change((s) => source.set(s, record.id, field, value));
          }}
        />
      </div>
      {object.id === COMPANIES && (
        <section className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[14px] font-semibold">{cap(config.people)}</h3>
            <PillButton
              aria-label={`Add ${config.person} at ${title}`}
              onClick={() => openNew("deals", { company: title })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </PillButton>
          </div>
          <ul className="mt-2 space-y-2">
            {people.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => openDeal(d.id)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-bg)] px-3.5 py-2 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                >
                  <Avatar name={d.name} size={30} />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {d.name}
                  </span>
                  <span className="shrink-0 tabular-nums">{usd(d.value)}</span>
                </button>
              </li>
            ))}
          </ul>
          {!people.length && (
            <p className="mt-1 text-[13px] text-[var(--c-muted)]">None yet.</p>
          )}
        </section>
      )}
      <section className="mt-6">
        <h3 className="mb-2 text-[14px] font-semibold">Files</h3>
        <FileList
          key={record.id}
          owner={record.id}
          name={title}
          state={state}
          change={change}
          notify={notify}
          files={files}
        />
      </section>
      <div className="mt-6 flex gap-2">
        {person && (
          <PillButton
            solid
            className="min-w-0 flex-1"
            onClick={() => openDeal(person.id)}
          >
            <span className="truncate">Open {person.name}</span>
          </PillButton>
        )}
        <PillButton
          onClick={() => {
            close();
            change((s) => removeRecords(s, [record.id]), `Deleted ${title}`);
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </PillButton>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------- New */

export function NewPanel({
  single,
  fields,
  start,
  onCreate,
  close,
}: {
  single: string;
  fields: FieldDef[];
  start: FieldValues;
  onCreate: (values: FieldValues) => void;
  close: () => void;
}) {
  const [values, setValues] = useState(start);
  const [missing, setMissing] = useState(false);
  // Pressing Enter saves the last box and submits at once
  const latest = useRef(start);
  const [first] = fields;

  return (
    <form
      noValidate
      className="p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const all = latest.current;
        if (!all[first.id]) {
          setMissing(true);
          e.currentTarget
            .querySelector<HTMLElement>("[data-autofocus]")
            ?.focus();
          return;
        }
        onCreate(all);
      }}
    >
      <PanelHead title={`New ${single}`} close={close} />
      <div className="mt-5 space-y-4">
        {fields.map((f, i) => (
          <div key={f.id}>
            <p className="mb-1.5 text-[13px] font-medium">
              {f.label}
              {i === 0 && (
                <span className="font-normal text-[var(--c-muted)]">
                  {" "}
                  (needed)
                </span>
              )}
            </p>
            <FieldInput
              field={f}
              value={values[f.id]}
              autoFocus={i === 0}
              onSave={(v) => {
                latest.current = { ...latest.current, [f.id]: v };
                setValues(latest.current);
              }}
            />
            {i === 0 && missing && !values[f.id] && (
              <p role="alert" className="mt-1.5 text-[13px] font-medium">
                Add a {f.label.toLowerCase()} first.
              </p>
            )}
          </div>
        ))}
      </div>
      <PillButton solid type="submit" className="mt-6 w-full">
        Create {single}
      </PillButton>
    </form>
  );
}

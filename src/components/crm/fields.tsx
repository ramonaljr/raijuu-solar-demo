"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ExternalLink,
  Mail,
  Phone,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { choicesOf, formatValue, parseValue } from "./store";
import { inputClass } from "./ui";
import {
  formatMoney,
  type CrmState,
  type CurrencyCode,
  type FieldDef,
  type FieldValue,
} from "./types";

const quiet =
  "min-h-9 w-full text-ellipsis rounded-[min(var(--c-p),10px)] border border-transparent bg-transparent px-2 text-[14px] text-[var(--c-ink)] placeholder:text-[var(--c-muted)] hover:border-[var(--c-line)] focus-visible:border-[var(--c-line)] focus-visible:bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] max-sm:text-[16px]";

const safeHref = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (u.protocol === "http:" || u.protocol === "https:") return u.toString();
    return null;
  } catch {
    return null;
  }
};

export interface RelationOption {
  id: string;
  label: string;
  target: string;
}

function relationOptionsFor(
  state: CrmState | undefined,
  targetObject?: string,
): RelationOption[] {
  if (!state) return [];
  if (targetObject === "deals") {
    return [...state.deals]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => ({ id: d.id, label: d.name, target: "deals" }));
  }
  const records = targetObject
    ? state.records.filter((r) => r.object === targetObject)
    : state.records;
  return records
    .map((r) => {
      const obj = state.objects.find((o) => o.id === r.object);
      const firstId = obj?.fields[0]?.id ?? "name";
      const label = String(r.values[firstId] ?? r.values.name ?? r.id);
      return { id: r.id, label, target: r.object };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

function RelationInput({
  field,
  value,
  state,
  onSave,
  onOpenRelation,
  label,
  plain,
}: {
  field: FieldDef;
  value: FieldValue;
  state: CrmState;
  onSave: (value: FieldValue) => void | boolean;
  onOpenRelation?: (targetObject: string | undefined, id: string) => void;
  label: string;
  plain?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedIds = useMemo(() => {
    if (Array.isArray(value)) return value.map(String).filter(Boolean);
    if (value === undefined || value === null || value === "") return [];
    return [String(value)];
  }, [value]);

  const options = useMemo(
    () => relationOptionsFor(state, field.targetObject),
    [state, field.targetObject],
  );
  const optionMap = useMemo(
    () => new Map(options.map((o) => [o.id, o])),
    [options],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options
      .filter((o) => !q || o.label.toLowerCase().includes(q))
      .slice(0, 20);
  }, [options, query]);

  function toggle(id: string) {
    if (field.multi) {
      const next = selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id];
      onSave(next.length ? next : undefined);
    } else {
      onSave(selectedIds[0] === id ? undefined : id);
      setOpen(false);
      setQuery("");
    }
  }

  return (
    <div ref={containerRef} className="relative min-w-0">
      <div
        className={`flex min-h-9 flex-wrap items-center gap-1.5 px-2 py-1 ${
          plain
            ? "rounded-[min(var(--c-p),10px)] border border-transparent hover:border-[var(--c-line)]"
            : "rounded-[var(--c-p)] border border-[var(--c-line)] bg-[var(--c-card)]"
        }`}
      >
        {selectedIds.map((id) => {
          const opt = optionMap.get(id);
          const text =
            opt?.label ?? formatValue(field, id, state) ?? id;
          const target = opt?.target ?? field.targetObject;
          return (
            <span
              key={id}
              className="inline-flex max-w-full items-center gap-1 rounded-[var(--c-p)] bg-[var(--c-hi)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--c-hi-ink)]"
            >
              {onOpenRelation ? (
                <button
                  type="button"
                  onClick={() => onOpenRelation(target, id)}
                  className="truncate underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                >
                  {text}
                </button>
              ) : (
                <span className="truncate">{text}</span>
              )}
              <button
                type="button"
                aria-label={`Remove ${text} from ${label}`}
                onClick={() => toggle(id)}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full hover:bg-black/10"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Choose ${label}`}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-6 items-center gap-1 rounded-[var(--c-p)] px-2 text-[12px] font-medium text-[var(--c-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
        >
          <Search className="h-3 w-3" aria-hidden="true" />
          {selectedIds.length
            ? field.multi
              ? "Add"
              : "Change"
            : "Link"}
        </button>
      </div>
      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 min-w-[210px] rounded-[calc(var(--c-r)*0.7)] border border-[var(--c-line)] bg-[var(--c-card)] p-2 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.35)]">
          <div className="relative mb-2">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--c-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              aria-label={`Search ${label}`}
              className="min-h-8 w-full rounded-[min(var(--c-p),10px)] border border-[var(--c-line)] bg-[var(--c-bg)] pl-8 pr-2 text-[13px] text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
            />
          </div>
          <ul className="max-h-44 space-y-0.5 overflow-y-auto">
            {filtered.map((opt) => {
              const active = selectedIds.includes(opt.id);
              return (
                <li key={opt.id}>
                  <button
                    type="button"
                    onClick={() => toggle(opt.id)}
                    className={`flex min-h-8 w-full items-center justify-between gap-2 rounded-[min(var(--c-p),8px)] px-2.5 text-left text-[13px] ${
                      active
                        ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                        : "hover:bg-[var(--c-bg)]"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && (
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
            {!filtered.length && (
              <li className="px-2 py-2 text-[12px] text-[var(--c-muted)]">
                No matching records.
              </li>
            )}
          </ul>
          <div className="mt-1.5 flex justify-end border-t border-[var(--c-line)] pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setQuery("");
              }}
              className="rounded-[min(var(--c-p),8px)] px-2.5 py-1 text-[12px] font-medium text-[var(--c-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)]"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Edits one value of any of the 14 field types. Text saves on blur or Enter. */
export function FieldInput({
  field,
  value,
  onSave,
  label = field.label,
  plain,
  required,
  autoFocus,
  state,
  currency,
  onOpenRelation,
}: {
  field: FieldDef;
  value: FieldValue;
  /** Return false to refuse the value and put the old one back */
  onSave: (value: FieldValue) => void | boolean;
  label?: string;
  /** No border until hover, for tables and detail lists */
  plain?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  state?: CrmState;
  currency?: CurrencyCode;
  onOpenRelation?: (targetObject: string | undefined, id: string) => void;
}) {
  const list = useId();
  const box = useRef<HTMLInputElement | null>(null);
  const className = plain ? quiet : `${inputClass} px-4`;
  const cur = currency ?? state?.settings?.currency ?? "USD";

  const start =
    field.type === "date"
      ? String(value ?? "")
      : field.type === "datetime"
        ? String(value ?? "").slice(0, 16)
        : field.type === "money" && value !== undefined && value !== null && value !== ""
          ? formatMoney(Number(value), cur)
          : field.type === "percent" && value !== undefined && value !== null && value !== ""
            ? `${Number(value)}%`
            : formatValue(field, value, state, cur);

  // Remounting the box would be simpler, but it cancels the Enter that submits a form
  useLayoutEffect(() => {
    if (box.current) box.current.value = start;
  }, [start]);

  if (field.type === "formula" || field.computed) {
    return (
      <span className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-[var(--c-p)] bg-[var(--c-bg)] px-2.5 py-0.5 text-[13px] font-medium tabular-nums text-[var(--c-ink)]">
        <Sparkles
          className="h-3 w-3 shrink-0 text-[var(--c-muted)]"
          aria-hidden="true"
        />
        <span className="truncate">{start || "—"}</span>
      </span>
    );
  }

  if (field.type === "yesno")
    return (
      <label className="flex min-h-10 cursor-pointer items-center gap-2 px-2 text-[14px]">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onSave(e.target.checked)}
          aria-label={label}
          className="h-5 w-5 accent-[var(--c-dark)]"
        />
        <span aria-hidden="true">{value ? "Yes" : "No"}</span>
      </label>
    );

  if (field.type === "choice") {
    const choices = choicesOf(field);
    const now = String(value ?? "");
    const known = choices.some((c) => c.value === now);
    return (
      <select
        value={now}
        onChange={(e) => onSave(e.target.value || undefined)}
        aria-label={label}
        data-autofocus={autoFocus || undefined}
        className={className}
      >
        {/* Built-in choices such as the stage always have a value */}
        {(!field.choices || !now || field.id.startsWith("$")) && (
          <option value="">None</option>
        )}
        {now && !known && <option value={now}>{now}</option>}
        {choices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === "multiselect") {
    const choices = choicesOf(field);
    const selected = Array.isArray(value)
      ? value.map(String)
      : value
        ? String(value)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    const extras = selected.filter(
      (s) => !choices.some((c) => c.value === s),
    );
    const allOptions = [
      ...choices,
      ...extras.map((v) => ({ value: v, label: v })),
    ];

    if (allOptions.length > 0) {
      return (
        <div
          role="group"
          aria-label={label}
          className="flex flex-wrap gap-1.5 px-1 py-1"
        >
          {allOptions.map((c) => {
            const active = selected.includes(c.value);
            return (
              <button
                key={c.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  const next = active
                    ? selected.filter((x) => x !== c.value)
                    : [...selected, c.value];
                  onSave(next.length ? next : undefined);
                }}
                className={`inline-flex min-h-7 items-center gap-1 rounded-[var(--c-p)] border px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                  active
                    ? "border-transparent bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                    : "border-[var(--c-line)] bg-[var(--c-bg)] text-[var(--c-ink)] hover:border-[var(--c-ink)]"
                }`}
              >
                {active && (
                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                {c.label}
              </button>
            );
          })}
        </div>
      );
    }
    // Fallback when no options are configured yet: comma-separated input
  }

  if (field.type === "relation" && state) {
    return (
      <RelationInput
        field={field}
        value={value}
        state={state}
        onSave={onSave}
        onOpenRelation={onOpenRelation}
        label={label}
        plain={plain}
      />
    );
  }

  function save(el: HTMLInputElement) {
    if (el.value === start) return;
    const next = parseValue(field, el.value);
    // Words in a number box, or a blank name, go back to what was there
    if (next === undefined && (el.value.trim() || required)) el.value = start;
    else if (next === value || onSave(next) === false) el.value = start;
  }

  const inputType =
    field.type === "date"
      ? "date"
      : field.type === "datetime"
        ? "datetime-local"
        : field.type === "email"
          ? "email"
          : field.type === "phone"
            ? "tel"
            : field.type === "url"
              ? "url"
              : "text";

  const rawText = String(value ?? "").trim();
  const urlTarget = field.type === "url" ? safeHref(rawText) : null;
  const hasAction =
    (field.type === "email" && rawText.includes("@")) ||
    (field.type === "phone" && rawText.replace(/\D/g, "").length >= 4) ||
    Boolean(urlTarget);

  const inputEl = (
    <input
      ref={box}
      type={inputType}
      inputMode={
        field.type === "money" ||
        field.type === "number" ||
        field.type === "percent"
          ? "decimal"
          : undefined
      }
      defaultValue={start}
      placeholder={plain ? "Empty" : undefined}
      aria-label={label}
      list={field.suggest?.length ? list : undefined}
      data-autofocus={autoFocus || undefined}
      onBlur={(e) => save(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === "Enter") save(e.currentTarget);
      }}
      className={`${className} ${
        (field.type === "date" || field.type === "datetime") && !value
          ? "!text-[var(--c-muted)]"
          : ""
      }`}
    />
  );

  return (
    <div className={hasAction ? "flex min-w-0 items-center gap-1" : "min-w-0"}>
      <div className="min-w-0 flex-1">{inputEl}</div>
      {field.type === "email" && rawText.includes("@") && (
        <a
          href={`mailto:${encodeURIComponent(rawText)}`}
          aria-label={`Email ${rawText}`}
          title={`Email ${rawText}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--c-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
        >
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
      {field.type === "phone" && rawText.replace(/\D/g, "").length >= 4 && (
        <a
          href={`tel:${rawText.replace(/[^+\d]/g, "")}`}
          aria-label={`Call ${rawText}`}
          title={`Call ${rawText}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--c-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
        >
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
      {urlTarget && (
        <a
          href={urlTarget}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${rawText}`}
          title={`Open ${rawText}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--c-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      )}
      {Boolean(field.suggest?.length) && (
        <datalist id={list}>
          {field.suggest?.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
}

export function FieldList({
  fields,
  get,
  onSave,
  state,
  currency,
  onOpenRelation,
}: {
  fields: FieldDef[];
  get: (field: string) => FieldValue;
  onSave: (field: FieldDef, value: FieldValue) => void | boolean;
  state?: CrmState;
  currency?: CurrencyCode;
  onOpenRelation?: (targetObject: string | undefined, id: string) => void;
}) {
  return (
    <dl className="divide-y divide-[var(--c-line)]">
      {fields.map((f) => (
        <div
          key={f.id}
          className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3 py-1 text-[14px]"
        >
          <dt className="break-words text-[var(--c-muted)]">{f.label}</dt>
          <dd className="min-w-0 font-medium">
            <FieldInput
              plain
              field={f}
              value={get(f.id)}
              required={f.id === "name"}
              state={state}
              currency={currency}
              onOpenRelation={onOpenRelation}
              onSave={(v) => onSave(f, v)}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

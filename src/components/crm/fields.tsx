"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { choicesOf, formatValue, parseValue } from "./store";
import { inputClass } from "./ui";
import type { FieldDef, FieldValue } from "./types";

const quiet =
  "min-h-9 w-full text-ellipsis rounded-[min(var(--c-p),10px)] border border-transparent bg-transparent px-2 text-[14px] text-[var(--c-ink)] placeholder:text-[var(--c-muted)] hover:border-[var(--c-line)] focus-visible:border-[var(--c-line)] focus-visible:bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] max-sm:text-[16px]";

/** Edits one value of any type. Text saves when you leave the box or press Enter. */
export function FieldInput({
  field,
  value,
  onSave,
  label = field.label,
  plain,
  required,
  autoFocus,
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
}) {
  const list = useId();
  const box = useRef<HTMLInputElement | null>(null);
  const className = plain ? quiet : `${inputClass} px-4`;

  const start =
    field.type === "date"
      ? String(value ?? "")
      : field.type === "money" && value !== undefined && value !== null
        ? `$${Number(value).toLocaleString("en-US")}`
        : formatValue(field, value);

  // Remounting the box would be simpler, but it cancels the Enter that submits a form
  useLayoutEffect(() => {
    if (box.current) box.current.value = start;
  }, [start]);

  if (field.computed)
    return (
      <span className="flex min-h-9 items-center px-2 text-[14px] tabular-nums">
        {start}
      </span>
    );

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

  function save(el: HTMLInputElement) {
    if (el.value === start) return;
    const next = parseValue(field, el.value);
    // Words in a number box, or a blank name, go back to what was there
    if (next === undefined && (el.value.trim() || required)) el.value = start;
    else if (next === value || onSave(next) === false) el.value = start;
  }

  return (
    <>
      <input
        ref={box}
        type={field.type === "date" ? "date" : "text"}
        inputMode={
          field.type === "money" || field.type === "number"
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
        className={`${className} ${field.type === "date" && !value ? "!text-[var(--c-muted)]" : ""}`}
      />
      {Boolean(field.suggest?.length) && (
        <datalist id={list}>
          {field.suggest?.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </>
  );
}

export function FieldList({
  fields,
  get,
  onSave,
}: {
  fields: FieldDef[];
  get: (field: string) => FieldValue;
  onSave: (field: FieldDef, value: FieldValue) => void | boolean;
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
              onSave={(v) => onSave(f, v)}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

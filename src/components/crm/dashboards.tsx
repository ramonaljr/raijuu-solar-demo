"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  describe,
  formatter,
  groupsFor,
  isNumber,
  measure,
  newWidget,
  problem,
  rowsOf,
  slicesOf,
  sourceOf,
  type Slice,
} from "./charts";
import { FieldInput } from "./fields";
import { FilterRow, firstFilter } from "./record-list";
import { titleOf } from "./sources";
import { uid } from "./store";
import { Card, CountUp, PillButton, inputClass } from "./ui";
import type { CrmState, Dashboard, Widget, WidgetType } from "./types";
import type { ViewProps } from "./views";

const TYPES: Record<WidgetType, string> = {
  number: "Number",
  bar: "Bars",
  donut: "Donut",
  line: "Line",
  list: "List",
};

const patch = (
  s: CrmState,
  id: string,
  fn: (d: Dashboard) => Dashboard,
): CrmState => ({
  ...s,
  dashboards: s.dashboards?.map((d) => (d.id === id ? fn(d) : d)),
});

/** Dashboards people build themselves, from any record type. */
export function Dashboards(props: ViewProps) {
  const { state, change } = props;
  const all = state.dashboards ?? [];
  const [picked, setPicked] = useState(all[0]?.id);
  const [editing, setEditing] = useState(false);
  /** The chart whose form is open. "new" adds one. */
  const [form, setForm] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const board = all.find((d) => d.id === picked) ?? all[0];

  function move(id: string, to: number) {
    if (!board || to < 0 || to >= board.widgets.length) return;
    change((s) =>
      patch(s, board.id, (d) => {
        const moved = d.widgets.find((w) => w.id === id);
        if (!moved) return d;
        const widgets = d.widgets.filter((w) => w.id !== id);
        widgets.splice(to, 0, moved);
        return { ...d, widgets };
      }),
    );
  }

  function save(widget: Widget) {
    if (!board) return;
    const isNew = form === "new";
    change(
      (s) =>
        patch(s, board.id, (d) => ({
          ...d,
          widgets: isNew
            ? [...d.widgets, widget]
            : d.widgets.map((w) => (w.id === widget.id ? widget : w)),
        })),
      isNew ? "Chart added" : "Chart saved",
    );
    setForm(null);
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {all.map((d) => (
          <PillButton
            key={d.id}
            solid={d === board}
            aria-pressed={d === board}
            onClick={() => {
              setPicked(d.id);
              setForm(null);
            }}
          >
            {d.name}
          </PillButton>
        ))}
        <PillButton
          aria-expanded={naming}
          onClick={() => setNaming((on) => !on)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New dashboard
        </PillButton>
        {board && (
          <div className="flex gap-2 sm:ml-auto">
            <PillButton
              onClick={() => {
                setForm("new");
                setEditing(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add chart
            </PillButton>
            <PillButton
              solid={editing}
              aria-pressed={editing}
              onClick={() => {
                setEditing((on) => !on);
                setForm(null);
              }}
            >
              {editing ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pencil className="h-4 w-4" aria-hidden="true" />
              )}
              {editing ? "Done" : "Edit"}
            </PillButton>
          </div>
        )}
      </div>

      {naming && (
        <Card className="mb-3">
          <form
            className="flex max-w-md gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name") ?? "",
              ).trim();
              if (!name) return;
              const id = uid("dash");
              change(
                (s) => ({
                  ...s,
                  dashboards: [
                    ...(s.dashboards ?? []),
                    { id, name, widgets: [] },
                  ],
                }),
                `Added ${name}`,
              );
              setPicked(id);
              setNaming(false);
              setEditing(true);
              setForm("new");
            }}
          >
            <input
              name="name"
              autoFocus
              maxLength={30}
              autoComplete="off"
              placeholder="Name this dashboard"
              aria-label="Dashboard name"
              className={`${inputClass} px-4`}
            />
            <PillButton solid type="submit">
              Create
            </PillButton>
          </form>
        </Card>
      )}

      {board && editing && (
        <Card className="mb-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[180px] flex-1 font-semibold">
              <FieldInput
                key={board.id}
                plain
                required
                field={{ id: "name", label: "Dashboard name", type: "text" }}
                value={board.name}
                onSave={(v) => {
                  change((s) =>
                    patch(s, board.id, (d) => ({
                      ...d,
                      name: String(v).slice(0, 30),
                    })),
                  );
                }}
              />
            </div>
            <p className="text-[13px] text-[var(--c-muted)]">
              Drag a chart to move it, or use its arrows.
            </p>
            <PillButton
              onClick={() => {
                change(
                  (s) => ({
                    ...s,
                    dashboards: s.dashboards?.filter((d) => d.id !== board.id),
                  }),
                  `Deleted ${board.name}`,
                );
                setEditing(false);
                setForm(null);
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete dashboard
            </PillButton>
          </div>
        </Card>
      )}

      {form === "new" && (
        <div className="mb-3">
          <WidgetForm {...props} onSave={save} cancel={() => setForm(null)} />
        </div>
      )}

      {board && (
        <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {board.widgets.map((w, i) => {
            const source = sourceOf(state, props.config, w.scope);
            const name = w.title || (source ? describe(w, source) : "Chart");
            if (form === w.id)
              return (
                <li key={w.id} className="col-span-full">
                  <WidgetForm
                    {...props}
                    widget={w}
                    onSave={save}
                    cancel={() => setForm(null)}
                  />
                </li>
              );
            return (
              <li
                key={w.id}
                draggable={editing}
                onDragStart={(e) => {
                  setDragged(w.id);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", w.id);
                }}
                onDragEnd={() => setDragged(null)}
                onDragOver={(e) => {
                  if (dragged) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragged && dragged !== w.id) move(dragged, i);
                  setDragged(null);
                }}
                className={`flex min-w-0 flex-col ${w.wide ? "col-span-full" : w.type === "number" ? "col-span-1" : "col-span-2"} ${editing ? "cursor-grab" : ""} ${dragged === w.id ? "opacity-40" : ""}`}
              >
                <Card title={name} className="flex-1">
                  <Chart widget={w} {...props} />
                  {editing && (
                    <div className="mt-4 flex flex-wrap gap-1 border-t border-[var(--c-line)] pt-3">
                      <Tool
                        label={`Move ${name} back`}
                        disabled={i === 0}
                        onClick={() => move(w.id, i - 1)}
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </Tool>
                      <Tool
                        label={`Move ${name} forward`}
                        disabled={i === board.widgets.length - 1}
                        onClick={() => move(w.id, i + 1)}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Tool>
                      <Tool
                        label={`Edit ${name}`}
                        onClick={() => setForm(w.id)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Tool>
                      <Tool
                        label={`Delete ${name}`}
                        onClick={() =>
                          change(
                            (s) =>
                              patch(s, board.id, (d) => ({
                                ...d,
                                widgets: d.widgets.filter((x) => x.id !== w.id),
                              })),
                            `Deleted ${name}`,
                          )
                        }
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Tool>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {(!board || (!board.widgets.length && form !== "new")) && (
        <Card>
          <p className="py-6 text-center text-[14px] text-[var(--c-muted)]">
            {board
              ? "No charts yet. Add one to get started."
              : "No dashboards yet. Create one to get started."}
          </p>
        </Card>
      )}
    </div>
  );
}

function Tool({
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
      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------- Form */

function WidgetForm({
  widget,
  onSave,
  cancel,
  ...props
}: ViewProps & {
  widget?: Widget;
  onSave: (widget: Widget) => void;
  cancel: () => void;
}) {
  const { state, config } = props;
  const [draft, setDraft] = useState(
    () => widget ?? newWidget({ group: "stage" }),
  );
  const source = sourceOf(state, config, draft.scope);
  const groups = source ? groupsFor(source, draft.type) : [];
  const numbers = source?.fields.filter(isNumber) ?? [];
  const splits = draft.type !== "number" && draft.type !== "list";
  const wrong = problem(draft, source);
  const input = `${inputClass} mt-1.5 px-4 font-normal`;
  const label = "block text-[13px] font-semibold";

  /** Keeps the draft drawable when the chart type or the records change */
  function tune(next: Partial<Widget>) {
    const w = { ...draft, ...next };
    const from = sourceOf(state, config, w.scope);
    if (from) {
      const fits = groupsFor(from, w.type);
      if (!fits.some((f) => f.id === w.group))
        w.group = (
          from.boardField && fits.includes(from.boardField)
            ? from.boardField
            : fits[0]
        )?.id;
      if (!from.fields.some((f) => f.id === w.field && isNumber(f))) {
        w.field = undefined;
        w.measure = "count";
      }
      if (next.scope) w.filters = [];
    }
    setDraft(w);
  }

  return (
    <Card title={widget ? "Edit chart" : "New chart"}>
      <form
        className="grid gap-5 lg:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!wrong) onSave({ ...draft, title: draft.title.trim() });
        }}
      >
        <div className="space-y-4">
          <div
            role="group"
            aria-label="Chart type"
            className="flex flex-wrap gap-1 rounded-[calc(var(--c-r)*0.7)] bg-[var(--c-bg)] p-1"
          >
            {(Object.keys(TYPES) as WidgetType[]).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={draft.type === t}
                onClick={() => tune({ type: t })}
                className={`min-h-9 flex-1 rounded-[calc(var(--c-r)*0.55)] px-3 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${draft.type === t ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : ""}`}
              >
                {TYPES[t]}
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Records
              <select
                value={draft.scope}
                onChange={(e) => tune({ scope: e.target.value })}
                className={input}
              >
                <option value="deals">
                  {config.people.charAt(0).toUpperCase() +
                    config.people.slice(1)}
                </option>
                {state.objects.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={label}>
              {draft.type === "list" ? "Rank by" : "Show"}
              <select
                value={
                  draft.measure === "count" || !draft.field
                    ? "count"
                    : `${draft.measure}:${draft.field}`
                }
                onChange={(e) => {
                  const [measure, ...field] = e.target.value.split(":");
                  tune({
                    measure: measure as Widget["measure"],
                    field: field.join(":") || undefined,
                  });
                }}
                className={input}
              >
                <option value="count">
                  {draft.type === "list" ? "Newest first" : "How many"}
                </option>
                {numbers.map((f) => (
                  <option key={f.id} value={`sum:${f.id}`}>
                    {draft.type === "list" ? f.label : `Sum of ${f.label}`}
                  </option>
                ))}
                {draft.type !== "list" &&
                  numbers.map((f) => (
                    <option key={f.id} value={`avg:${f.id}`}>
                      Average of {f.label}
                    </option>
                  ))}
              </select>
            </label>
            {splits && groups.length > 0 && (
              <label className={label}>
                {draft.type === "line" ? "Month of" : "Split by"}
                <select
                  value={draft.group}
                  onChange={(e) => tune({ group: e.target.value })}
                  className={input}
                >
                  {groups.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={label}>
              Title
              <input
                value={draft.title}
                maxLength={60}
                placeholder={source ? describe(draft, source) : ""}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className={input}
              />
            </label>
          </div>
          {source && (
            <div className="space-y-2">
              <p className="text-[13px] font-semibold">Only count</p>
              {draft.filters.map((f, i) => (
                <FilterRow
                  key={i}
                  fields={source.fields}
                  filter={f}
                  state={state}
                  onChange={(next) =>
                    setDraft({
                      ...draft,
                      filters: draft.filters.map((x, n) =>
                        n === i ? next : x,
                      ),
                    })
                  }
                  onRemove={() =>
                    setDraft({
                      ...draft,
                      filters: draft.filters.filter((_, n) => n !== i),
                    })
                  }
                />
              ))}
              <PillButton
                onClick={() =>
                  setDraft({
                    ...draft,
                    filters: [
                      ...draft.filters,
                      firstFilter(source.boardField ?? source.fields[0]),
                    ],
                  })
                }
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add a condition
              </PillButton>
            </div>
          )}
          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-[14px]">
            <input
              type="checkbox"
              checked={draft.wide}
              onChange={(e) => setDraft({ ...draft, wide: e.target.checked })}
              className="h-4 w-4 accent-[var(--c-dark)]"
            />
            Full width
          </label>
          <div className="flex gap-2">
            <PillButton solid type="submit" disabled={Boolean(wrong)}>
              {widget ? "Save" : "Add to dashboard"}
            </PillButton>
            <PillButton onClick={cancel}>Cancel</PillButton>
          </div>
        </div>
        <div
          aria-label="Preview"
          role="group"
          className="min-w-0 self-start rounded-[calc(var(--c-r)*0.8)] border border-[var(--c-line)] p-4"
        >
          <p className="mb-4 text-[15px] font-semibold">
            {draft.title || (source ? describe(draft, source) : "")}
          </p>
          {splits && !groups.length ? (
            <Empty>
              {draft.type === "line"
                ? "A line needs a date field, and these records have none. Add one in Settings, or pick other records."
                : "These records have no field to split by."}
            </Empty>
          ) : (
            <Chart widget={draft} {...props} />
          )}
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ Charts */

const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="py-6 text-[14px] text-[var(--c-muted)]">{children}</p>
);

function Chart({
  widget,
  state,
  config,
  openDeal,
  openRecord,
}: ViewProps & { widget: Widget }) {
  const source = sourceOf(state, config, widget.scope);
  const wrong = problem(widget, source);
  if (!source || wrong)
    return <Empty>{wrong} Edit or delete this chart.</Empty>;
  const cur = state.settings?.currency ?? "USD";
  const format = formatter(widget, source, false, cur);

  if (widget.type === "number") {
    const rows = rowsOf(widget, source);
    return (
      <p className="text-[clamp(1.35rem,2.4vw,2rem)] font-semibold leading-none tracking-[-0.02em]">
        <CountUp value={measure(widget, source, rows)} format={format} />
      </p>
    );
  }

  if (widget.type === "list") {
    const { field } = widget;
    const number = source.fields.find((f) => f.id === field);
    const rows = rowsOf(widget, source);
    const top = (
      number
        ? [...rows].sort(
            (a, b) =>
              Number(source.get(b, number.id) ?? 0) -
              Number(source.get(a, number.id) ?? 0),
          )
        : rows
    ).slice(0, 6);
    if (!top.length) return <Empty>Nothing to show yet.</Empty>;
    return (
      <ol className="divide-y divide-[var(--c-line)]">
        {top.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() =>
                widget.scope === "deals" ? openDeal(r.id) : openRecord(r.id)
              }
              className="flex min-h-11 w-full items-center justify-between gap-3 py-1.5 text-left text-[14px] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
            >
              <span className="min-w-0 truncate font-medium">
                {titleOf(source, r, state)}
              </span>
              {number && (
                <span className="shrink-0 font-semibold tabular-nums">
                  {format(Number(source.get(r, number.id) ?? 0))}
                </span>
              )}
            </button>
          </li>
        ))}
      </ol>
    );
  }

  const slices = slicesOf(
    widget,
    source,
    widget.type === "donut" ? 5 : 8,
    state,
  );
  if (!slices.some((s) => s.value)) return <Empty>Nothing to show yet.</Empty>;
  if (widget.type === "bar") return <Bars slices={slices} format={format} />;
  if (widget.type === "donut")
    return (
      <Donut
        slices={slices}
        format={format}
        // Averages of parts do not add up to a whole
        total={
          widget.measure === "avg"
            ? null
            : formatter(
                widget,
                source,
                true,
                cur,
              )(slices.reduce((n, s) => n + s.value, 0))
        }
      />
    );
  return (
    <Line
      slices={slices}
      format={format}
      short={formatter(widget, source, true, cur)}
      wide={widget.wide}
    />
  );
}

type ChartProps = { slices: Slice[]; format: (n: number) => string };

function Bars({ slices, format }: ChartProps) {
  const max = Math.max(...slices.map((s) => s.value), 0) || 1;
  return (
    <ul className="space-y-3">
      {slices.map((s) => (
        <li key={s.key}>
          <div className="flex justify-between gap-3 text-[13px]">
            <span className="truncate font-medium">{s.label}</span>
            <span className="shrink-0 tabular-nums text-[var(--c-muted)]">
              {format(s.value)}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-[4px] bg-[var(--c-bg)]">
            <motion.div
              className="h-full origin-left rounded-r-[4px] bg-[var(--c-chart)]"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: Math.max(0, s.value) / max }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Checked for colour blindness on a light card, in this order
const HUES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"];
const REST = "#8a8a86";
const R = 42;
const AROUND = 2 * Math.PI * R;

function Donut({
  slices,
  format,
  total,
}: ChartProps & { total: string | null }) {
  const [active, setActive] = useState<string | null>(null);
  const shown = slices.filter((s) => s.value > 0);
  const sum = shown.reduce((n, s) => n + s.value, 0);
  const hot = shown.find((s) => s.key === active);
  const hue = (s: Slice) => (s.rest ? REST : HUES[slices.indexOf(s)]);
  const gap = shown.length > 1 ? 2 : 0;
  let from = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
          {shown.map((s) => {
            const length = (s.value / sum) * AROUND;
            const start = from;
            from += length;
            return (
              <circle
                key={s.key}
                cx={50}
                cy={50}
                r={R}
                fill="none"
                stroke={hue(s)}
                strokeWidth={13}
                strokeDasharray={`${Math.max(0.5, length - gap)} ${AROUND}`}
                strokeDashoffset={-start}
                opacity={hot && hot !== s ? 0.35 : 1}
                onPointerEnter={() => setActive(s.key)}
                onPointerLeave={() => setActive(null)}
                className="transition-opacity"
              />
            );
          })}
        </svg>
        <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[1.35rem] font-semibold leading-tight tabular-nums">
            {hot ? `${Math.round((hot.value / sum) * 100)}%` : total}
          </span>
          {(hot || total) && (
            <span className="max-w-[92px] truncate text-[12px] text-[var(--c-muted)]">
              {hot?.label ?? "Total"}
            </span>
          )}
        </p>
      </div>
      <ul className="min-w-[160px] flex-1 space-y-1">
        {shown.map((s) => (
          <li
            key={s.key}
            onPointerEnter={() => setActive(s.key)}
            onPointerLeave={() => setActive(null)}
            className="flex min-h-7 items-center gap-2.5 text-[13px]"
          >
            <span
              aria-hidden="true"
              className="h-3 w-3 shrink-0 rounded-[3px]"
              style={{ background: hue(s) }}
            />
            <span className="min-w-0 flex-1 truncate font-medium">
              {s.label}
            </span>
            <span className="tabular-nums text-[var(--c-muted)]">
              {format(s.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PAD = { l: 52, r: 14, t: 14, b: 28 };
const H = 230;

function Line({
  slices,
  format,
  short,
  wide,
}: ChartProps & { short: (n: number) => string; wide: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const W = wide ? 1100 : 560;
  const top = Math.max(...slices.map((s) => s.value)) || 1;
  const last = slices.length - 1;
  const x = (i: number) =>
    last ? PAD.l + (i * (W - PAD.l - PAD.r)) / last : (PAD.l + W - PAD.r) / 2;
  const y = (v: number) =>
    H - PAD.b - (Math.max(0, v) / top) * (H - PAD.t - PAD.b);
  const at = Math.min(active ?? last, last);
  const every = Math.ceil(slices.length / (wide ? 12 : 6));
  return (
    <>
      <p className="mb-1 text-[13px] text-[var(--c-muted)]">
        {slices[at].label}:{" "}
        <strong className="text-[var(--c-ink)]">
          {format(slices[at].value)}
        </strong>
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label={slices
          .map((s) => `${s.label} ${format(s.value)}`)
          .join(", ")}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * last);
          setActive(Math.max(0, Math.min(last, i)));
        }}
        onPointerLeave={() => setActive(null)}
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(top * f)}
              y2={y(top * f)}
              stroke="var(--c-line)"
            />
            {(top > 1 || f !== 0.5) && (
              <text
                x={PAD.l - 8}
                y={y(top * f) + 4}
                textAnchor="end"
                fontSize="13"
                fill="var(--c-muted)"
              >
                {short(top * f)}
              </text>
            )}
          </g>
        ))}
        {active !== null && (
          <line
            x1={x(at)}
            x2={x(at)}
            y1={PAD.t}
            y2={H - PAD.b}
            stroke="var(--c-muted)"
          />
        )}
        <polyline
          points={slices.map((s, i) => `${x(i)},${y(s.value)}`).join(" ")}
          fill="none"
          stroke="var(--c-chart)"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <circle
          cx={x(at)}
          cy={y(slices[at].value)}
          r={5}
          fill="var(--c-chart)"
          stroke="var(--c-card)"
          strokeWidth={2}
        />
        {slices.map((s, i) =>
          (last - i) % every ? null : (
            <text
              key={s.key}
              x={x(i)}
              y={H - 6}
              textAnchor={last && i === last ? "end" : "middle"}
              fontSize="13"
              fill="var(--c-muted)"
            >
              {s.label}
            </text>
          ),
        )}
      </svg>
    </>
  );
}

import { matchesFilters } from "./list";
import { dealSource, objectSource, type ListSource } from "./sources";
import { COMPANIES, choicesOf, formatValue, uid } from "./store";
import {
  formatMoney,
  formatMoneyShort,
  type CrmState,
  type Dashboard,
  type FieldDef,
  type Widget,
} from "./types";

/* The numbers behind the dashboards. Drawing them is in dashboards.tsx. */

type Names = { person: string; people: string; valueLabel: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySource = ListSource<any>;

export interface Slice {
  key: string;
  label: string;
  value: number;
  /** Everything too small to show on its own */
  rest?: boolean;
}

/** Null when the record type was deleted */
export function sourceOf(
  state: CrmState,
  config: Names,
  scope: string,
): AnySource | null {
  if (scope === "deals") return dealSource(state, config);
  const object = state.objects.find((o) => o.id === scope);
  return object ? objectSource(state, config, object) : null;
}

export const isNumber = (f: FieldDef) =>
  f.type === "money" || f.type === "number" || f.type === "percent";

/** Fields that can split a chart. A line needs dates. */
export const groupsFor = (source: AnySource, type: Widget["type"]) =>
  source.fields.filter((f, i) =>
    type === "line"
      ? f.type === "date" || f.type === "datetime"
      : i > 0 && !isNumber(f),
  );

export function describe(widget: Widget, source: AnySource) {
  const field = source.fields.find((f) => f.id === widget.field);
  const group = source.fields.find((f) => f.id === widget.group);
  const plural = source.plural.charAt(0).toUpperCase() + source.plural.slice(1);
  if (widget.type === "list")
    return field
      ? `Top ${source.plural} by ${field.label.toLowerCase()}`
      : plural;
  // "Orders: total by status" says whose numbers these are. People need no such hint.
  const of = (text: string) =>
    widget.scope === "deals" || field?.computed
      ? text.charAt(0).toUpperCase() + text.slice(1)
      : `${plural}: ${text}`;
  const what =
    widget.measure === "count" || !field
      ? plural
      : widget.measure === "avg"
        ? of(`average ${field.label.toLowerCase()}`)
        : of(
            /^total\b/i.test(field.label)
              ? field.label.toLowerCase()
              : `total ${field.label.toLowerCase()}`,
          );
  if (widget.type === "number" || !group) return what;
  const isDate = group.type === "date" || group.type === "datetime";
  return `${what} by ${widget.type === "line" || isDate ? `month, ${group.label.toLowerCase()}` : group.label.toLowerCase()}`;
}

/** What stops a chart from being drawn, in words */
export function problem(widget: Widget, source: AnySource | null) {
  if (!source) return "This record type was deleted.";
  const has = (id?: string) => source.fields.some((f) => f.id === id);
  if (widget.measure !== "count" && !has(widget.field))
    return "The number this chart used was deleted.";
  if (
    widget.type !== "number" &&
    widget.type !== "list" &&
    !groupsFor(source, widget.type).some((f) => f.id === widget.group)
  )
    return "The field that split this chart was deleted.";
  return null;
}

export function rowsOf(widget: Widget, source: AnySource) {
  const filters = widget.filters.filter((f) =>
    source.fields.some((x) => x.id === f.field),
  );
  return source.rows.filter((r) =>
    matchesFilters(r, (row, field) => source.get(row, field), filters),
  );
}

export function measure(widget: Widget, source: AnySource, rows: unknown[]) {
  const { field } = widget;
  if (widget.measure === "count" || !field) return rows.length;
  const found = rows
    .map((r) => source.get(r, field))
    .filter((v) => v !== undefined && v !== null && v !== "")
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const sum = found.reduce((n, v) => n + v, 0);
  return widget.measure === "sum" ? sum : found.length ? sum / found.length : 0;
}

export function formatter(
  widget: Widget,
  source: AnySource,
  short = false,
  currency: CrmState["settings"]["currency"] = "USD",
) {
  const field = source.fields.find((f) => f.id === widget.field);
  if (widget.measure !== "count" && field?.type === "money") {
    return short
      ? (n: number) => formatMoneyShort(n, currency)
      : (n: number) => formatMoney(n, currency);
  }
  if (widget.measure !== "count" && field?.type === "percent") {
    return (n: number) =>
      `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
  }
  return (n: number) =>
    n.toLocaleString("en-US", {
      maximumFractionDigits: widget.measure === "avg" ? 1 : 0,
    });
}

const NONE = "";
const MONTHS = 24;

const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-US", {
    month: "short",
    year: "numeric",
  });
};

function monthsBetween(first: string, last: string) {
  const [y, m] = first.split("-").map(Number);
  const keys: string[] = [];
  for (let i = 0; keys.at(-1) !== last && i < 1200; i++) {
    const d = new Date(y, m - 1 + i, 1);
    keys.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    );
  }
  return keys;
}

/** Splits the rows by the group field and measures each part */
export function slicesOf(
  widget: Widget,
  source: AnySource,
  max: number,
  state?: CrmState,
): Slice[] {
  const group = source.fields.find((f) => f.id === widget.group);
  if (!group) return [];
  const isDate = group.type === "date" || group.type === "datetime";
  const parts = new Map<string, unknown[]>();
  for (const row of rowsOf(widget, source)) {
    const value = source.get(row, group.id);
    if (group.type === "multiselect" && Array.isArray(value)) {
      if (!value.length) {
        parts.set(NONE, [...(parts.get(NONE) ?? []), row]);
      } else {
        for (const item of value) {
          const k = String(item).trim();
          parts.set(k, [...(parts.get(k) ?? []), row]);
        }
      }
      continue;
    }
    const key =
      group.type === "yesno"
        ? String(Boolean(value))
        : isDate
          ? String(value ?? "").slice(0, 7)
          : String(value ?? "").trim();
    parts.set(key, [...(parts.get(key) ?? []), row]);
  }
  const slice = (key: string, label: string, rows = parts.get(key) ?? []) => ({
    key,
    label,
    value: measure(widget, source, rows),
  });

  if (isDate) {
    // A month without records is a zero, not a gap. Records without a date have no place here.
    const keys = [...parts.keys()].filter(Boolean).sort();
    if (!keys.length) return [];
    return monthsBetween(keys[0], keys[keys.length - 1])
      .slice(-MONTHS)
      .map((k) => slice(k, monthLabel(k)));
  }

  const label = (key: string) =>
    key === NONE
      ? `No ${group.label.toLowerCase()}`
      : group.type === "yesno"
        ? key === "true"
          ? "Yes"
          : "No"
        : formatValue(group, key, state);
  const choices =
    group.type === "choice" || group.type === "multiselect"
      ? choicesOf(group)
      : [];
  const listed = choices.map((c) => c.value);
  const others = [...parts.keys()].filter((k) => !listed.includes(k));
  const all = [
    // Choices keep their own order, such as the steps of a pipeline
    ...listed.filter((k) => widget.type === "bar" || parts.has(k)),
    ...others,
  ].map((k) => slice(k, label(k)));
  if (group.type !== "choice" || all.length > max)
    all.sort((a, b) => b.value - a.value);
  if (all.length <= max) return all;
  const small = all.slice(max - 1);
  return [
    ...all.slice(0, max - 1),
    {
      ...slice(
        "rest",
        "Other",
        small.flatMap((s) => parts.get(s.key) ?? []),
      ),
      rest: true,
    },
  ];
}

/* ----------------------------------------------------------------- Starter */

const BLANK: Omit<Widget, "id"> = {
  type: "bar",
  title: "",
  scope: "deals",
  measure: "count",
  filters: [],
  wide: false,
};

export const newWidget = (values: Partial<Widget> = {}): Widget => ({
  ...BLANK,
  id: uid("chart"),
  ...values,
});

/** Gives a workspace its first dashboard, built from the industry's own records */
export function withDashboard(s: CrmState, config: Names): CrmState {
  if (s.dashboards) return s;
  const widgets: Partial<Widget>[] = [
    { type: "number", measure: "sum", field: "value" },
    { type: "number", measure: "avg", field: "value" },
    { type: "number", scope: COMPANIES },
    {
      type: "number",
      title: "Without an owner",
      filters: [{ field: "owner", op: "empty", value: "" }],
    },
    { type: "bar", measure: "sum", field: "value", group: "stage" },
    { type: "donut", group: "source" },
  ];
  for (const object of s.objects
    .filter((o) => o.id !== COMPANIES)
    .slice(0, 2)) {
    const source = objectSource(s, config, object);
    const money = object.fields.find((f) => f.type === "money");
    if (source.boardField)
      widgets.push({
        type: "bar",
        scope: object.id,
        group: source.boardField.id,
        ...(money ? { measure: "sum", field: money.id } : {}),
      });
  }
  widgets.push(
    {
      type: "list",
      scope: COMPANIES,
      measure: "sum",
      field: "$total",
    },
    { type: "list", measure: "sum", field: "value" },
  );
  const dashboard: Dashboard = {
    id: "dash-0",
    name: "Sales",
    widgets: widgets.map((w, i) => newWidget({ ...w, id: `chart-${i}` })),
  };
  return { ...s, dashboards: [dashboard] };
}

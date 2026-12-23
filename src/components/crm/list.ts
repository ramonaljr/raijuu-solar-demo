import type {
  FieldDef,
  FieldType,
  FieldValue,
  Filter,
  FilterOp,
  Sort,
} from "./types";

/* Filtering and sorting, shared by people and every other kind of record. */

const OP_LABEL: Record<FilterOp, string> = {
  is: "is",
  isNot: "is not",
  contains: "contains",
  more: "is more than",
  less: "is less than",
  empty: "is empty",
  filled: "is filled in",
};

export const opLabel = (op: FilterOp, type: FieldType) =>
  type === "date" && op === "more"
    ? "is after"
    : type === "date" && op === "less"
      ? "is before"
      : OP_LABEL[op];

export function opsFor(type: FieldType): FilterOp[] {
  if (type === "yesno") return ["is"];
  if (type === "choice") return ["is", "isNot", "empty", "filled"];
  if (type === "text") return ["contains", "is", "isNot", "empty", "filled"];
  return ["more", "less", "is", "empty", "filled"];
}

const isEmpty = (v: FieldValue) => v === undefined || v === null || v === "";

export function matches(value: FieldValue, { op, value: want }: Filter) {
  if (op === "empty") return isEmpty(value);
  if (op === "filled") return !isEmpty(value);
  // A half-written filter should not hide everything
  if (want === "") return true;
  if (typeof value === "boolean" || want === "true" || want === "false")
    return Boolean(value) === (want === "true");
  if (op === "more" || op === "less") {
    if (isEmpty(value)) return false;
    const [a, b] =
      typeof value === "number" ? [value, Number(want)] : [String(value), want];
    return op === "more" ? a > b : a < b;
  }
  const a = String(value ?? "").toLowerCase();
  const b = want.toLowerCase();
  if (op === "contains") return a.includes(b);
  return (a === b) === (op === "is");
}

export function applyList<T>(
  rows: T[],
  get: (row: T, field: string) => FieldValue,
  {
    query,
    filters,
    sort,
    show,
    rank,
  }: {
    query: string;
    filters: Filter[];
    sort: Sort | null;
    /** All of a row's text, for the search box */
    show: (row: T) => string;
    /** What to sort by, e.g. a stage's position instead of its id */
    rank: (row: T, field: string) => FieldValue;
  },
): T[] {
  const q = query.trim().toLowerCase();
  const kept = rows.filter(
    (r) =>
      (!q || show(r).toLowerCase().includes(q)) &&
      filters.every((f) => matches(get(r, f.field), f)),
  );
  if (!sort) return kept;
  const way = sort.desc ? -1 : 1;
  return kept.sort((x, y) => {
    const a = rank(x, sort.field);
    const b = rank(y, sort.field);
    // Blanks stay last in both directions
    if (isEmpty(a) || isEmpty(b))
      return Number(isEmpty(a)) - Number(isEmpty(b));
    if (typeof a === "string" && typeof b === "string")
      return a.localeCompare(b, "en", { numeric: true }) * way;
    return (Number(a) - Number(b)) * way;
  });
}

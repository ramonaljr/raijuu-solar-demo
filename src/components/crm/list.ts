import type {
  FieldType,
  FieldValue,
  Filter,
  FilterGroup,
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
  (type === "date" || type === "datetime") && op === "more"
    ? "is after"
    : (type === "date" || type === "datetime") && op === "less"
      ? "is before"
      : OP_LABEL[op];

export function opsFor(type: FieldType): FilterOp[] {
  if (type === "yesno") return ["is"];
  if (type === "choice" || type === "relation")
    return ["is", "isNot", "empty", "filled"];
  if (type === "multiselect")
    return ["contains", "is", "isNot", "empty", "filled"];
  if (
    type === "text" ||
    type === "email" ||
    type === "phone" ||
    type === "url"
  )
    return ["contains", "is", "isNot", "empty", "filled"];
  return ["more", "less", "is", "empty", "filled"];
}

export const isEmpty = (v: FieldValue) =>
  v === undefined ||
  v === null ||
  v === "" ||
  (Array.isArray(v) && v.length === 0);

const toList = (v: FieldValue): string[] =>
  Array.isArray(v)
    ? v.map((x) => String(x))
    : isEmpty(v)
      ? []
      : [String(v)];

export function matches(value: FieldValue, { op, value: want }: Filter): boolean {
  if (op === "empty") return isEmpty(value);
  if (op === "filled") return !isEmpty(value);
  // A half-written filter should not hide everything
  if (want === "") return true;
  if (typeof value === "boolean" || want === "true" || want === "false")
    return Boolean(value) === (want === "true");

  if (Array.isArray(value)) {
    const lower = value.map((x) => String(x).toLowerCase());
    const b = want.toLowerCase();
    if (op === "contains") return lower.some((x) => x.includes(b));
    if (op === "is") return lower.includes(b);
    if (op === "isNot") return !lower.includes(b);
    return false;
  }

  if (op === "more" || op === "less") {
    if (isEmpty(value)) return false;
    const asNum =
      typeof value === "number"
        ? value
        : /^-?\d+(\.\d+)?$/.test(String(value).trim())
          ? Number(value)
          : NaN;
    const wantNum = Number(want);
    if (Number.isFinite(asNum) && Number.isFinite(wantNum) && want.trim() !== "") {
      return op === "more" ? asNum > wantNum : asNum < wantNum;
    }
    const a = String(value);
    return op === "more" ? a > want : a < want;
  }

  const a = toList(value).join(", ").toLowerCase();
  const b = want.toLowerCase();
  if (op === "contains") return a.includes(b);
  return (a === b) === (op === "is");
}

/** Evaluates flat filters and optional nested AND/OR filter groups against a row. */
export function matchesFilters<T>(
  row: T,
  get: (row: T, field: string) => FieldValue,
  filters: Filter[],
  filterLogic: "and" | "or" = "and",
  filterGroups?: FilterGroup[],
): boolean {
  const flatOk =
    filters.length === 0
      ? true
      : filterLogic === "or"
        ? filters.some((f) => matches(get(row, f.field), f))
        : filters.every((f) => matches(get(row, f.field), f));

  if (!filterGroups?.length) return flatOk;

  const groupResults = filterGroups.map((g) => {
    if (!g.filters.length) return true;
    return g.logic === "or"
      ? g.filters.some((f) => matches(get(row, f.field), f))
      : g.filters.every((f) => matches(get(row, f.field), f));
  });

  const groupsOk =
    filterLogic === "or"
      ? groupResults.some(Boolean)
      : groupResults.every(Boolean);

  if (filters.length === 0) return groupsOk;
  return filterLogic === "or" ? flatOk || groupsOk : flatOk && groupsOk;
}

export function applyList<T>(
  rows: T[],
  get: (row: T, field: string) => FieldValue,
  {
    query,
    filters,
    filterLogic,
    filterGroups,
    sort,
    show,
    rank,
  }: {
    query: string;
    filters: Filter[];
    filterLogic?: "and" | "or";
    filterGroups?: FilterGroup[];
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
      matchesFilters(r, get, filters, filterLogic, filterGroups),
  );
  if (!sort) return kept;
  const way = sort.desc ? -1 : 1;
  return kept.sort((x, y) => {
    const a = rank(x, sort.field);
    const b = rank(y, sort.field);
    // Blanks stay last in both directions
    if (isEmpty(a) || isEmpty(b))
      return Number(isEmpty(a)) - Number(isEmpty(b));
    if (Array.isArray(a) || Array.isArray(b)) {
      return (
        toList(a)
          .join(", ")
          .localeCompare(toList(b).join(", "), "en", { numeric: true }) * way
      );
    }
    if (typeof a === "string" && typeof b === "string")
      return a.localeCompare(b, "en", { numeric: true }) * way;
    return (Number(a) - Number(b)) * way;
  });
}

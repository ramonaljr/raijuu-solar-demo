import type {
  FieldDef,
  FieldType,
  FieldValue,
  Filter,
  FilterOp,
  Sort,
} from "./types";

/* Filtering, sorting and CSV, shared by people and every other kind of record. */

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

/* --------------------------------------------------------------------- CSV */

function cell(text: string) {
  // Spreadsheets run cells that start with these as formulas
  const safe = /^(=|@|\t|[+-](?![\d(.\s]))/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export const toCsv = (rows: string[][]) =>
  rows.map((r) => r.map(cell).join(",")).join("\r\n");

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        value += '"';
        i++;
      } else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(value);
      value = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else value += c;
  }
  if (value || row.length) rows.push([...row, value]);
  return rows.filter((r) => r.some((v) => v.trim()));
}

/** Matches CSV headings to fields by name. Headings without a match become new text fields. */
export function mapHeadings(headings: string[], fields: FieldDef[]) {
  const added: FieldDef[] = [];
  const columns = headings.map((h, i) => {
    const label = h.trim();
    if (!label) return null;
    const known = [...fields, ...added].find(
      (f) => f.label.toLowerCase() === label.toLowerCase(),
    );
    if (known) return known;
    const field: FieldDef = {
      id: `csv-${Date.now().toString(36)}-${i}`,
      label,
      type: "text",
    };
    added.push(field);
    return field;
  });
  return { columns, added };
}

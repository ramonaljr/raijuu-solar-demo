import { choicesOf, formatValue, parseValue } from "./store";
import type { CrmState, FieldDef, FieldValue, FieldValues } from "./types";

/** The last column of an export. It lets an edited file update the same records. */
export const RECORD_ID = "CRM record ID";

/** Plain numbers and dates open correctly in a spreadsheet */
export const cellText = (
  field: FieldDef,
  value: FieldValue,
  state?: CrmState,
) =>
  field.type === "choice" ||
  field.type === "yesno" ||
  field.type === "multiselect" ||
  field.type === "relation"
    ? formatValue(field, value, state)
    : Array.isArray(value)
      ? value.join(", ")
      : String(value ?? "");

function cell(text: string) {
  // Spreadsheets run cells that start with these as formulas
  const safe = /^(=|@|\t|[+-](?![\d(.\s]))/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export const toCsv = (rows: string[][]) =>
  rows.map((r) => r.map(cell).join(",")).join("\r\n");

/** Excel's older CSV format is not UTF-8, which would garble every accent */
function decode(bytes: ArrayBuffer) {
  const [a, b] = new Uint8Array(bytes);
  if (a === 0xff && b === 0xfe)
    return new TextDecoder("utf-16le").decode(bytes);
  if (a === 0xfe && b === 0xff)
    return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Excel writes semicolons where the comma is the decimal sign */
function separatorOf(text: string) {
  const [line] = text
    .replace(/"[^"]*"/g, "")
    .trimStart()
    .split(/[\r\n]/, 1);
  const count = (mark: string) => line.split(mark).length;
  return [",", ";", "\t"].reduce((best, mark) =>
    count(mark) > count(best) ? mark : best,
  );
}

export function readCsv(bytes: ArrayBuffer) {
  const src = decode(bytes);
  const separator = separatorOf(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        value += '"';
        i++;
      } else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"' && !value.trim()) {
      // A quote further on is only text, e.g. 5" pipe
      quoted = true;
      value = "";
    } else if (c === separator) {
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
  return { separator, rows: rows.filter((r) => r.some((v) => v.trim())) };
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

const DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

/** Rewrites the numbers and dates of one column the way parseValue reads them */
function tidy(field: FieldDef, cells: string[], separator: string) {
  // The mark that cell() puts in front of a formula
  const texts = cells.map((t) => t.trim().replace(/^'(?=[=@+-])/, ""));
  const european = separator === ";";
  if (
    european &&
    (field.type === "money" ||
      field.type === "number" ||
      field.type === "percent")
  )
    return texts.map((t) => {
      const n = t.replace(/[\p{Sc}%\s]/gu, "");
      return /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(n)
        ? n.replaceAll(".", "").replace(",", ".")
        : t;
    });
  if (field.type !== "date") return texts;
  // 3/4/2027 can be read two ways, so the whole column decides
  const dates = texts.map((t) => DATE.exec(t));
  const over12 = (part: number) => dates.some((d) => d && Number(d[part]) > 12);
  if (!over12(1) && !(european && !over12(2))) return texts;
  return texts.map((t, i) => {
    const [, day, month, year] = dates[i] ?? [];
    return year && Number(month) <= 12
      ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
      : t;
  });
}

/** Turns the rows into values, and lists what could not be read */
export function readRows(
  rows: string[][],
  columns: (FieldDef | null)[],
  separator: string,
) {
  const lines: FieldValues[] = rows.map(() => ({}));
  const unread: { field: FieldDef; text: string }[] = [];
  columns.forEach((field, c) => {
    if (!field) return;
    const cells = rows.map((r) => r[c] ?? "");
    tidy(field, cells, separator).forEach((text, r) => {
      const value = parseValue(field, text);
      if (value !== undefined) lines[r][field.id] = value;
      else if (text) unread.push({ field, text });
    });
  });
  return { lines, unread };
}

/** The values that differ from what a record has now */
export const changesIn = (
  values: FieldValues,
  fields: FieldDef[],
  now: (field: string) => FieldValue,
): FieldValues =>
  Object.fromEntries(
    Object.entries(values).filter(([id, value]) => {
      const field = fields.find((f) => f.id === id);
      const old = now(id);
      if (Array.isArray(old) || Array.isArray(value)) {
        return JSON.stringify(old ?? []) !== JSON.stringify(value ?? []);
      }
      // Two people can share a name, and a file only has the name
      return field && choicesOf(field).length
        ? formatValue(field, old) !== formatValue(field, value)
        : old !== value;
    }),
  );

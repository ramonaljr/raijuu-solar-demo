import type { CSSProperties } from "react";

/** in = the customer, out = your team, auto = automatic reply, system = log line */
export type MessageRole = "in" | "out" | "auto" | "system";

export interface CrmDealMessage {
  id: string;
  role: MessageRole;
  text: string;
  time: string;
}

export type FieldType =
  "text" | "number" | "money" | "date" | "choice" | "yesno";

/** Dates are stored as YYYY-MM-DD. */
export type FieldValue = string | number | boolean | null | undefined;

export interface FieldDef {
  id: string;
  label: string;
  type: FieldType;
  /** For "choice" fields people can edit */
  options?: string[];
  /** For built-in choices, where the stored value is not the label */
  choices?: { value: string; label: string }[];
  /** Offered while typing, for text fields such as the owner */
  suggest?: string[];
  /** Worked out from other records, so nobody can type in it */
  computed?: boolean;
}

export type FieldValues = Record<string, FieldValue>;

export interface LogEntry {
  id: string;
  text: string;
  at: number;
}

/** One lead in the shape every CRM screen reads. */
export interface CrmDeal {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  /** What they want, e.g. "Balayage & Gloss" */
  title: string;
  value: number;
  score: number;
  stage: string;
  owner: string;
  source: string;
  age: string;
  /** Booked time, as text */
  slot?: string;
  live?: boolean;
  /** Industry fields and any the visitor added, by field id */
  values: FieldValues;
  messages: CrmDealMessage[];
  /** Set for records made in this browser. Sample leads only have `age`. */
  createdAt?: number;
  notes?: LogEntry[];
  log?: LogEntry[];
}

/** A kind of record besides people, e.g. "Treatment plans". The first field is its title. */
export interface ObjectDef {
  id: string;
  label: string;
  single: string;
  fields: FieldDef[];
}

export interface ObjectRecord {
  id: string;
  object: string;
  /** The person it belongs to */
  dealId?: string;
  values: FieldValues;
}

/** What the CRM knows about an attached file. The file itself is in the FileStore. */
export interface CrmFile {
  id: string;
  /** The person or record it is attached to */
  owner: string;
  name: string;
  type: string;
  size: number;
  at: number;
}

export interface Task {
  id: string;
  title: string;
  due?: string;
  done: boolean;
  dealId?: string;
}

export type FilterOp =
  "is" | "isNot" | "contains" | "more" | "less" | "empty" | "filled";

export interface Filter {
  field: string;
  op: FilterOp;
  value: string;
}

export interface Sort {
  field: string;
  desc: boolean;
}

export interface ListSettings {
  mode: "board" | "table";
  filters: Filter[];
  sort: Sort | null;
  /** Hidden rather than shown, so new fields appear on their own */
  hidden: string[];
}

export interface SavedView extends ListSettings {
  id: string;
  /** "deals" or an object id */
  scope: string;
  name: string;
}

export type RuleTrigger =
  { type: "created" } | { type: "stage"; stage: string };

export type RuleAction =
  | { type: "task"; title: string; days: number }
  | { type: "message"; text: string }
  | { type: "owner"; owner: string }
  | { type: "stage"; stage: string };

export type WaitUnit = "minutes" | "hours" | "days";

/** One line of an automation. "check" stops the rest when the person does not match. */
export type RuleStep =
  | RuleAction
  | { type: "wait"; amount: number; unit: WaitUnit }
  | { type: "check"; filter: Filter };

export interface Rule {
  id: string;
  on: boolean;
  when: RuleTrigger;
  if?: Filter;
  steps: RuleStep[];
  runs: number;
}

/** An automation that is paused for one person */
export interface Wait {
  id: string;
  rule: string;
  dealId: string;
  /** What is left to do, as it was when the wait began */
  steps: RuleStep[];
  until: number;
}

export type WidgetType = "number" | "bar" | "donut" | "line" | "list";

/** One chart on a dashboard */
export interface Widget {
  id: string;
  type: WidgetType;
  /** Left empty, the chart names itself */
  title: string;
  /** "deals" or an object id */
  scope: string;
  measure: "count" | "sum" | "avg";
  /** The number to add up or average */
  field?: string;
  /** The field that splits the chart into bars, slices or months */
  group?: string;
  filters: Filter[];
  wide: boolean;
}

export interface Dashboard {
  id: string;
  name: string;
  widgets: Widget[];
}

/** Everything the CRM saves. */
export interface CrmState {
  version: 2;
  deals: CrmDeal[];
  /** What the form last sent for each lead, so edits and deletes are not undone */
  seen: Record<string, string>;
  stages: CrmStageConfig[];
  fields: FieldDef[];
  objects: ObjectDef[];
  records: ObjectRecord[];
  tasks: Task[];
  views: SavedView[];
  rules: Rule[];
  waits: Wait[];
  files: CrmFile[];
  /** Missing until the starter dashboard is made */
  dashboards?: Dashboard[];
}

export interface CrmStageConfig {
  id: string;
  label: string;
  /** Chance of closing, 0 to 1. Used for the weighted total. */
  odds: number;
}

export interface CrmTheme {
  bg: string;
  card: string;
  ink: string;
  muted: string;
  line: string;
  /** Four tile colours, each with the text colour that reads on it */
  a: [string, string];
  b: [string, string];
  dark: [string, string];
  hi: [string, string];
  /** Chart line, dark enough to read on a card */
  chart: string;
  radius: number;
  pill: number;
  headingFont: string;
}

export interface CrmConfig<L extends { id: string }> {
  brand: string;
  greetingName: string;
  /** e.g. "patient", "client" */
  person: string;
  people: string;
  /** e.g. "Case value" */
  valueLabel: string;
  stages: CrmStageConfig[];
  theme: CrmTheme;
  /** Sample monthly totals, oldest first, 12 values */
  monthly: number[];
  monthlyTarget: number;
  steps: { title: string; detail: string }[];
  /** Things a customer might text, with the automatic answer */
  asks: { text: string; reply: (deal: CrmDeal) => string }[];
  /** Industry fields on every person */
  fields: FieldDef[];
  objects: ObjectDef[];
  /** Sample records. `person` is matched to a sample lead by name. */
  records: () => { object: string; person?: string; values: FieldValues }[];
  /** Extra company fields for this industry, and sample companies. `people` are sample leads, by name. */
  companies: {
    fields: FieldDef[];
    records: () => { name: string; people?: string[]; values: FieldValues }[];
  };
  rules: Omit<Rule, "id" | "on" | "runs">[];
  toDeal: (lead: L) => CrmDeal;
  /** Builds the nth sample lead, in the first stage */
  sample: (n: number, id: string) => L;
}

export interface CrmProps<L extends { id: string }> {
  leads: L[];
  focusedLeadId?: string | null;
  onOpenFunnel: () => void;
}

export function themeVars(t: CrmTheme): CSSProperties {
  return {
    "--c-bg": t.bg,
    "--c-card": t.card,
    "--c-ink": t.ink,
    "--c-muted": t.muted,
    "--c-line": t.line,
    "--c-a": t.a[0],
    "--c-a-ink": t.a[1],
    "--c-b": t.b[0],
    "--c-b-ink": t.b[1],
    "--c-dark": t.dark[0],
    "--c-dark-ink": t.dark[1],
    "--c-hi": t.hi[0],
    "--c-hi-ink": t.hi[1],
    "--c-chart": t.chart,
    "--c-r": `${t.radius}px`,
    "--c-p": `${t.pill}px`,
    "--c-head": t.headingFont,
  } as CSSProperties;
}

export const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export const cap = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

export const usdShort = (n: number) =>
  n >= 1_000_000
    ? `$${(n / 1_000_000).toFixed(1)}M`
    : n >= 10_000
      ? `$${Math.round(n / 1000)}k`
      : usd(n);

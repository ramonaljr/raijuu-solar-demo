import type { CSSProperties } from "react";

/** in = the customer, out = your team, auto = automatic reply, system = log line */
export type MessageRole = "in" | "out" | "auto" | "system";

export type MessageChannel = "sms" | "email" | "call" | "internal";

export interface CrmDealMessage {
  id: string;
  role: MessageRole;
  text: string;
  time: string;
  channel?: MessageChannel;
  attachments?: string[];
}

export interface MessageTemplate {
  id: string;
  name: string;
  channel: MessageChannel;
  body: string;
}

export type FieldType =
  | "text"
  | "number"
  | "money"
  | "percent"
  | "date"
  | "datetime"
  | "choice"
  | "multiselect"
  | "yesno"
  | "email"
  | "phone"
  | "url"
  | "relation"
  | "formula";

/** Dates are stored as YYYY-MM-DD, datetimes as YYYY-MM-DDTHH:mm (or ISO). */
export type FieldValue = string | number | boolean | string[] | null | undefined;

export interface FieldDef {
  id: string;
  label: string;
  type: FieldType;
  /** For "choice" and "multiselect" fields people can edit */
  options?: string[];
  /** For built-in choices, where the stored value is not the label */
  choices?: { value: string; label: string }[];
  /** Offered while typing, for text fields such as the owner */
  suggest?: string[];
  /** Worked out from other records, so nobody can type in it */
  computed?: boolean;
  /** For "relation" fields: target object id (or "deals") */
  targetObject?: string;
  /** For "relation" fields: whether multiple records can be linked */
  multi?: boolean;
  /** For "formula" fields: live evaluator */
  formula?: (row: FieldValues, state: CrmState, deal?: CrmDeal) => FieldValue;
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
  /** Set when moved into a won or lost stage; cleared on reopen */
  closedAt?: number;
  /** Recorded when moved into a lost stage; cleared on win/reopen */
  lostReason?: string;
  /** Optional multi-company links */
  companyIds?: string[];
  /** Optional tags */
  tags?: string[];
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
  /** Explicit relation links keyed by field id */
  relations?: Record<string, string | string[]>;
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
  category?: "Before" | "After" | "Document" | "Contract" | "Other";
}

export interface Task {
  id: string;
  title: string;
  due?: string;
  done: boolean;
  dealId?: string;
}

export interface TrashItem {
  id: string;
  kind: "deal" | "record" | "task";
  label: string;
  deletedAt: number;
  data: CrmDeal | ObjectRecord | Task;
  /** Associated items moved with a soft-deleted deal or record */
  related?: {
    tasks?: Task[];
    files?: CrmFile[];
  };
}

export interface CalendarEvent {
  id: string;
  title: string;
  /** ISO date or datetime string */
  start: string;
  /** ISO date or datetime string */
  end: string;
  dealId?: string;
  recordId?: string;
  objectId?: string;
  resource?: string;
  status?: "confirmed" | "tentative" | "cancelled";
  notes?: string;
  /** True when derived live from a deal slot or object date field */
  projected?: boolean;
}

export type FilterOp =
  | "is"
  | "isNot"
  | "contains"
  | "more"
  | "less"
  | "empty"
  | "filled";

export interface Filter {
  field: string;
  op: FilterOp;
  value: string;
}

export interface FilterGroup {
  id?: string;
  logic: "and" | "or";
  filters: Filter[];
}

export interface Sort {
  field: string;
  desc: boolean;
}

export interface ListSettings {
  mode: "board" | "table";
  filters: Filter[];
  filterLogic?: "and" | "or";
  filterGroups?: FilterGroup[];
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
  | { type: "created" }
  | { type: "stage"; stage: string }
  | { type: "fieldChanged"; field: string }
  | { type: "objectCreated"; object: string }
  | { type: "objectUpdated"; object: string; field?: string; value?: string }
  | { type: "dateDue"; scope: string; dateField: string; offsetDays: number }
  | { type: "webhook" };

export type RuleAction =
  | { type: "task"; title: string; days: number }
  | { type: "message"; text: string; channel?: MessageChannel }
  | { type: "owner"; owner: string }
  | { type: "stage"; stage: string }
  | { type: "setField"; field: string; value: string }
  | { type: "createRecord"; object: string; values: FieldValues }
  | {
      type: "updateRecord";
      object: string;
      matchField?: string;
      values: FieldValues;
    }
  | { type: "webhook"; url: string; event: string };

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

export interface RuleRunLog {
  id: string;
  ruleId: string;
  at: number;
  targetName: string;
  summary: string;
  status: "ok" | "skipped" | "queued" | "error";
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

export type CurrencyCode = "USD" | "PHP" | "EUR" | "GBP";
export type WorkspaceMode = "sandbox" | "supabase" | "twenty" | "ghl";

export interface WorkspaceSettings {
  currency: CurrencyCode;
  monthlyTarget: number;
  mode: WorkspaceMode;
}

export interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
}

export interface ConnectionConfig {
  supabase?: {
    url?: string;
    anonKey?: string;
    enabled?: boolean;
  };
  twenty?: {
    url?: string;
    workspaceId?: string;
    enabled?: boolean;
  };
  ghl?: {
    locationId?: string;
    pipelineId?: string;
    stageIds?: Record<string, string>;
    enabled?: boolean;
  };
  webhooks: WebhookEndpoint[];
  emailSms?: {
    provider?: "resend" | "twilio" | "ghl" | "sandbox";
    fromEmail?: string;
    fromPhone?: string;
    enabled?: boolean;
  };
  stripePaymentUrl?: string;
}

export interface PendingWebhook {
  logId: string;
  url: string;
  event: string;
  payload: unknown;
}

export interface ActionSheetResult {
  title?: string;
  content: string;
}

export type ActionRunResult =
  | CrmState
  | { state: CrmState; sheet?: ActionSheetResult };

export interface RecordActionDef {
  id: string;
  label: string;
  objectId: string;
  icon?: string;
  run: (record: ObjectRecord, state: CrmState) => ActionRunResult;
}

export interface DealActionDef {
  id: string;
  label: string;
  icon?: string;
  run: (deal: CrmDeal, state: CrmState) => ActionRunResult;
}

export interface OverviewExtraDef {
  id: string;
  label: string;
  value: (state: CrmState) => string;
  detail?: (state: CrmState) => string;
  tone?: "default" | "accent" | "positive" | "warning";
  action?: {
    label: string;
    run: (state: CrmState) => { title: string; content: string };
  };
}

export interface CalendarResourceConfig {
  label: string;
  field?: string;
  objectId?: string;
  options: string[];
}

/** Everything the CRM saves. */
export interface CrmState {
  version: 3;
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
  /** Soft-deleted deals, records, and tasks */
  trash: TrashItem[];
  /** Saved calendar events */
  events: CalendarEvent[];
  /** Reusable SMS/email/call/internal templates */
  templates: MessageTemplate[];
  /** Execution logs for automations */
  ruleLogs: RuleRunLog[];
  /** Workspace preferences (currency, monthly target, backend mode) */
  settings: WorkspaceSettings;
  /** External connector configuration (non-secret metadata only) */
  connections: ConnectionConfig;
  /** Outbound webhooks queued by rule steps, flushed by useCrm */
  pendingWebhooks?: PendingWebhook[];
  /** Deduplication keys for executed dateDue rules */
  dateRuleHistory?: Record<string, string>;
}

export type StageKind = "open" | "won" | "lost";

export interface CrmStageConfig {
  id: string;
  label: string;
  /** Chance of closing, 0 to 1. Used for the weighted total. */
  odds: number;
  /** Stage outcome used for close timestamps, lost reasons, and live revenue */
  kind?: StageKind;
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
  records: () => {
    object: string;
    person?: string;
    relations?: Record<string, string | string[]>;
    values: FieldValues;
  }[];
  /** Extra company fields for this industry, and sample companies. `people` are sample leads, by name. */
  companies: {
    fields: FieldDef[];
    records: () => { name: string; people?: string[]; values: FieldValues }[];
  };
  rules: Omit<Rule, "id" | "on" | "runs">[];
  toDeal: (lead: L) => CrmDeal;
  /** Builds the nth sample lead, in the first stage */
  sample: (n: number, id: string) => L;
  /** Optional v3 industry extension hooks */
  basePath?: string;
  currency?: CurrencyCode;
  templates?: Omit<MessageTemplate, "id">[];
  calendarResource?: CalendarResourceConfig;
  savedViews?: Omit<SavedView, "id">[];
  events?: Omit<CalendarEvent, "id">[];
  recordActions?: RecordActionDef[];
  dealActions?: DealActionDef[];
  overviewExtras?: OverviewExtraDef[];
  /**
   * Optional funnel hook invoked when a lead is ingested or updated from the
   * funnel form. Allows each industry CRM to populate custom deal `values`,
   * create/update a deterministic `CalendarEvent`, upsert linked custom object
   * records, and seed initial tasks idempotently.
   */
  onFunnelLead?: (
    lead: L,
    deal: CrmDeal,
    state: CrmState,
  ) => {
    values?: FieldValues;
    event?: Omit<CalendarEvent, "id"> & { id?: string };
    records?: Array<{
      id?: string;
      object: string;
      values: FieldValues;
      relations?: Record<string, string | string[]>;
    }>;
    tasks?: Array<{ id?: string; title: string; due?: string }>;
  } | void;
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

const CURRENCY_SYMBOL: Record<CurrencyCode, string> = {
  USD: "$",
  PHP: "₱",
  EUR: "€",
  GBP: "£",
};

const CURRENCY_LOCALE: Record<CurrencyCode, string> = {
  USD: "en-US",
  PHP: "en-PH",
  EUR: "de-DE",
  GBP: "en-GB",
};

export function formatMoney(n: number, currency: CurrencyCode = "USD"): string {
  const safe = Number.isFinite(n) ? n : 0;
  const sym = CURRENCY_SYMBOL[currency] ?? "$";
  const locale = CURRENCY_LOCALE[currency] ?? "en-US";
  const sign = safe < 0 ? "-" : "";
  return `${sign}${sym}${Math.round(Math.abs(safe)).toLocaleString(locale)}`;
}

export function formatMoneyShort(
  n: number,
  currency: CurrencyCode = "USD",
): string {
  const safe = Number.isFinite(n) ? n : 0;
  const abs = Math.abs(safe);
  const sym = CURRENCY_SYMBOL[currency] ?? "$";
  const sign = safe < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}${sym}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${sign}${sym}${Math.round(abs / 1000)}k`;
  return formatMoney(safe, currency);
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

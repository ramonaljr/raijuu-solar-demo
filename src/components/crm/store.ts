import { browserFiles, type FileStore } from "./files";
import { matches } from "./list";
import {
  usd,
  type CrmConfig,
  type CrmDeal,
  type CrmFile,
  type CrmState,
  type FieldDef,
  type FieldValue,
  type FieldValues,
  type MessageRole,
  type ObjectDef,
  type ObjectRecord,
  type RuleAction,
  type RuleStep,
  type RuleTrigger,
  type Task,
  type WaitUnit,
} from "./types";

/*
 * Every change to the CRM is a plain function from one state to the next.
 * Screens never edit state directly, so undo, saving and automations work the
 * same way wherever a change comes from.
 */

export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Local date as YYYY-MM-DD, `offset` days from today */
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const clock = () =>
  new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

export function ago(at: number) {
  const min = Math.floor((Date.now() - at) / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  if (min < 1440) return `${Math.floor(min / 60)}h ago`;
  return `${Math.floor(min / 1440)}d ago`;
}

/* ------------------------------------------------------------------ Fields */

/** The columns every person has, in every industry */
export function dealFields(
  state: CrmState,
  config: { valueLabel: string },
): FieldDef[] {
  return [
    { id: "name", label: "Name", type: "text" },
    { id: "title", label: "Interested in", type: "text" },
    {
      id: "stage",
      label: "Stage",
      type: "choice",
      choices: state.stages.map((s) => ({ value: s.id, label: s.label })),
    },
    { id: "value", label: config.valueLabel, type: "money" },
    { id: "score", label: "Score", type: "number" },
    ...state.fields,
    {
      id: "owner",
      label: "Owner",
      type: "text",
      suggest: [...new Set(state.deals.map((d) => d.owner).filter(Boolean))],
    },
    { id: "slot", label: "Time", type: "text" },
    {
      id: "company",
      label: "Company",
      type: "text",
      suggest: companies(state).map((c) => String(c.values.name ?? "")),
    },
    { id: "email", label: "Email", type: "text" },
    { id: "phone", label: "Phone", type: "text" },
    { id: "source", label: "Source", type: "text" },
  ];
}

const OWN_KEYS = [
  "name",
  "title",
  "stage",
  "value",
  "score",
  "owner",
  "slot",
  "company",
  "email",
  "phone",
  "source",
] as const;
type OwnKey = (typeof OWN_KEYS)[number];
const isOwn = (id: string): id is OwnKey =>
  (OWN_KEYS as readonly string[]).includes(id);

export const dealValue = (deal: CrmDeal, field: string): FieldValue =>
  isOwn(field) ? deal[field] : deal.values[field];

export const choicesOf = (field: FieldDef) =>
  field.choices ?? (field.options ?? []).map((o) => ({ value: o, label: o }));

export function formatValue(field: FieldDef, value: FieldValue): string {
  if (value === undefined || value === null || value === "") return "";
  switch (field.type) {
    case "money":
      return usd(Number(value));
    case "number":
      return Number(value).toLocaleString("en-US");
    case "yesno":
      return value ? "Yes" : "No";
    case "choice":
      return (
        choicesOf(field).find((c) => c.value === value)?.label ?? String(value)
      );
    case "date": {
      const d = new Date(`${value}T00:00:00`);
      return Number.isNaN(d.getTime())
        ? String(value)
        : d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
    }
    default:
      return String(value);
  }
}

/** Turns typed or imported text into what the field stores */
export function parseValue(field: FieldDef, text: string): FieldValue {
  const t = text.trim();
  if (!t) return undefined;
  switch (field.type) {
    case "money":
    case "number": {
      const n = Number(t.replace(/[\p{Sc},\s]/gu, ""));
      return Number.isFinite(n) ? n : undefined;
    }
    case "yesno":
      return /^(yes|true|1|y)$/i.test(t)
        ? true
        : /^(no|false|0|n)$/i.test(t)
          ? false
          : undefined;
    case "choice":
      return (
        choicesOf(field).find(
          (c) => c.value === t || c.label.toLowerCase() === t.toLowerCase(),
        )?.value ?? (field.choices ? undefined : t)
      );
    case "date": {
      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
      const d = new Date(t);
      if (Number.isNaN(d.getTime())) return undefined;
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
    default:
      return t;
  }
}

/* ------------------------------------------------------------------ People */

const stageName = (s: CrmState, id: string) =>
  s.stages.find((x) => x.id === id)?.label ?? id;

function patchDeal(
  s: CrmState,
  id: string,
  change: (deal: CrmDeal) => CrmDeal,
  log?: string,
): CrmState {
  return {
    ...s,
    deals: s.deals.map((d) => {
      if (d.id !== id) return d;
      const next = change(d);
      return log
        ? {
            ...next,
            log: [
              { id: uid("log"), text: log, at: Date.now() },
              ...(next.log ?? []),
            ],
          }
        : next;
    }),
  };
}

export function setDealValue(
  s: CrmState,
  id: string,
  field: FieldDef,
  value: FieldValue,
): CrmState {
  const deal = s.deals.find((d) => d.id === id);
  if (!deal || dealValue(deal, field.id) === value) return s;
  if (field.id === "stage") return moveDeal(s, id, String(value ?? ""));
  // A person always needs a name, and totals need numbers
  if (field.id === "name" && !value) return s;
  const next =
    field.id === "value" || field.id === "score"
      ? Number(value ?? 0)
      : field.id === "title" || field.id === "owner" || field.id === "source"
        ? String(value ?? "")
        : value;
  const shown = formatValue(field, next);
  return patchDeal(
    s,
    id,
    (d) =>
      isOwn(field.id)
        ? { ...d, [field.id]: next }
        : { ...d, values: { ...d.values, [field.id]: next } },
    shown ? `${field.label} set to ${shown}` : `${field.label} cleared`,
  );
}

export function addDeal(
  s: CrmState,
  deal: CrmDeal,
  { rules = true } = {},
): CrmState {
  const known = s.stages.some((x) => x.id === deal.stage);
  const next: CrmDeal = {
    ...deal,
    stage: known ? deal.stage : s.stages[0].id,
    createdAt: deal.createdAt ?? (deal.live ? Date.now() : undefined),
    log: [{ id: uid("log"), text: "Added", at: Date.now() }],
  };
  const added = { ...s, deals: [next, ...s.deals] };
  return rules ? runRules(added, next.id, { type: "created" }) : added;
}

/** A person added by hand or from a file */
export function newDeal(s: CrmState, values: FieldValues): CrmDeal {
  const text = (id: string) => (values[id] ? String(values[id]) : undefined);
  return {
    id: uid("deal"),
    name: text("name") ?? text("email") ?? text("phone") ?? "No name",
    title: text("title") ?? "",
    value: Number(values.value ?? 0),
    score: Number(values.score ?? 50),
    stage: text("stage") ?? s.stages[0].id,
    owner: text("owner") ?? "",
    source: text("source") ?? "Added by hand",
    company: text("company"),
    email: text("email"),
    phone: text("phone"),
    slot: text("slot"),
    age: "Just now",
    createdAt: Date.now(),
    values: Object.fromEntries(
      Object.entries(values).filter(([id]) => !isOwn(id)),
    ),
    messages: [],
  };
}

/** The person a line in a file is about, for files that have no record ID */
export function matchDeal(deals: CrmDeal[], values: FieldValues) {
  const plain = (v: FieldValue) =>
    String(v ?? "")
      .trim()
      .toLowerCase();
  const digits = (v: FieldValue) => String(v ?? "").replace(/\D/g, "");
  const name = plain(values.name);
  const email = plain(values.email);
  const phone = digits(values.phone);
  if (!name) return undefined;
  // Families share an email or a phone, so the name has to match as well
  const named = deals.filter((d) => plain(d.name) === name);
  const alone = named.filter((d) => !(email && d.email) && !(phone && d.phone));
  return (
    named.find((d) => email && plain(d.email) === email) ??
    named.find((d) => phone && digits(d.phone) === phone) ??
    (alone.length === 1 ? alone[0] : undefined)
  );
}

/** Changes a person from a file. Automations stay quiet, as they do for new ones. */
export const updateDeal = (
  s: CrmState,
  id: string,
  values: FieldValues,
): CrmState => {
  const pick = (own: boolean) =>
    Object.fromEntries(
      Object.entries(values).filter(([field]) => isOwn(field) === own),
    );
  return patchDeal(
    s,
    id,
    (d) => ({ ...d, ...pick(true), values: { ...d.values, ...pick(false) } }),
    "Updated from a file",
  );
};

export function moveDeal(
  s: CrmState,
  id: string,
  stage: string,
  ran = new Set<string>(),
): CrmState {
  const deal = s.deals.find((d) => d.id === id);
  if (!deal || deal.stage === stage || !s.stages.some((x) => x.id === stage))
    return s;
  const moved = patchDeal(
    s,
    id,
    (d) => ({ ...d, stage }),
    `Moved from ${stageName(s, deal.stage)} to ${stageName(s, stage)}`,
  );
  return runRules(moved, id, { type: "stage", stage }, ran);
}

export function removeDeals(s: CrmState, ids: string[]): CrmState {
  const gone = new Set(ids);
  return {
    ...s,
    deals: s.deals.filter((d) => !gone.has(d.id)),
    tasks: s.tasks.filter((t) => !t.dealId || !gone.has(t.dealId)),
    // Records such as an order are kept. They only lose the link.
    records: s.records.map((r) =>
      r.dealId && gone.has(r.dealId) ? { ...r, dealId: undefined } : r,
    ),
    waits: s.waits.filter((w) => !gone.has(w.dealId)),
    files: s.files.filter((f) => !gone.has(f.owner)),
  };
}

export const say = (
  s: CrmState,
  id: string,
  role: MessageRole,
  text: string,
): CrmState =>
  patchDeal(s, id, (d) => ({
    ...d,
    messages: [...d.messages, { id: uid("msg"), role, text, time: clock() }],
  }));

export const addNote = (s: CrmState, id: string, text: string): CrmState =>
  patchDeal(s, id, (d) => ({
    ...d,
    notes: [{ id: uid("note"), text, at: Date.now() }, ...(d.notes ?? [])],
  }));

export const removeNote = (s: CrmState, id: string, note: string): CrmState =>
  patchDeal(s, id, (d) => ({
    ...d,
    notes: d.notes?.filter((n) => n.id !== note),
  }));

/* ------------------------------------------------------------------- Tasks */

export const addTask = (
  s: CrmState,
  task: Pick<Task, "title" | "due" | "dealId">,
): CrmState => ({
  ...s,
  tasks: [{ id: uid("task"), done: false, ...task }, ...s.tasks],
});

export const setTask = (
  s: CrmState,
  id: string,
  change: Partial<Task>,
): CrmState => ({
  ...s,
  tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...change } : t)),
});

export const removeTask = (s: CrmState, id: string): CrmState => ({
  ...s,
  tasks: s.tasks.filter((t) => t.id !== id),
});

/* ----------------------------------------------------------------- Records */

export const addRecord = (s: CrmState, record: ObjectRecord): CrmState => ({
  ...s,
  records: [record, ...s.records],
});

export const setRecord = (
  s: CrmState,
  id: string,
  change: (r: ObjectRecord) => ObjectRecord,
): CrmState => ({
  ...s,
  records: s.records.map((r) => (r.id === id ? change(r) : r)),
});

export function removeRecords(s: CrmState, ids: string[]): CrmState {
  const gone = new Set(ids);
  const names = new Set(
    companies(s)
      .filter((c) => gone.has(c.id))
      .map((c) => companyKey(c.values.name)),
  );
  return {
    ...s,
    records: s.records.filter((r) => !gone.has(r.id)),
    files: s.files.filter((f) => !gone.has(f.owner)),
    // Without this, the company would come straight back from its people
    deals: names.size
      ? s.deals.map((d) =>
          names.has(companyKey(d.company)) ? { ...d, company: undefined } : d,
        )
      : s.deals,
  };
}

/* --------------------------------------------------------------- Companies */

/*
 * A company is a record like any other. People point to it by name, because
 * forms and CSV files only know the name.
 */
export const COMPANIES = "companies";

export const companyKey = (name: FieldValue) =>
  String(name ?? "")
    .trim()
    .toLowerCase();

export const companies = (s: CrmState) =>
  s.records.filter((r) => r.object === COMPANIES);

export const findCompany = (s: CrmState, name: FieldValue) =>
  companyKey(name)
    ? companies(s).find((c) => companyKey(c.values.name) === companyKey(name))
    : undefined;

const companyObject = (extra: FieldDef[]): ObjectDef => ({
  id: COMPANIES,
  label: "Companies",
  single: "Company",
  fields: [
    { id: "name", label: "Company name", type: "text" },
    {
      id: "status",
      label: "Status",
      type: "choice",
      options: ["Prospect", "Active", "Partner", "Past"],
    },
    { id: "industry", label: "Industry", type: "text" },
    ...extra,
    { id: "website", label: "Website", type: "text" },
    { id: "phone", label: "Phone", type: "text" },
    { id: "city", label: "City", type: "text" },
  ],
});

/** A new company starts at the first status */
export function companyStart(object: ObjectDef): FieldValues {
  const status = object.fields.find((f) => f.type === "choice");
  return status ? { [status.id]: status.options?.[0] } : {};
}

/** Makes a record for every company that is only a name on a person so far */
export function linkCompanies(s: CrmState): CrmState {
  const object = s.objects.find((o) => o.id === COMPANIES);
  if (!object) return s;
  const known = new Set(companies(s).map((c) => companyKey(c.values.name)));
  const made: ObjectRecord[] = [];
  for (const { company } of s.deals) {
    const key = companyKey(company);
    if (!key || known.has(key)) continue;
    known.add(key);
    made.push({
      id: uid("co"),
      object: COMPANIES,
      values: {
        name: company?.trim(),
        ...companyStart(object),
      },
    });
  }
  return made.length ? { ...s, records: [...made, ...s.records] } : s;
}

/** Renames a company everywhere. Refuses a blank name or one that is taken. */
export function renameCompany(
  s: CrmState,
  id: string,
  value: FieldValue,
): CrmState {
  const name = String(value ?? "").trim();
  const old = s.records.find((r) => r.id === id);
  const taken = findCompany(s, name);
  if (!old || !name || (taken && taken.id !== id)) return s;
  const key = companyKey(old.values.name);
  return {
    ...setRecord(s, id, (r) => ({ ...r, values: { ...r.values, name } })),
    deals: s.deals.map((d) =>
      companyKey(d.company) === key ? { ...d, company: name } : d,
    ),
  };
}

/** Adds the Companies screen and its samples to a workspace that has none */
export function addCompanies<L extends { id: string }>(
  s: CrmState,
  config: CrmConfig<L>,
): CrmState {
  if (s.objects.some((o) => o.id === COMPANIES)) return s;
  let deals = s.deals;
  const records = config.companies.records().map((c, i): ObjectRecord => {
    deals = deals.map((d) =>
      !d.company && !d.live && c.people?.includes(d.name)
        ? { ...d, company: c.name }
        : d,
    );
    return {
      id: `co-${i}`,
      object: COMPANIES,
      values: { name: c.name, ...c.values },
    };
  });
  return {
    ...s,
    deals,
    objects: [...s.objects, companyObject(config.companies.fields)],
    records: [...s.records, ...records],
  };
}

/* ------------------------------------------------------------------- Files */

export const addFiles = (s: CrmState, files: CrmFile[]): CrmState => ({
  ...s,
  files: [...files, ...s.files],
});

export const removeFile = (s: CrmState, id: string): CrmState => ({
  ...s,
  files: s.files.filter((f) => f.id !== id),
});

/* ----------------------------------------------------------- Customization */

export function addObject(s: CrmState, id: string, label: string): CrmState {
  return {
    ...s,
    objects: [
      ...s.objects,
      {
        id,
        label,
        single: label
          .replace(/ies$/i, "y")
          .replace(/(x|ss|ch|sh)es$/i, "$1")
          .replace(/([^s])s$/i, "$1"),
        fields: [
          { id: "name", label: "Name", type: "text" },
          {
            id: "status",
            label: "Status",
            type: "choice",
            options: ["New", "In progress", "Done"],
          },
        ],
      },
    ],
  };
}

export function removeObject(s: CrmState, id: string): CrmState {
  const gone = s.records.filter((r) => r.object === id).map((r) => r.id);
  return {
    ...removeRecords(s, gone),
    objects: s.objects.filter((o) => o.id !== id),
    views: s.views.filter((v) => v.scope !== id),
  };
}

/** Changes the field list of people ("deals") or of one object */
export function setFields(
  s: CrmState,
  scope: string,
  change: (fields: FieldDef[]) => FieldDef[],
): CrmState {
  return scope === "deals"
    ? { ...s, fields: change(s.fields) }
    : {
        ...s,
        objects: s.objects.map((o) =>
          o.id === scope ? { ...o, fields: change(o.fields) } : o,
        ),
      };
}

export function removeField(s: CrmState, scope: string, id: string): CrmState {
  const drop = <T extends { values: Record<string, FieldValue> }>(
    row: T,
  ): T => {
    const { [id]: _gone, ...values } = row.values;
    return { ...row, values };
  };
  const next = setFields(s, scope, (fields) =>
    fields.filter((f) => f.id !== id),
  );
  const uses = (x: RuleStep) => x.type === "check" && x.filter.field === id;
  return {
    ...next,
    deals: scope === "deals" ? next.deals.map(drop) : next.deals,
    records: next.records.map((r) => (r.object === scope ? drop(r) : r)),
    views: next.views.map((v) =>
      v.scope === scope
        ? {
            ...v,
            filters: v.filters.filter((f) => f.field !== id),
            sort: v.sort?.field === id ? null : v.sort,
          }
        : v,
    ),
    rules:
      scope === "deals"
        ? next.rules.map((r) =>
            r.if?.field === id || r.steps.some(uses)
              ? {
                  ...r,
                  on: false,
                  if: r.if?.field === id ? undefined : r.if,
                  steps: r.steps.filter((x) => !uses(x)),
                }
              : r,
          )
        : next.rules,
    waits:
      scope === "deals"
        ? next.waits.filter((w) => !w.steps.some(uses))
        : next.waits,
  };
}

/** People in the removed stage go to the one before it, or after it if it was first. */
export function removeStage(s: CrmState, id: string): CrmState {
  const at = s.stages.findIndex((x) => x.id === id);
  const to = s.stages[at - 1] ?? s.stages[at + 1];
  if (at < 0 || !to) return s;
  const stays = (x: RuleStep) => x.type !== "stage" || x.stage !== id;
  return {
    ...s,
    stages: s.stages.filter((x) => x.id !== id),
    deals: s.deals.map((d) => (d.stage === id ? { ...d, stage: to.id } : d)),
    rules: s.rules
      .filter((r) => !(r.when.type === "stage" && r.when.stage === id))
      .map((r) => ({ ...r, steps: r.steps.filter(stays) }))
      .filter((r) => r.steps.some(isAction)),
    waits: s.waits.map((w) => ({ ...w, steps: w.steps.filter(stays) })),
  };
}

export function shiftStage(s: CrmState, id: string, by: number): CrmState {
  const from = s.stages.findIndex((x) => x.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= s.stages.length) return s;
  const stages = [...s.stages];
  [stages[from], stages[to]] = [stages[to], stages[from]];
  return { ...s, stages };
}

/* ------------------------------------------------------------- Automations */

export const isAction = (step: RuleStep): step is RuleAction =>
  step.type !== "wait" && step.type !== "check";

const UNIT: Record<WaitUnit, number> = {
  minutes: 60_000,
  hours: 3_600_000,
  days: 86_400_000,
};

const fill = (text: string, deal: CrmDeal) =>
  text
    .replaceAll("{name}", deal.name.split(" ")[0])
    .replaceAll("{interest}", deal.title);

/** Runs every rule that fits. `ran` stops two rules from triggering each other forever. */
export function runRules(
  s: CrmState,
  dealId: string,
  trigger: RuleTrigger,
  ran = new Set<string>(),
): CrmState {
  let next = s;
  for (const { id } of s.rules) {
    const rule = next.rules.find((r) => r.id === id);
    const deal = next.deals.find((d) => d.id === dealId);
    if (!rule?.on || !deal || ran.has(id)) continue;
    if (rule.when.type !== trigger.type) continue;
    if (
      rule.when.type === "stage" &&
      trigger.type === "stage" &&
      rule.when.stage !== trigger.stage
    )
      continue;
    if (rule.if && !matches(dealValue(deal, rule.if.field), rule.if)) continue;

    ran.add(id);
    next = {
      ...next,
      rules: next.rules.map((r) =>
        r.id === id ? { ...r, runs: r.runs + 1 } : r,
      ),
    };
    next = runSteps(next, dealId, id, rule.steps, ran);
  }
  return next;
}

/** Works through the steps in order, until one waits or a check fails. */
function runSteps(
  s: CrmState,
  dealId: string,
  rule: string,
  steps: RuleStep[],
  ran: Set<string>,
): CrmState {
  let next = s;
  for (const [i, step] of steps.entries()) {
    const deal = next.deals.find((d) => d.id === dealId);
    if (!deal) return next;
    if (step.type === "wait")
      return {
        ...next,
        waits: [
          ...next.waits,
          {
            id: uid("wait"),
            rule,
            dealId,
            steps: steps.slice(i + 1),
            until: Date.now() + step.amount * UNIT[step.unit],
          },
        ],
      };
    if (step.type === "check") {
      if (matches(dealValue(deal, step.filter.field), step.filter)) continue;
      return patchDeal(
        next,
        dealId,
        (d) => d,
        "Automation stopped, because its condition was not met",
      );
    }
    next = act(next, deal, step, ran);
  }
  return next;
}

/** Carries on every automation whose wait is over */
export function resumeWaits(s: CrmState, now = Date.now()): CrmState {
  const due = s.waits.filter((w) => w.until <= now);
  if (!due.length) return s;
  let next: CrmState = { ...s, waits: s.waits.filter((w) => w.until > now) };
  for (const w of due.sort((a, b) => a.until - b.until))
    if (next.rules.some((r) => r.id === w.rule && r.on))
      next = runSteps(next, w.dealId, w.rule, w.steps, new Set([w.rule]));
  return next;
}

/** Ends one wait early */
export const skipWait = (s: CrmState, id: string): CrmState =>
  resumeWaits(
    { ...s, waits: s.waits.map((w) => (w.id === id ? { ...w, until: 0 } : w)) },
    0,
  );

/** Turning an automation off also drops the people who were waiting in it */
export const switchRule = (s: CrmState, id: string): CrmState => ({
  ...s,
  rules: s.rules.map((r) => (r.id === id ? { ...r, on: !r.on } : r)),
  waits: s.waits.filter((w) => w.rule !== id),
});

export const removeRule = (s: CrmState, id: string): CrmState => ({
  ...s,
  rules: s.rules.filter((r) => r.id !== id),
  waits: s.waits.filter((w) => w.rule !== id),
});

function act(
  s: CrmState,
  deal: CrmDeal,
  then: RuleAction,
  ran: Set<string>,
): CrmState {
  switch (then.type) {
    case "task": {
      const title = fill(then.title, deal);
      return patchDeal(
        addTask(s, { title, due: day(then.days), dealId: deal.id }),
        deal.id,
        (d) => d,
        `Automation added the task "${title}"`,
      );
    }
    case "message":
      return patchDeal(
        say(s, deal.id, "auto", fill(then.text, deal)),
        deal.id,
        (d) => d,
        "Automation sent a message",
      );
    case "owner":
      return patchDeal(
        s,
        deal.id,
        (d) => ({ ...d, owner: then.owner }),
        `Automation assigned ${then.owner}`,
      );
    case "stage":
      return moveDeal(s, deal.id, then.stage, ran);
  }
}

/* ------------------------------------------------------- Start and form sync */

/** What the form knows about a lead. Ids and times are left out because they can differ on each load. */
const snapshot = (d: CrmDeal) =>
  JSON.stringify({
    ...Object.fromEntries(OWN_KEYS.map((k) => [k, d[k] ?? null])),
    values: d.values,
    messages: d.messages.map((m) => [m.role, m.text]),
  });

/** Copies in new leads from the form, then applies what the form changed since, such as a booked time. */
export function ingest(s: CrmState, incoming: CrmDeal[]): CrmState {
  let next = s;
  // Oldest first, so the newest ends up on top
  for (const deal of [...incoming].reverse()) {
    const now = snapshot(deal);
    const before = next.seen[deal.id];
    if (before === now) continue;
    next = { ...next, seen: { ...next.seen, [deal.id]: now } };
    if (before === undefined) {
      if (!deal.live) {
        next = addDeal(next, deal, { rules: false });
        continue;
      }
      // Someone who booked in the form still passes through the first stage, so
      // the automations for both stages run
      const first = next.stages[0].id;
      next = addDeal(next, { ...deal, stage: first });
      // An automation may have moved them already, and that move should stay
      if (next.deals.find((d) => d.id === deal.id)?.stage === first)
        next = moveDeal(next, deal.id, deal.stage);
      continue;
    }
    if (!next.deals.some((d) => d.id === deal.id)) continue;

    const old = JSON.parse(before);
    const changed = OWN_KEYS.filter(
      (k) => k !== "stage" && (deal[k] ?? null) !== old[k],
    );
    const values = Object.fromEntries(
      Object.entries(deal.values).filter(([k, v]) => v !== old.values[k]),
    );
    next = patchDeal(next, deal.id, (d) => ({
      ...d,
      ...Object.fromEntries(changed.map((k) => [k, deal[k]])),
      values: { ...d.values, ...values },
      messages: [
        ...d.messages,
        ...deal.messages
          .slice(old.messages.length)
          .map((m) => ({ ...m, id: uid("msg") })),
      ],
    }));
    if (deal.stage !== old.stage) next = moveDeal(next, deal.id, deal.stage);
  }
  return next;
}

const waiting = (d: CrmDeal) => d.messages.at(-1)?.role === "in";

/** The sample workspace a first-time visitor sees */
export function createState<L extends { id: string }>(
  config: CrmConfig<L>,
  leads: CrmDeal[],
): CrmState {
  const samples = leads.filter((d) => !d.live);
  const byName = new Map(samples.map((d) => [d.name, d.id]));
  return {
    version: 2,
    waits: [],
    files: [],
    deals: samples,
    seen: Object.fromEntries(samples.map((d) => [d.id, snapshot(d)])),
    stages: config.stages,
    fields: config.fields,
    objects: config.objects,
    records: config.records().map((r, i) => ({
      id: `rec-${i}`,
      object: r.object,
      dealId: r.person ? byName.get(r.person) : undefined,
      values: r.values,
    })),
    tasks: [...samples]
      .sort(
        (a, b) => Number(waiting(b)) - Number(waiting(a)) || b.score - a.score,
      )
      .slice(0, 6)
      .map((d, i) => ({
        id: `task-${i}`,
        title: waiting(d)
          ? `Reply to ${d.name}`
          : d.slot
            ? `Prepare for ${d.name}`
            : `Follow up with ${d.name}`,
        due: day(i < 4 ? 0 : i - 3),
        done: false,
        dealId: d.id,
      })),
    views: [],
    rules: config.rules.map((r, i) => ({
      ...r,
      id: `rule-${i}`,
      on: true,
      runs: 0,
    })),
  };
}

/* ----------------------------------------------------------------- Storage */

/** Where the CRM keeps its data. Swap this for an API client to use a real backend. */
export interface CrmStorage {
  files: FileStore;
  load: () => Promise<CrmState | null>;
  save: (state: CrmState) => Promise<void>;
  clear: () => Promise<void>;
}

const LISTS = [
  "deals",
  "stages",
  "fields",
  "objects",
  "records",
  "tasks",
  "views",
  "rules",
  "waits",
  "files",
] as const;

/** Version 1 had one action per automation, and no files */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function upgrade(s: any) {
  if (s?.version !== 1 || !Array.isArray(s.rules)) return s;
  return {
    ...s,
    version: 2,
    waits: [],
    files: [],
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rules: s.rules.map(({ then, ...rule }: any) => ({
      ...rule,
      steps: [then],
    })),
  };
}

export function readState(text: string | null): CrmState | null {
  if (!text) return null;
  try {
    const s = upgrade(JSON.parse(text));
    const ok =
      s?.version === 2 &&
      s.seen &&
      LISTS.every((k) => Array.isArray(s[k])) &&
      s.stages.length > 0;
    return ok ? s : null;
  } catch {
    return null;
  }
}

// Kept for this visit when the browser refuses to store anything
const unsaved = new Map<string, CrmState>();

export const browserStorage = (key: string): CrmStorage => ({
  files: browserFiles(key),
  load: async () => {
    const held = unsaved.get(key);
    if (held) return held;
    try {
      return readState(window.localStorage.getItem(key));
    } catch {
      return null;
    }
  },
  save: async (state) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
      unsaved.delete(key);
    } catch (error) {
      unsaved.set(key, state);
      throw error;
    }
  },
  clear: async () => {
    unsaved.delete(key);
    window.localStorage.removeItem(key);
  },
});

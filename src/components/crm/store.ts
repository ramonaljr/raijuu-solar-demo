import { browserFiles, type FileStore } from "./files";
import { matches } from "./list";
import {
  formatMoney,
  type CalendarEvent,
  type ConnectionConfig,
  type CrmConfig,
  type CrmDeal,
  type CrmFile,
  type CrmStageConfig,
  type CrmState,
  type CurrencyCode,
  type FieldDef,
  type FieldValue,
  type FieldValues,
  type MessageChannel,
  type MessageRole,
  type MessageTemplate,
  type ObjectDef,
  type ObjectRecord,
  type RuleAction,
  type RuleRunLog,
  type RuleStep,
  type RuleTrigger,
  type StageKind,
  type Task,
  type TrashItem,
  type WaitUnit,
  type WorkspaceSettings,
} from "./types";

/*
 * Every change to the CRM is a plain function from one state to the next.
 * Screens never edit state directly, so undo, saving and automations work the
 * same way wherever a change comes from.
 */

const MAX_RULE_LOGS = 200;

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  currency: "USD",
  monthlyTarget: 50_000,
  mode: "sandbox",
};

export const DEFAULT_CONNECTIONS: ConnectionConfig = {
  webhooks: [],
};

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

export const stageKind = (stage?: CrmStageConfig): StageKind =>
  stage?.kind ?? "open";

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
    { id: "email", label: "Email", type: "email" },
    { id: "phone", label: "Phone", type: "phone" },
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

const EXTRA_OWN_KEYS = ["closedAt", "lostReason", "companyIds", "tags"] as const;
const isExtraOwn = (id: string) =>
  (EXTRA_OWN_KEYS as readonly string[]).includes(id);

export const dealValue = (deal: CrmDeal, field: string): FieldValue => {
  if (isOwn(field)) return deal[field];
  if (field === "closedAt") return deal.closedAt;
  if (field === "lostReason") return deal.lostReason;
  if (field === "companyIds") return deal.companyIds;
  if (field === "tags") return deal.tags;
  return deal.values[field];
};

export const choicesOf = (field: FieldDef) =>
  field.choices ?? (field.options ?? []).map((o) => ({ value: o, label: o }));

function lookupRelationLabel(
  id: string,
  targetObject: string | undefined,
  state?: CrmState,
): string {
  if (!state) return id;
  if (targetObject === "deals") {
    return state.deals.find((d) => d.id === id)?.name ?? id;
  }
  const rec = state.records.find(
    (r) => r.id === id && (!targetObject || r.object === targetObject),
  );
  if (!rec) return id;
  const obj = state.objects.find((o) => o.id === rec.object);
  const firstKey = obj?.fields[0]?.id ?? "name";
  const val = rec.values[firstKey] ?? rec.values.name;
  return val ? String(val) : id;
}

export function formatValue(
  field: FieldDef,
  value: FieldValue,
  state?: CrmState,
  currency?: CurrencyCode,
): string {
  if (value === undefined || value === null || value === "") return "";
  if (Array.isArray(value) && value.length === 0) return "";
  const cur = currency ?? state?.settings?.currency ?? "USD";
  switch (field.type) {
    case "money":
      return formatMoney(Number(value), cur);
    case "percent": {
      const n = Number(value);
      return Number.isFinite(n)
        ? `${Number.isInteger(n) ? n : n.toFixed(1)}%`
        : String(value);
    }
    case "number":
      return Number(value).toLocaleString("en-US");
    case "yesno":
      return value ? "Yes" : "No";
    case "choice":
      return (
        choicesOf(field).find((c) => c.value === value)?.label ?? String(value)
      );
    case "multiselect": {
      const items = Array.isArray(value)
        ? value
        : String(value)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      const choices = choicesOf(field);
      return items
        .map((v) => choices.find((c) => c.value === v)?.label ?? v)
        .join(", ");
    }
    case "relation": {
      const ids = Array.isArray(value) ? value : [String(value)];
      return ids
        .filter(Boolean)
        .map((id) => lookupRelationLabel(id, field.targetObject, state))
        .join(", ");
    }
    case "date": {
      const raw = String(value);
      const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
      return Number.isNaN(d.getTime())
        ? raw
        : d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
    }
    case "datetime": {
      const raw = String(value);
      const d = new Date(raw);
      return Number.isNaN(d.getTime())
        ? raw
        : d.toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
          });
    }
    case "formula":
      return Array.isArray(value)
        ? value.join(", ")
        : typeof value === "boolean"
          ? value
            ? "Yes"
            : "No"
          : String(value);
    case "email":
    case "phone":
    case "url":
    default:
      return Array.isArray(value) ? value.join(", ") : String(value);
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
    case "percent": {
      const n = Number(t.replace(/[%,\s]/g, ""));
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
    case "multiselect": {
      const choices = choicesOf(field);
      const items = t
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .map(
          (part) =>
            choices.find(
              (c) =>
                c.value === part || c.label.toLowerCase() === part.toLowerCase(),
            )?.value ?? part,
        );
      return items.length ? [...new Set(items)] : undefined;
    }
    case "relation": {
      if (field.multi) {
        const ids = t
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
        return ids.length ? [...new Set(ids)] : undefined;
      }
      return t;
    }
    case "date": {
      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
      const d = new Date(t);
      if (Number.isNaN(d.getTime())) return undefined;
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
    case "datetime": {
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t)) return t;
      const d = new Date(t);
      if (Number.isNaN(d.getTime())) return undefined;
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }
    case "formula":
      return undefined;
    case "email":
    case "phone":
    case "url":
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
  { rules = true }: { rules?: boolean } = {},
): CrmState {
  if (field.type === "formula" || field.computed) return s;
  const deal = s.deals.find((d) => d.id === id);
  if (!deal) return s;
  const prev = dealValue(deal, field.id);
  const same =
    Array.isArray(prev) && Array.isArray(value)
      ? prev.length === value.length && prev.every((v, i) => v === value[i])
      : prev === value;
  if (same) return s;
  if (field.id === "stage") return moveDeal(s, id, String(value ?? ""));
  // A person always needs a name, and totals need numbers
  if (field.id === "name" && !value) return s;
  const next =
    field.id === "value" || field.id === "score"
      ? Number(value ?? 0)
      : field.id === "title" || field.id === "owner" || field.id === "source"
        ? String(value ?? "")
        : value;
  const shown = formatValue(field, next, s);
  const updated = patchDeal(
    s,
    id,
    (d) =>
      isOwn(field.id) || isExtraOwn(field.id)
        ? { ...d, [field.id]: next }
        : { ...d, values: { ...d.values, [field.id]: next } },
    shown ? `${field.label} set to ${shown}` : `${field.label} cleared`,
  );
  return rules
    ? runRules(updated, id, { type: "fieldChanged", field: field.id })
    : updated;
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
    tags: Array.isArray(values.tags) ? values.tags : undefined,
    companyIds: Array.isArray(values.companyIds)
      ? values.companyIds
      : undefined,
    age: "Just now",
    createdAt: Date.now(),
    values: Object.fromEntries(
      Object.entries(values).filter(
        ([id]) => !isOwn(id) && !isExtraOwn(id),
      ),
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
      Object.entries(values).filter(
        ([field]) => (isOwn(field) || isExtraOwn(field)) === own,
      ),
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
  opts?: { lostReason?: string },
): CrmState {
  const deal = s.deals.find((d) => d.id === id);
  const target = s.stages.find((x) => x.id === stage);
  if (!deal || deal.stage === stage || !target) return s;

  const kind = stageKind(target);
  const outcomePatch: Partial<CrmDeal> =
    kind === "won"
      ? { closedAt: Date.now(), lostReason: undefined }
      : kind === "lost"
        ? {
            closedAt: Date.now(),
            lostReason: opts?.lostReason ?? deal.lostReason,
          }
        : { closedAt: undefined, lostReason: undefined };

  const reasonNote =
    kind === "lost" && outcomePatch.lostReason
      ? ` (${outcomePatch.lostReason})`
      : "";

  const moved = patchDeal(
    s,
    id,
    (d) => ({ ...d, stage, ...outcomePatch }),
    `Moved from ${stageName(s, deal.stage)} to ${stageName(s, stage)}${reasonNote}`,
  );
  return runRules(moved, id, { type: "stage", stage }, ran);
}

/** Bulk-updates a single field across multiple deals. */
export function bulkUpdateDeals(
  s: CrmState,
  ids: string[],
  field: FieldDef | string,
  value: FieldValue,
): CrmState {
  if (!ids.length) return s;
  const def: FieldDef =
    typeof field === "string"
      ? (dealFields(s, { valueLabel: "Value" }).find((f) => f.id === field) ?? {
          id: field,
          label: field,
          type: "text",
        })
      : field;
  let next = s;
  for (const id of ids) {
    next = setDealValue(next, id, def, value);
  }
  return next;
}

/** Soft-deletes deals into trash by default; pass `{ permanent: true }` to skip trash. */
export function removeDeals(
  s: CrmState,
  ids: string[],
  opts?: { permanent?: boolean },
): CrmState {
  if (!ids.length) return s;
  const gone = new Set(ids);
  const trashed: TrashItem[] = opts?.permanent
    ? []
    : s.deals
        .filter((d) => gone.has(d.id))
        .map((d) => ({
          id: uid("trash"),
          kind: "deal",
          label: d.name,
          deletedAt: Date.now(),
          data: d,
          related: {
            tasks: s.tasks.filter((t) => t.dealId === d.id),
            files: s.files.filter((f) => f.owner === d.id),
          },
        }));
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
    trash: [...trashed, ...s.trash],
  };
}

export const say = (
  s: CrmState,
  id: string,
  role: MessageRole,
  text: string,
  opts?: { channel?: MessageChannel; attachments?: string[] },
): CrmState =>
  patchDeal(s, id, (d) => ({
    ...d,
    messages: [
      ...d.messages,
      {
        id: uid("msg"),
        role,
        text,
        time: clock(),
        ...(opts?.channel ? { channel: opts.channel } : {}),
        ...(opts?.attachments?.length ? { attachments: opts.attachments } : {}),
      },
    ],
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

/* ----------------------------------------------------- Duplicate Detection */

export interface DuplicateGroup {
  key: string;
  reason: "email" | "phone" | "name";
  deals: CrmDeal[];
}

const normEmail = (v?: string) => (v ?? "").trim().toLowerCase();
const normPhone = (v?: string) => {
  const d = (v ?? "").replace(/\D/g, "");
  return d.length >= 7 ? d : "";
};
const normName = (v?: string) => (v ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** Finds groups of likely duplicate deals by normalized email, phone digits, or name. */
export function findDuplicates(state: CrmState): DuplicateGroup[] {
  const buckets = new Map<string, { reason: DuplicateGroup["reason"]; deals: CrmDeal[] }>();
  const add = (key: string, reason: DuplicateGroup["reason"], deal: CrmDeal) => {
    const existing = buckets.get(key);
    if (existing) {
      if (!existing.deals.some((d) => d.id === deal.id)) existing.deals.push(deal);
    } else {
      buckets.set(key, { reason, deals: [deal] });
    }
  };

  for (const deal of state.deals) {
    const e = normEmail(deal.email);
    if (e) add(`email:${e}`, "email", deal);
    const p = normPhone(deal.phone);
    if (p) add(`phone:${p}`, "phone", deal);
    const n = normName(deal.name);
    if (n && n !== "no name") add(`name:${n}`, "name", deal);
  }

  const seenPairs = new Set<string>();
  const groups: DuplicateGroup[] = [];
  // Stronger signals first (email > phone > name)
  const order: Record<DuplicateGroup["reason"], number> = {
    email: 0,
    phone: 1,
    name: 2,
  };
  const candidates = [...buckets.entries()]
    .filter(([, b]) => b.deals.length >= 2)
    .sort(([, a], [, b]) => order[a.reason] - order[b.reason]);

  for (const [key, bucket] of candidates) {
    const sig = bucket.deals
      .map((d) => d.id)
      .sort()
      .join("|");
    if (seenPairs.has(sig)) continue;
    seenPairs.add(sig);
    groups.push({ key, reason: bucket.reason, deals: bucket.deals });
  }
  return groups;
}

/** Merges `mergeId` into `keepId`, preserving missing fields and combining history/links. */
export function mergeDeals(
  state: CrmState,
  keepId: string,
  mergeId: string,
): CrmState {
  if (keepId === mergeId) return state;
  const keep = state.deals.find((d) => d.id === keepId);
  const dup = state.deals.find((d) => d.id === mergeId);
  if (!keep || !dup) return state;

  const mergedValues: FieldValues = { ...dup.values };
  for (const [k, v] of Object.entries(keep.values)) {
    if (v !== undefined && v !== null && v !== "") mergedValues[k] = v;
  }

  const msgSeen = new Set(keep.messages.map((m) => m.id));
  const messages = [
    ...keep.messages,
    ...dup.messages.filter((m) => !msgSeen.has(m.id)),
  ];

  const noteSeen = new Set((keep.notes ?? []).map((n) => n.id));
  const notes = [
    ...(keep.notes ?? []),
    ...(dup.notes ?? []).filter((n) => !noteSeen.has(n.id)),
  ].sort((a, b) => b.at - a.at);

  const logSeen = new Set((keep.log ?? []).map((l) => l.id));
  const logs = [
    {
      id: uid("log"),
      text: `Merged duplicate "${dup.name}" into this record`,
      at: Date.now(),
    },
    ...(keep.log ?? []),
    ...(dup.log ?? []).filter((l) => !logSeen.has(l.id)),
  ].sort((a, b) => b.at - a.at);

  const tags = [...new Set([...(keep.tags ?? []), ...(dup.tags ?? [])])];
  const companyIds = [
    ...new Set([...(keep.companyIds ?? []), ...(dup.companyIds ?? [])]),
  ];

  const mergedDeal: CrmDeal = {
    ...keep,
    company: keep.company || dup.company,
    email: keep.email || dup.email,
    phone: keep.phone || dup.phone,
    owner: keep.owner || dup.owner,
    slot: keep.slot || dup.slot,
    title: keep.title || dup.title,
    value: keep.value > 0 ? keep.value : dup.value,
    score: Math.max(keep.score, dup.score),
    closedAt: keep.closedAt ?? dup.closedAt,
    lostReason: keep.lostReason || dup.lostReason,
    ...(tags.length ? { tags } : {}),
    ...(companyIds.length ? { companyIds } : {}),
    values: mergedValues,
    messages,
    notes,
    log: logs,
  };

  return {
    ...state,
    deals: state.deals
      .filter((d) => d.id !== mergeId)
      .map((d) => (d.id === keepId ? mergedDeal : d)),
    tasks: state.tasks.map((t) =>
      t.dealId === mergeId ? { ...t, dealId: keepId } : t,
    ),
    records: state.records.map((r) =>
      r.dealId === mergeId ? { ...r, dealId: keepId } : r,
    ),
    waits: state.waits.map((w) =>
      w.dealId === mergeId ? { ...w, dealId: keepId } : w,
    ),
    files: state.files.map((f) =>
      f.owner === mergeId ? { ...f, owner: keepId } : f,
    ),
    events: state.events.map((e) =>
      e.dealId === mergeId ? { ...e, dealId: keepId } : e,
    ),
  };
}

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

export const removeTask = (
  s: CrmState,
  id: string,
  opts?: { permanent?: boolean },
): CrmState => {
  const target = s.tasks.find((t) => t.id === id);
  if (!target) return s;
  const trashed: TrashItem[] = opts?.permanent
    ? []
    : [
        {
          id: uid("trash"),
          kind: "task",
          label: target.title,
          deletedAt: Date.now(),
          data: target,
        },
      ];
  return {
    ...s,
    tasks: s.tasks.filter((t) => t.id !== id),
    trash: [...trashed, ...s.trash],
  };
};

/* ------------------------------------------------------------------- Trash */

export function restoreTrashItem(s: CrmState, id: string): CrmState {
  const item = s.trash.find((t) => t.id === id);
  if (!item) return s;
  const trash = s.trash.filter((t) => t.id !== id);
  if (item.kind === "deal") {
    const deal = item.data as CrmDeal;
    const exists = s.deals.some((d) => d.id === deal.id);
    const deals = exists ? s.deals : [deal, ...s.deals];
    const relTasks = item.related?.tasks ?? [];
    const relFiles = item.related?.files ?? [];
    const taskIds = new Set(s.tasks.map((t) => t.id));
    const fileIds = new Set(s.files.map((f) => f.id));
    return {
      ...s,
      trash,
      deals,
      tasks: [...relTasks.filter((t) => !taskIds.has(t.id)), ...s.tasks],
      files: [...relFiles.filter((f) => !fileIds.has(f.id)), ...s.files],
    };
  }
  if (item.kind === "record") {
    const record = item.data as ObjectRecord;
    const exists = s.records.some((r) => r.id === record.id);
    const relFiles = item.related?.files ?? [];
    const fileIds = new Set(s.files.map((f) => f.id));
    return {
      ...s,
      trash,
      records: exists ? s.records : [record, ...s.records],
      files: [...relFiles.filter((f) => !fileIds.has(f.id)), ...s.files],
    };
  }
  const task = item.data as Task;
  const exists = s.tasks.some((t) => t.id === task.id);
  return {
    ...s,
    trash,
    tasks: exists ? s.tasks : [task, ...s.tasks],
  };
}

export const removeTrashItem = (s: CrmState, id: string): CrmState => ({
  ...s,
  trash: s.trash.filter((t) => t.id !== id),
});

export const emptyTrash = (s: CrmState): CrmState => ({
  ...s,
  trash: [],
});

/* ----------------------------------------------------------------- Records */

export const addRecord = (
  s: CrmState,
  record: ObjectRecord,
  { rules = true }: { rules?: boolean } = {},
): CrmState => {
  const next = { ...s, records: [record, ...s.records] };
  return rules ? runObjectRules(next, record.object, record.id, "created") : next;
};

export const setRecord = (
  s: CrmState,
  id: string,
  change: (r: ObjectRecord) => ObjectRecord,
  { rules = false, changedField }: { rules?: boolean; changedField?: string } = {},
): CrmState => {
  const prev = s.records.find((r) => r.id === id);
  const next = {
    ...s,
    records: s.records.map((r) => (r.id === id ? change(r) : r)),
  };
  if (!rules || !prev) return next;
  return runObjectRules(next, prev.object, id, "updated", changedField);
};

/** Bulk-updates a field across multiple records of a given object type. */
export function bulkUpdateRecords(
  s: CrmState,
  ids: string[],
  object: string,
  field: FieldDef | string,
  value: FieldValue,
): CrmState {
  if (!ids.length) return s;
  const fieldId = typeof field === "string" ? field : field.id;
  const fieldDef =
    typeof field === "string"
      ? s.objects
          .find((o) => o.id === object)
          ?.fields.find((f) => f.id === fieldId)
      : field;
  const isRelation = fieldDef?.type === "relation";
  const set = new Set(ids);
  let next = s;
  for (const r of s.records) {
    if (r.object !== object || !set.has(r.id)) continue;
    next = setRecord(
      next,
      r.id,
      (cur) => {
        if (fieldId === "$person") {
          return { ...cur, dealId: value ? String(value) : undefined };
        }
        const nextValues = { ...cur.values, [fieldId]: value };
        if (!isRelation) {
          return { ...cur, values: nextValues };
        }
        const nextRelations = { ...(cur.relations ?? {}) };
        const isEmpty =
          value === undefined ||
          value === null ||
          value === "" ||
          (Array.isArray(value) && value.length === 0);
        if (isEmpty) {
          delete nextRelations[fieldId];
        } else if (fieldDef?.multi) {
          nextRelations[fieldId] = Array.isArray(value)
            ? value.map(String)
            : [String(value)];
        } else {
          const single = Array.isArray(value)
            ? String(value[0] ?? "")
            : String(value);
          if (single) nextRelations[fieldId] = single;
          else delete nextRelations[fieldId];
        }
        return { ...cur, values: nextValues, relations: nextRelations };
      },
      { rules: true, changedField: fieldId },
    );
  }
  return next;
}

export function removeRecords(
  s: CrmState,
  ids: string[],
  opts?: { permanent?: boolean },
): CrmState {
  if (!ids.length) return s;
  const gone = new Set(ids);
  const names = new Set(
    companies(s)
      .filter((c) => gone.has(c.id))
      .map((c) => companyKey(c.values.name)),
  );
  const trashed: TrashItem[] = opts?.permanent
    ? []
    : s.records
        .filter((r) => gone.has(r.id))
        .map((r) => {
          const obj = s.objects.find((o) => o.id === r.object);
          const firstField = obj?.fields[0]?.id ?? "name";
          return {
            id: uid("trash"),
            kind: "record",
            label: String(r.values[firstField] ?? r.values.name ?? obj?.single ?? "Record"),
            deletedAt: Date.now(),
            data: r,
            related: {
              files: s.files.filter((f) => f.owner === r.id),
            },
          };
        });
  return {
    ...s,
    records: s.records.filter((r) => !gone.has(r.id)),
    files: s.files.filter((f) => !gone.has(f.owner)),
    trash: [...trashed, ...s.trash],
    // Without this, the company would come straight back from its people
    deals: names.size
      ? s.deals.map((d) =>
          names.has(companyKey(d.company)) ? { ...d, company: undefined } : d,
        )
      : s.deals,
  };
}

/* ---------------------------------------------------------------- Calendar */

export const addEvent = (
  s: CrmState,
  event: Omit<CalendarEvent, "id"> & { id?: string },
): CrmState => ({
  ...s,
  events: [{ ...event, id: event.id ?? uid("evt") }, ...s.events],
});

export const updateEvent = (
  s: CrmState,
  id: string,
  change: Partial<CalendarEvent>,
): CrmState => ({
  ...s,
  events: s.events.map((e) => (e.id === id ? { ...e, ...change } : e)),
});

export const removeEvent = (s: CrmState, id: string): CrmState => ({
  ...s,
  events: s.events.filter((e) => e.id !== id),
});

function toMs(raw: string): number {
  if (!raw) return NaN;
  const iso = raw.length === 10 ? `${raw}T00:00:00` : raw;
  return new Date(iso).getTime();
}

/** Returns existing non-cancelled events that overlap `candidate` (scoped by resource when provided). */
export function detectConflicts(
  events: CalendarEvent[],
  candidate: Pick<CalendarEvent, "start" | "end" | "resource" | "status"> & {
    id?: string;
  },
): CalendarEvent[] {
  if (candidate.status === "cancelled") return [];
  const start = toMs(candidate.start);
  const end = toMs(candidate.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const res = candidate.resource?.trim().toLowerCase();
  return events.filter((e) => {
    if (e.status === "cancelled") return false;
    if (candidate.id && e.id === candidate.id) return false;
    if (res && (e.resource?.trim().toLowerCase() ?? "") !== res) return false;
    const eStart = toMs(e.start);
    const eEnd = toMs(e.end);
    if (!Number.isFinite(eStart) || !Number.isFinite(eEnd)) return false;
    return start < eEnd && eStart < end;
  });
}

function parseSlotRange(slot: string): { start: string; end: string } | null {
  const trimmed = slot.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const startMs = toMs(trimmed);
    if (!Number.isFinite(startMs)) return null;
    const endDate = new Date(startMs + 60 * 60_000);
    return {
      start: trimmed.length === 10 ? `${trimmed}T09:00` : trimmed,
      end: `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}T${String(endDate.getHours()).padStart(2, "0")}:${String(endDate.getMinutes()).padStart(2, "0")}`,
    };
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const end = new Date(parsed.getTime() + 60 * 60_000);
    return { start: fmt(parsed), end: fmt(end) };
  }
  return null;
}

/** Combines saved events with projected events derived from deal slots and custom object date fields. */
export function projectCalendarEvents(
  state: CrmState,
  config?: Pick<CrmConfig<{ id: string }>, "calendarResource">,
): CalendarEvent[] {
  const explicitDealIds = new Set(
    state.events.map((e) => e.dealId).filter(Boolean),
  );
  const explicitRecordKeys = new Set(
    state.events
      .filter((e) => e.recordId)
      .map((e) => `${e.recordId}:${e.start.slice(0, 10)}`),
  );

  const projected: CalendarEvent[] = [];

  for (const deal of state.deals) {
    if (!deal.slot || explicitDealIds.has(deal.id)) continue;
    const range = parseSlotRange(deal.slot);
    if (!range) continue;
    const resField = config?.calendarResource?.field;
    const resFieldDef =
      resField &&
      (!config?.calendarResource?.objectId ||
        config.calendarResource.objectId === "deals")
        ? dealFields(state, { valueLabel: "Value" }).find(
            (f) => f.id === resField,
          )
        : undefined;
    const rawRes = resField ? dealValue(deal, resField) : undefined;
    const resource =
      resField && rawRes !== undefined && rawRes !== null && rawRes !== ""
        ? resFieldDef?.type === "relation"
          ? formatValue(resFieldDef, rawRes, state) || undefined
          : String(rawRes) || undefined
        : undefined;
    projected.push({
      id: `proj-deal-${deal.id}`,
      title: `${deal.name}${deal.title ? ` — ${deal.title}` : ""}`,
      start: range.start,
      end: range.end,
      dealId: deal.id,
      resource,
      status: "confirmed",
      projected: true,
    });
  }

  for (const obj of state.objects) {
    if (obj.id === COMPANIES) continue;
    const dateFields = obj.fields.filter(
      (f) => f.type === "date" || f.type === "datetime",
    );
    if (!dateFields.length) continue;
    const titleField = obj.fields[0]?.id ?? "name";
    const resField =
      config?.calendarResource?.objectId === obj.id
        ? config.calendarResource.field
        : undefined;
    const resFieldDef = resField
      ? obj.fields.find((f) => f.id === resField)
      : undefined;
    const resolveResource = (rec: ObjectRecord): string | undefined => {
      if (!resField) return undefined;
      const raw =
        resFieldDef?.type === "relation"
          ? (rec.relations?.[resField] ?? rec.values[resField])
          : rec.values[resField];
      if (raw === undefined || raw === null || raw === "") return undefined;
      if (resFieldDef?.type === "relation") {
        return formatValue(resFieldDef, raw, state) || undefined;
      }
      return String(raw) || undefined;
    };

    const findDateField = (id: string) =>
      dateFields.find((f) => f.id.toLowerCase() === id);
    const arrivalField = findDateField("arrival");
    const departureField = findDateField("departure");
    const startField = findDateField("start");
    const endField = findDateField("end");

    const rangePairs: { start: FieldDef; end: FieldDef }[] = [];
    if (arrivalField && departureField) {
      rangePairs.push({ start: arrivalField, end: departureField });
    }
    if (startField && endField) {
      rangePairs.push({ start: startField, end: endField });
    }

    for (const rec of state.records) {
      if (rec.object !== obj.id) continue;
      const emittedFieldIds = new Set<string>();
      const resource = resolveResource(rec);

      for (const pair of rangePairs) {
        const rawStart = rec.values[pair.start.id];
        if (!rawStart || typeof rawStart !== "string") continue;
        emittedFieldIds.add(pair.start.id);
        emittedFieldIds.add(pair.end.id);
        const startStr =
          pair.start.type === "datetime" && rawStart.includes("T")
            ? rawStart
            : rawStart.slice(0, 10);
        const dateKey = `${rec.id}:${startStr.slice(0, 10)}`;
        if (explicitRecordKeys.has(dateKey)) continue;
        const rawEnd = rec.values[pair.end.id];
        let endStr =
          typeof rawEnd === "string" && rawEnd
            ? pair.end.type === "datetime" && rawEnd.includes("T")
              ? rawEnd
              : rawEnd.slice(0, 10)
            : startStr;
        if (toMs(endStr) < toMs(startStr)) endStr = startStr;
        projected.push({
          id: `proj-rec-${rec.id}-${pair.start.id}-${pair.end.id}`,
          title: String(rec.values[titleField] ?? obj.single),
          start: startStr,
          end: endStr,
          dealId: rec.dealId,
          recordId: rec.id,
          objectId: obj.id,
          resource,
          status: "confirmed",
          projected: true,
        });
      }

      for (const df of dateFields) {
        if (emittedFieldIds.has(df.id)) continue;
        const raw = rec.values[df.id];
        if (!raw || typeof raw !== "string") continue;
        const dateKey = `${rec.id}:${raw.slice(0, 10)}`;
        if (explicitRecordKeys.has(dateKey)) continue;
        const isDateTime = df.type === "datetime" && raw.includes("T");
        const start = isDateTime ? raw : `${raw.slice(0, 10)}T09:00`;
        const endMs = toMs(start) + 60 * 60_000;
        const endDate = new Date(endMs);
        const pad = (n: number) => String(n).padStart(2, "0");
        const end = Number.isNaN(endDate.getTime())
          ? start
          : `${endDate.getFullYear()}-${pad(endDate.getMonth() + 1)}-${pad(endDate.getDate())}T${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`;
        projected.push({
          id: `proj-rec-${rec.id}-${df.id}`,
          title: `${String(rec.values[titleField] ?? obj.single)} (${df.label})`,
          start,
          end,
          dealId: rec.dealId,
          recordId: rec.id,
          objectId: obj.id,
          resource,
          status: "confirmed",
          projected: true,
        });
      }
    }
  }

  return [...state.events, ...projected].sort((a, b) =>
    a.start.localeCompare(b.start),
  );
}

/* --------------------------------------------------------------- Templates */

export const saveTemplate = (
  s: CrmState,
  template: Omit<MessageTemplate, "id"> & { id?: string },
): CrmState => {
  if (template.id && s.templates.some((t) => t.id === template.id)) {
    return {
      ...s,
      templates: s.templates.map((t) =>
        t.id === template.id ? { ...t, ...template, id: t.id } : t,
      ),
    };
  }
  return {
    ...s,
    templates: [
      { ...template, id: template.id ?? uid("tpl") },
      ...s.templates,
    ],
  };
};

export const removeTemplate = (s: CrmState, id: string): CrmState => ({
  ...s,
  templates: s.templates.filter((t) => t.id !== id),
});

export function fillTemplate(
  body: string,
  deal: CrmDeal,
  config?: { brand?: string; greetingName?: string; person?: string; currency?: CurrencyCode },
): string {
  const first = deal.name.split(" ")[0] ?? deal.name;
  return body
    .replaceAll("{name}", first)
    .replaceAll("{fullName}", deal.name)
    .replaceAll("{interest}", deal.title)
    .replaceAll("{title}", deal.title)
    .replaceAll("{company}", deal.company ?? "")
    .replaceAll("{email}", deal.email ?? "")
    .replaceAll("{phone}", deal.phone ?? "")
    .replaceAll("{slot}", deal.slot ?? "")
    .replaceAll("{owner}", deal.owner)
    .replaceAll("{stage}", deal.stage)
    .replaceAll("{value}", formatMoney(deal.value, config?.currency ?? "USD"))
    .replaceAll("{brand}", config?.brand ?? "")
    .replaceAll("{sender}", config?.greetingName ?? "");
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
    { id: "website", label: "Website", type: "url" },
    { id: "phone", label: "Phone", type: "phone" },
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

/* ------------------------------------------------------- Settings & Config */

export const updateSettings = (
  s: CrmState,
  patch: Partial<WorkspaceSettings>,
): CrmState => ({
  ...s,
  settings: { ...s.settings, ...patch },
});

export const updateConnections = (
  s: CrmState,
  patch: Partial<ConnectionConfig>,
): CrmState => ({
  ...s,
  connections: { ...s.connections, ...patch },
});

const isSeedId = (prefix: string, id: string) =>
  new RegExp(`^${prefix}-\\d+$`).test(id);

/** Clears sample (non-live) deals and linked sample records while preserving schema and settings. */
export function clearSampleData(s: CrmState): CrmState {
  const liveIds = new Set(s.deals.filter((d) => d.live).map((d) => d.id));
  return {
    ...s,
    deals: s.deals.filter((d) => d.live),
    records: s.records.filter(
      (r) =>
        (r.dealId && liveIds.has(r.dealId)) ||
        (!isSeedId("rec", r.id) && !isSeedId("co", r.id)),
    ),
    tasks: s.tasks.filter(
      (t) => (t.dealId && liveIds.has(t.dealId)) || !isSeedId("task", t.id),
    ),
    events: s.events.filter(
      (e) => (e.dealId && liveIds.has(e.dealId)) || !isSeedId("evt", e.id),
    ),
    waits: s.waits.filter((w) => liveIds.has(w.dealId)),
    files: s.files.filter((f) => liveIds.has(f.owner)),
    trash: [],
  };
}

/* ----------------------------------------------------------- Live Revenue */

/** Combines `config.monthly` (12 oldest-first slots) with live won deals. */
export function liveMonthlyRevenue(
  state: CrmState,
  config: { monthly: number[]; stages?: CrmStageConfig[] },
  now = new Date(),
): number[] {
  const base = [...config.monthly];
  while (base.length < 12) base.unshift(0);
  const out = base.slice(-12);
  const stages = state.stages.length ? state.stages : (config.stages ?? []);
  const wonIds = new Set(
    stages.filter((s) => s.kind === "won").map((s) => s.id),
  );
  if (!wonIds.size) return out;

  const curYear = now.getFullYear();
  const curMonth = now.getMonth();
  for (const deal of state.deals) {
    if (!wonIds.has(deal.stage) || !Number.isFinite(deal.value)) continue;
    const ts = deal.closedAt ?? deal.createdAt;
    if (!ts) continue;
    const d = new Date(ts);
    const monthsAgo =
      (curYear - d.getFullYear()) * 12 + (curMonth - d.getMonth());
    if (monthsAgo >= 0 && monthsAgo < 12) {
      out[11 - monthsAgo] += deal.value;
    }
  }
  return out;
}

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
    ...removeRecords(s, gone, { permanent: true }),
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
            filterGroups: v.filterGroups?.map((g) => ({
              ...g,
              filters: g.filters.filter((f) => f.field !== id),
            })),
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

const fill = (text: string, deal: CrmDeal) => fillTemplate(text, deal);

export const appendRuleLog = (
  s: CrmState,
  entry: Omit<RuleRunLog, "id" | "at">,
): CrmState => ({
  ...s,
  ruleLogs: [
    { ...entry, id: uid("rlog"), at: Date.now() },
    ...s.ruleLogs,
  ].slice(0, MAX_RULE_LOGS),
});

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
    if (
      rule.when.type === "fieldChanged" &&
      trigger.type === "fieldChanged" &&
      rule.when.field !== trigger.field
    )
      continue;
    if (rule.if && !matches(dealValue(deal, rule.if.field), rule.if)) {
      next = appendRuleLog(next, {
        ruleId: id,
        targetName: deal.name,
        summary: `Skipped — condition on ${rule.if.field} not met`,
        status: "skipped",
      });
      continue;
    }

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

/** Reads a field value from an object record, falling back to its linked deal when provided. */
const recordRuleValue = (
  record: ObjectRecord,
  field: string,
  deal?: CrmDeal,
): FieldValue => {
  if (record.relations && field in record.relations) {
    return record.relations[field];
  }
  if (field in record.values) return record.values[field];
  return deal ? dealValue(deal, field) : undefined;
};

/** Executes record-capable rule steps for an object record without a linked dealId. */
function runRecordSteps(
  s: CrmState,
  recordId: string,
  ruleId: string,
  steps: RuleStep[],
  targetName: string,
  objectId: string,
): CrmState {
  let next = s;
  for (const step of steps) {
    if (!isAction(step)) continue;
    const record = next.records.find((r) => r.id === recordId);
    if (!record) break;
    if (step.type === "task") {
      next = addTask(next, {
        title: step.title.replaceAll("{name}", targetName),
        due: day(step.days),
      });
      next = appendRuleLog(next, {
        ruleId,
        targetName,
        summary: `Created task "${step.title}"`,
        status: "ok",
      });
    } else if (step.type === "webhook") {
      const logged = appendRuleLog(next, {
        ruleId,
        targetName,
        summary: `Queued webhook "${step.event}" -> ${step.url}`,
        status: "queued",
      });
      const logId = logged.ruleLogs[0].id;
      next = {
        ...logged,
        pendingWebhooks: [
          ...(logged.pendingWebhooks ?? []),
          {
            logId,
            url: step.url,
            event: step.event,
            payload: {
              event: step.event,
              ruleId,
              object: objectId,
              record,
            },
          },
        ],
      };
    } else if (step.type === "createRecord") {
      const resolved = Object.fromEntries(
        Object.entries(step.values).map(([k, v]) => [
          k,
          typeof v === "string" ? v.replaceAll("{name}", targetName) : v,
        ]),
      );
      next = addRecord(
        next,
        { id: uid("rec"), object: step.object, values: resolved },
        { rules: false },
      );
      next = appendRuleLog(next, {
        ruleId,
        targetName,
        summary: `Created ${step.object} record`,
        status: "ok",
      });
    } else if (step.type === "updateRecord") {
      const matchesForRecord = next.records.filter((r) => {
        if (r.object !== step.object) return false;
        if (step.matchField) {
          return (
            String(recordRuleValue(r, step.matchField) ?? "") ===
            String(recordRuleValue(record, step.matchField) ?? "")
          );
        }
        return r.id === record.id;
      });
      if (!matchesForRecord.length) {
        next = appendRuleLog(next, {
          ruleId,
          targetName,
          summary: `Skipped updateRecord — no matching ${step.object}`,
          status: "skipped",
        });
        continue;
      }
      const resolved = Object.fromEntries(
        Object.entries(step.values).map(([k, v]) => [
          k,
          typeof v === "string" ? v.replaceAll("{name}", targetName) : v,
        ]),
      );
      for (const target of matchesForRecord) {
        next = setRecord(
          next,
          target.id,
          (r) => ({ ...r, values: { ...r.values, ...resolved } }),
          { rules: false },
        );
      }
      next = appendRuleLog(next, {
        ruleId,
        targetName,
        summary: `Updated ${matchesForRecord.length} ${step.object} record(s)`,
        status: "ok",
      });
    }
  }
  return next;
}

/** Runs objectCreated/objectUpdated rules for custom object records. */
export function runObjectRules(
  s: CrmState,
  objectId: string,
  recordId: string,
  event: "created" | "updated",
  changedField?: string,
  ran = new Set<string>(),
): CrmState {
  let next = s;
  const record = next.records.find((r) => r.id === recordId);
  if (!record) return next;
  const obj = next.objects.find((o) => o.id === objectId);
  const titleKey = obj?.fields[0]?.id ?? "name";
  const targetName = String(record.values[titleKey] ?? obj?.single ?? recordId);

  for (const { id } of s.rules) {
    const rule = next.rules.find((r) => r.id === id);
    if (!rule?.on || ran.has(id)) continue;
    const w = rule.when;
    const match =
      (event === "created" &&
        w.type === "objectCreated" &&
        w.object === objectId) ||
      (event === "updated" &&
        w.type === "objectUpdated" &&
        w.object === objectId &&
        (!w.field || !changedField || w.field === changedField) &&
        (!w.value ||
          !w.field ||
          String(recordRuleValue(record, w.field) ?? "").toLowerCase() ===
            w.value.toLowerCase()));
    if (!match) continue;

    ran.add(id);
    next = {
      ...next,
      rules: next.rules.map((r) =>
        r.id === id ? { ...r, runs: r.runs + 1 } : r,
      ),
    };
    if (record.dealId) {
      next = runSteps(next, record.dealId, id, rule.steps, ran);
    } else {
      next = runRecordSteps(next, record.id, id, rule.steps, targetName, objectId);
    }
  }
  return next;
}

/** Evaluates `dateDue` rules against today + offsetDays with deduplication. */
export function runDateRules(s: CrmState, now = new Date()): CrmState {
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = fmt(now);
  const history: Record<string, string> = { ...(s.dateRuleHistory ?? {}) };
  let historyChanged = false;
  let next = s;

  const isDateMatch = (val: string, targetDate: string, offsetDays: number) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
    return offsetDays >= 0
      ? val <= targetDate
      : val >= todayStr && val <= targetDate;
  };

  for (const { id } of s.rules) {
    const rule = next.rules.find((r) => r.id === id);
    if (!rule?.on || rule.when.type !== "dateDue") continue;
    const { scope, dateField, offsetDays } = rule.when;
    const target = new Date(now);
    target.setDate(target.getDate() - offsetDays);
    const targetDate = fmt(target);

    if (scope === "deals") {
      for (const deal of next.deals) {
        const val = String(dealValue(deal, dateField) ?? "").slice(0, 10);
        if (!isDateMatch(val, targetDate, offsetDays)) continue;
        const key = `${id}:${deal.id}:${val}`;
        if (history[key]) continue;
        if (rule.if && !matches(dealValue(deal, rule.if.field), rule.if)) {
          next = appendRuleLog(next, {
            ruleId: id,
            targetName: deal.name,
            summary: "Skipped — dateDue condition not met",
            status: "skipped",
          });
          continue;
        }
        history[key] = todayStr;
        historyChanged = true;
        next = {
          ...next,
          rules: next.rules.map((r) =>
            r.id === id ? { ...r, runs: r.runs + 1 } : r,
          ),
        };
        next = runSteps(next, deal.id, id, rule.steps, new Set([id]));
      }
    } else {
      for (const rec of next.records) {
        if (rec.object !== scope) continue;
        const val = String(rec.values[dateField] ?? "").slice(0, 10);
        if (!isDateMatch(val, targetDate, offsetDays)) continue;
        const key = `${id}:${rec.id}:${val}`;
        if (history[key]) continue;
        const obj = next.objects.find((o) => o.id === rec.object);
        const titleKey = obj?.fields[0]?.id ?? "name";
        const targetName = String(
          rec.values[titleKey] ?? rec.values.name ?? rec.id,
        );
        const linkedDeal = rec.dealId
          ? next.deals.find((d) => d.id === rec.dealId)
          : undefined;
        if (
          rule.if &&
          !matches(recordRuleValue(rec, rule.if.field, linkedDeal), rule.if)
        ) {
          next = appendRuleLog(next, {
            ruleId: id,
            targetName,
            summary: "Skipped — dateDue condition not met",
            status: "skipped",
          });
          continue;
        }
        history[key] = todayStr;
        historyChanged = true;
        next = {
          ...next,
          rules: next.rules.map((r) =>
            r.id === id ? { ...r, runs: r.runs + 1 } : r,
          ),
        };
        if (rec.dealId) {
          next = runSteps(next, rec.dealId, id, rule.steps, new Set([id]));
        } else {
          const beforeLogs = next.ruleLogs.length;
          next = runRecordSteps(
            next,
            rec.id,
            id,
            rule.steps,
            targetName,
            rec.object,
          );
          if (next.ruleLogs.length === beforeLogs) {
            next = appendRuleLog(next, {
              ruleId: id,
              targetName,
              summary: `Date due matched (${val})`,
              status: "ok",
            });
          }
        }
      }
    }
  }
  return historyChanged ? { ...next, dateRuleHistory: history } : next;
}

/** Triggers all enabled `{ type: "webhook" }` rules, matching a deal by email/phone when present. */
export function runWebhookRules(
  s: CrmState,
  payload: Record<string, unknown> = {},
): CrmState {
  let next = s;
  const rawEmail =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const rawPhone =
    typeof payload.phone === "string" ? payload.phone.replace(/\D/g, "") : "";
  const matchedDeal =
    (rawEmail
      ? next.deals.find((d) => d.email?.trim().toLowerCase() === rawEmail)
      : undefined) ??
    (rawPhone.length >= 7
      ? next.deals.find((d) => (d.phone ?? "").replace(/\D/g, "") === rawPhone)
      : undefined);
  const targetName =
    matchedDeal?.name ??
    (typeof payload.name === "string" && payload.name.trim()
      ? payload.name.trim()
      : rawEmail || "Inbound webhook");

  for (const { id } of s.rules) {
    const rule = next.rules.find((r) => r.id === id);
    if (!rule?.on || rule.when.type !== "webhook") continue;
    if (matchedDeal) {
      if (rule.if && !matches(dealValue(matchedDeal, rule.if.field), rule.if)) {
        next = appendRuleLog(next, {
          ruleId: id,
          targetName: matchedDeal.name,
          summary: `Skipped — condition on ${rule.if.field} not met`,
          status: "skipped",
        });
        continue;
      }
      next = {
        ...next,
        rules: next.rules.map((r) =>
          r.id === id ? { ...r, runs: r.runs + 1 } : r,
        ),
      };
      next = runSteps(next, matchedDeal.id, id, rule.steps, new Set([id]));
      continue;
    }

    next = {
      ...next,
      rules: next.rules.map((r) =>
        r.id === id ? { ...r, runs: r.runs + 1 } : r,
      ),
    };
    const beforeLogs = next.ruleLogs.length;
    for (const step of rule.steps) {
      if (!isAction(step)) continue;
      if (step.type === "task") {
        next = addTask(next, {
          title: step.title.replaceAll("{name}", targetName),
          due: day(step.days),
        });
        next = appendRuleLog(next, {
          ruleId: id,
          targetName,
          summary: `Created task "${step.title}"`,
          status: "ok",
        });
      } else if (step.type === "createRecord") {
        const resolved = Object.fromEntries(
          Object.entries(step.values).map(([k, v]) => [
            k,
            typeof v === "string" ? v.replaceAll("{name}", targetName) : v,
          ]),
        );
        next = addRecord(
          next,
          { id: uid("rec"), object: step.object, values: resolved },
          { rules: false },
        );
        next = appendRuleLog(next, {
          ruleId: id,
          targetName,
          summary: `Created ${step.object} record`,
          status: "ok",
        });
      } else if (step.type === "webhook") {
        const logged = appendRuleLog(next, {
          ruleId: id,
          targetName,
          summary: `Queued webhook "${step.event}" -> ${step.url}`,
          status: "queued",
        });
        const logId = logged.ruleLogs[0].id;
        next = {
          ...logged,
          pendingWebhooks: [
            ...(logged.pendingWebhooks ?? []),
            {
              logId,
              url: step.url,
              event: step.event,
              payload: {
                event: step.event,
                ruleId: id,
                inbound: payload,
              },
            },
          ],
        };
      }
    }
    if (next.ruleLogs.length === beforeLogs) {
      next = appendRuleLog(next, {
        ruleId: id,
        targetName,
        summary: "Webhook rule triggered",
        status: "ok",
      });
    }
  }
  return next;
}

/** Tests a rule against a specific deal and returns the resulting state plus logs produced. */
export function testRule(
  s: CrmState,
  ruleId: string,
  dealId: string,
): { state: CrmState; logs: RuleRunLog[] } {
  const rule = s.rules.find((r) => r.id === ruleId);
  const deal = s.deals.find((d) => d.id === dealId);
  if (!rule || !deal) {
    return {
      state: s,
      logs: [
        {
          id: uid("rlog"),
          ruleId,
          at: Date.now(),
          targetName: deal?.name ?? dealId,
          summary: !rule ? "Rule not found" : "Deal not found",
          status: "error",
        },
      ],
    };
  }
  const beforeCount = s.ruleLogs.length;
  const beforeIds = new Set(s.ruleLogs.map((l) => l.id));
  if (rule.if && !matches(dealValue(deal, rule.if.field), rule.if)) {
    const next = appendRuleLog(s, {
      ruleId,
      targetName: deal.name,
      summary: `Test skipped — condition on ${rule.if.field} not met`,
      status: "skipped",
    });
    return { state: next, logs: [next.ruleLogs[0]] };
  }
  const ran = runSteps(
    {
      ...s,
      rules: s.rules.map((r) =>
        r.id === ruleId ? { ...r, runs: r.runs + 1 } : r,
      ),
    },
    dealId,
    ruleId,
    rule.steps,
    new Set([ruleId]),
  );
  const created = ran.ruleLogs.filter((l) => !beforeIds.has(l.id));
  if (!created.length && ran.ruleLogs.length === beforeCount) {
    const next = appendRuleLog(ran, {
      ruleId,
      targetName: deal.name,
      summary: "Test completed",
      status: "ok",
    });
    return { state: next, logs: [next.ruleLogs[0]] };
  }
  return { state: ran, logs: created };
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
    if (step.type === "wait") {
      return appendRuleLog(
        {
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
        },
        {
          ruleId: rule,
          targetName: deal.name,
          summary: `Paused for ${step.amount} ${step.unit}`,
          status: "queued",
        },
      );
    }
    if (step.type === "check") {
      if (matches(dealValue(deal, step.filter.field), step.filter)) continue;
      return appendRuleLog(
        patchDeal(
          next,
          dealId,
          (d) => d,
          "Automation stopped, because its condition was not met",
        ),
        {
          ruleId: rule,
          targetName: deal.name,
          summary: `Stopped — check on ${step.filter.field} failed`,
          status: "skipped",
        },
      );
    }
    next = act(next, deal, step, ran, rule);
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
  ruleId = "manual",
): CrmState {
  switch (then.type) {
    case "task": {
      const title = fill(then.title, deal);
      return appendRuleLog(
        patchDeal(
          addTask(s, { title, due: day(then.days), dealId: deal.id }),
          deal.id,
          (d) => d,
          `Automation added the task "${title}"`,
        ),
        {
          ruleId,
          targetName: deal.name,
          summary: `Added task "${title}"`,
          status: "ok",
        },
      );
    }
    case "message": {
      const body = fill(then.text, deal);
      return appendRuleLog(
        patchDeal(
          say(s, deal.id, "auto", body, { channel: then.channel }),
          deal.id,
          (d) => d,
          "Automation sent a message",
        ),
        {
          ruleId,
          targetName: deal.name,
          summary: `Sent ${then.channel ?? "auto"} message`,
          status: "ok",
        },
      );
    }
    case "owner":
      return appendRuleLog(
        patchDeal(
          s,
          deal.id,
          (d) => ({ ...d, owner: then.owner }),
          `Automation assigned ${then.owner}`,
        ),
        {
          ruleId,
          targetName: deal.name,
          summary: `Assigned owner ${then.owner}`,
          status: "ok",
        },
      );
    case "stage": {
      const moved = moveDeal(s, deal.id, then.stage, ran);
      return appendRuleLog(moved, {
        ruleId,
        targetName: deal.name,
        summary: `Moved to ${stageName(s, then.stage)}`,
        status: "ok",
      });
    }
    case "setField": {
      const def =
        dealFields(s, { valueLabel: "Value" }).find(
          (f) => f.id === then.field,
        ) ?? { id: then.field, label: then.field, type: "text" as const };
      const parsed = parseValue(def, then.value) ?? then.value;
      const updated = setDealValue(s, deal.id, def, parsed, { rules: false });
      return appendRuleLog(updated, {
        ruleId,
        targetName: deal.name,
        summary: `Set ${def.label} = ${then.value}`,
        status: "ok",
      });
    }
    case "createRecord": {
      const resolved = Object.fromEntries(
        Object.entries(then.values).map(([k, v]) => [
          k,
          typeof v === "string" ? fill(v, deal) : v,
        ]),
      );
      const rec: ObjectRecord = {
        id: uid("rec"),
        object: then.object,
        dealId: deal.id,
        values: resolved,
      };
      return appendRuleLog(
        addRecord(s, rec, { rules: false }),
        {
          ruleId,
          targetName: deal.name,
          summary: `Created ${then.object} record`,
          status: "ok",
        },
      );
    }
    case "updateRecord": {
      const matchesForDeal = s.records.filter(
        (r) =>
          r.object === then.object &&
          (then.matchField
            ? String(r.values[then.matchField] ?? "") ===
              String(dealValue(deal, then.matchField) ?? "")
            : r.dealId === deal.id),
      );
      if (!matchesForDeal.length) {
        return appendRuleLog(s, {
          ruleId,
          targetName: deal.name,
          summary: `Skipped updateRecord — no matching ${then.object}`,
          status: "skipped",
        });
      }
      let next = s;
      for (const target of matchesForDeal) {
        const resolved = Object.fromEntries(
          Object.entries(then.values).map(([k, v]) => [
            k,
            typeof v === "string" ? fill(v, deal) : v,
          ]),
        );
        next = setRecord(
          next,
          target.id,
          (r) => ({ ...r, values: { ...r.values, ...resolved } }),
          { rules: false },
        );
      }
      return appendRuleLog(next, {
        ruleId,
        targetName: deal.name,
        summary: `Updated ${matchesForDeal.length} ${then.object} record(s)`,
        status: "ok",
      });
    }
    case "webhook": {
      const logged = appendRuleLog(
        patchDeal(
          s,
          deal.id,
          (d) => d,
          `Automation queued webhook "${then.event}"`,
        ),
        {
          ruleId,
          targetName: deal.name,
          summary: `Queued webhook "${then.event}" -> ${then.url}`,
          status: "queued",
        },
      );
      const logId = logged.ruleLogs[0].id;
      return {
        ...logged,
        pendingWebhooks: [
          ...(logged.pendingWebhooks ?? []),
          {
            logId,
            url: then.url,
            event: then.event,
            payload: {
              event: then.event,
              ruleId,
              deal,
            },
          },
        ],
      };
    }
  }
}

/* ------------------------------------------------------- Start and form sync */

/** What the form knows about a lead. Ids and times are left out because they can differ on each load. */
const snapshot = (d: CrmDeal) =>
  JSON.stringify({
    ...Object.fromEntries(OWN_KEYS.map((k) => [k, d[k] ?? null])),
    tags: d.tags ?? null,
    values: d.values,
    messages: d.messages.map((m) => [m.role, m.text]),
  });

/** Applies an industry `onFunnelLead` hook idempotently using deterministic IDs. */
function applyFunnelHook<L extends { id: string }>(
  s: CrmState,
  deal: CrmDeal,
  rawLead: L | undefined,
  config: CrmConfig<L> | undefined,
): CrmState {
  if (!config?.onFunnelLead || !rawLead) return s;
  const hook = config.onFunnelLead(rawLead, deal, s);
  if (!hook) return s;
  let next = s;

  if (hook.values && Object.keys(hook.values).length > 0) {
    next = patchDeal(next, deal.id, (d) => ({
      ...d,
      values: { ...d.values, ...hook.values },
    }));
  }

  if (hook.event) {
    const eventId = hook.event.id?.trim() || `evt-funnel-${deal.id}`;
    const eventRecord = {
      ...hook.event,
      id: eventId,
      dealId: hook.event.dealId ?? deal.id,
    };
    const exists = next.events.some((e) => e.id === eventId);
    const events = exists
      ? next.events.map((e) => (e.id === eventId ? { ...e, ...eventRecord } : e))
      : [eventRecord, ...next.events];
    next = { ...next, events };
  }

  if (hook.records && hook.records.length > 0) {
    let records = next.records;
    for (let i = 0; i < hook.records.length; i++) {
      const rec = hook.records[i];
      const recId = rec.id?.trim() || `rec-funnel-${rec.object}-${deal.id}-${i}`;
      const existingIdx = records.findIndex((r) => r.id === recId);
      const nextRec: ObjectRecord = {
        id: recId,
        object: rec.object,
        dealId: deal.id,
        ...(rec.relations ? { relations: rec.relations } : {}),
        values: rec.values,
      };
      if (existingIdx >= 0) {
        const prevRec = records[existingIdx];
        const merged: ObjectRecord = {
          ...prevRec,
          ...nextRec,
          values: { ...prevRec.values, ...nextRec.values },
          ...(prevRec.relations || nextRec.relations
            ? { relations: { ...(prevRec.relations ?? {}), ...(nextRec.relations ?? {}) } }
            : {}),
        };
        records = records.map((r, idx) => (idx === existingIdx ? merged : r));
      } else {
        records = [nextRec, ...records];
      }
    }
    next = { ...next, records };
  }

  if (hook.tasks && hook.tasks.length > 0) {
    let tasks = next.tasks;
    for (let i = 0; i < hook.tasks.length; i++) {
      const t = hook.tasks[i];
      const taskId = t.id?.trim() || `task-funnel-${deal.id}-${i}`;
      if (tasks.some((existing) => existing.id === taskId)) continue;
      tasks = [
        {
          id: taskId,
          title: t.title,
          ...(t.due ? { due: t.due } : {}),
          done: false,
          dealId: deal.id,
        },
        ...tasks,
      ];
    }
    next = { ...next, tasks };
  }

  return next;
}

/** Copies in new leads from the form, then applies what the form changed since, such as a booked time. */
export function ingest<L extends { id: string } = { id: string }>(
  s: CrmState,
  incoming: CrmDeal[],
  config?: CrmConfig<L>,
  rawLeads?: L[],
): CrmState {
  let next = s;
  const rawById = rawLeads
    ? new Map(rawLeads.map((l) => [l.id, l]))
    : undefined;
  // Oldest first, so the newest ends up on top
  for (const deal of [...incoming].reverse()) {
    const now = snapshot(deal);
    const before = next.seen[deal.id];
    const rawLead = rawById?.get(deal.id);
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
      next = applyFunnelHook(
        next,
        next.deals.find((d) => d.id === deal.id) ?? deal,
        rawLead,
        config,
      );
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
      ...(deal.tags && deal.tags.length > 0
        ? { tags: Array.from(new Set([...(d.tags ?? []), ...deal.tags])) }
        : {}),
      values: { ...d.values, ...values },
      messages: [
        ...d.messages,
        ...deal.messages
          .slice(old.messages.length)
          .map((m) => ({ ...m, id: uid("msg") })),
      ],
    }));
    if (deal.stage !== old.stage) next = moveDeal(next, deal.id, deal.stage);
    next = applyFunnelHook(
      next,
      next.deals.find((d) => d.id === deal.id) ?? deal,
      rawLead,
      config,
    );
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
    version: 3,
    waits: [],
    files: [],
    trash: [],
    events: (config.events ?? []).map((e, i) => ({
      ...e,
      id: `evt-${i}`,
    })),
    templates: (config.templates ?? []).map((t, i) => ({
      ...t,
      id: `tpl-${i}`,
    })),
    ruleLogs: [],
    settings: {
      currency: config.currency ?? "USD",
      monthlyTarget: config.monthlyTarget,
      mode: "sandbox",
    },
    connections: { webhooks: [] },
    pendingWebhooks: [],
    dateRuleHistory: {},
    deals: samples,
    seen: Object.fromEntries(samples.map((d) => [d.id, snapshot(d)])),
    stages: config.stages,
    fields: config.fields,
    objects: config.objects,
    records: config.records().map((r, i) => {
      const obj = config.objects.find((o) => o.id === r.object);
      const relations: Record<string, string | string[]> = {
        ...(r.relations ?? {}),
      };
      if (obj) {
        for (const f of obj.fields) {
          if (f.type !== "relation") continue;
          const raw = r.values[f.id];
          if (
            relations[f.id] === undefined &&
            raw !== undefined &&
            raw !== null &&
            raw !== "" &&
            !(Array.isArray(raw) && raw.length === 0)
          ) {
            relations[f.id] = Array.isArray(raw)
              ? raw.map(String)
              : String(raw);
          }
        }
      }
      return {
        id: `rec-${i}`,
        object: r.object,
        dealId: r.person ? byName.get(r.person) : undefined,
        ...(Object.keys(relations).length ? { relations } : {}),
        values: r.values,
      };
    }),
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
    views: (config.savedViews ?? []).map((v, i) => ({
      ...v,
      id: `view-${i}`,
    })),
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

/** Seamless migration: v1 -> v2 -> v3 preserving all user edits. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function upgrade(raw: any): any {
  if (!raw || typeof raw !== "object") return raw;
  let s = raw;
  if (s.version === 1 && Array.isArray(s.rules)) {
    s = {
      ...s,
      version: 2,
      waits: Array.isArray(s.waits) ? s.waits : [],
      files: Array.isArray(s.files) ? s.files : [],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rules: s.rules.map(({ then, ...rule }: any) => ({
        ...rule,
        steps: rule.steps ?? (then ? [then] : []),
      })),
    };
  }
  if (s.version === 2) {
    s = {
      ...s,
      version: 3,
      trash: Array.isArray(s.trash) ? s.trash : [],
      events: Array.isArray(s.events) ? s.events : [],
      templates: Array.isArray(s.templates) ? s.templates : [],
      ruleLogs: Array.isArray(s.ruleLogs) ? s.ruleLogs : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(s.settings && typeof s.settings === "object" ? s.settings : {}),
      },
      connections: {
        ...DEFAULT_CONNECTIONS,
        ...(s.connections && typeof s.connections === "object"
          ? s.connections
          : {}),
        webhooks: Array.isArray(s.connections?.webhooks)
          ? s.connections.webhooks
          : [],
      },
      dateRuleHistory:
        s.dateRuleHistory && typeof s.dateRuleHistory === "object"
          ? s.dateRuleHistory
          : {},
    };
  }
  if (s.version === 3) {
    if (!s.dateRuleHistory || typeof s.dateRuleHistory !== "object") {
      s = { ...s, dateRuleHistory: {} };
    }
  }
  return s;
}

export function migrateState(raw: unknown): CrmState | null {
  const s = upgrade(raw);
  const ok =
    s?.version === 3 &&
    s.seen &&
    LISTS.every((k) => Array.isArray(s[k])) &&
    Array.isArray(s.trash) &&
    Array.isArray(s.events) &&
    Array.isArray(s.templates) &&
    Array.isArray(s.ruleLogs) &&
    s.settings &&
    s.connections &&
    Array.isArray(s.connections.webhooks) &&
    s.stages.length > 0;
  return ok ? (s as CrmState) : null;
}

export function readState(text: string | null): CrmState | null {
  if (!text) return null;
  try {
    return migrateState(JSON.parse(text));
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
      window.dispatchEvent(
        new CustomEvent("raijuu:crm-saved", { detail: { key } }),
      );
    } catch (error) {
      unsaved.set(key, state);
      throw error;
    }
  },
  clear: async () => {
    unsaved.delete(key);
    window.localStorage.removeItem(key);
    window.dispatchEvent(
      new CustomEvent("raijuu:crm-saved", { detail: { key } }),
    );
  },
});

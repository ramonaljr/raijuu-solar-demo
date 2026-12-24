import {
  COMPANIES,
  addDeal,
  addRecord,
  companyKey,
  companyStart,
  dealFields,
  dealValue,
  findCompany,
  formatValue,
  matchDeal,
  newDeal,
  removeDeals,
  removeRecords,
  renameCompany,
  setDealValue,
  setRecord,
  uid,
  updateDeal,
} from "./store";
import {
  cap,
  type CrmDeal,
  type CrmState,
  type FieldDef,
  type FieldValue,
  type FieldValues,
  type ObjectDef,
  type ObjectRecord,
} from "./types";

/** What a list needs to know about one kind of record. */
export interface ListSource<T extends { id: string } = { id: string }> {
  /** "deals" or an object id */
  scope: string;
  single: string;
  plural: string;
  fields: FieldDef[];
  rows: T[];
  get: (row: T, field: string) => FieldValue;
  set: (
    s: CrmState,
    id: string,
    field: FieldDef,
    value: FieldValue,
  ) => CrmState;
  insert: (s: CrmState, values: FieldValues) => CrmState;
  /** Changes several values at once, from a file */
  update: (s: CrmState, id: string, values: FieldValues) => CrmState;
  /** The row a line in a file is about, when the file has no record ID */
  match?: (rows: T[], values: FieldValues) => T | undefined;
  remove: (s: CrmState, ids: string[]) => CrmState;
  /** Why a new value cannot be saved, if it cannot */
  refuse?: (id: string, field: FieldDef, value: FieldValue) => string | null;
  /** The choice that makes the board's columns */
  boardField?: FieldDef;
}

type Names = { person: string; people: string; valueLabel: string };

function evaluateDealFormula(
  state: CrmState,
  fields: FieldDef[],
  deal: CrmDeal,
  fieldId: string,
): FieldValue {
  const def = fields.find((f) => f.id === fieldId);
  if (def?.type === "formula" && def.formula) {
    try {
      return def.formula(
        {
          ...deal.values,
          name: deal.name,
          title: deal.title,
          stage: deal.stage,
          value: deal.value,
          score: deal.score,
          owner: deal.owner,
          slot: deal.slot,
          company: deal.company,
          email: deal.email,
          phone: deal.phone,
          source: deal.source,
        },
        state,
        deal,
      );
    } catch {
      return undefined;
    }
  }
  return dealValue(deal, fieldId);
}

export const dealSource = (
  state: CrmState,
  config: Names,
): ListSource<CrmDeal> => {
  const fields = dealFields(state, config);
  return {
    scope: "deals",
    single: config.person,
    plural: config.people,
    fields,
    rows: state.deals,
    get: (row, field) => evaluateDealFormula(state, fields, row, field),
    set: setDealValue,
    // Automations stay quiet for a file, or 500 rows would make 500 tasks
    insert: (s, values) => addDeal(s, newDeal(s, values), { rules: false }),
    update: updateDeal,
    match: matchDeal,
    remove: removeDeals,
    boardField: fields.find((f) => f.id === "stage"),
  };
};

/** Links a record to a person. The $ keeps it apart from people's own field names. */
export const PERSON = "$person";

export const personField = (state: CrmState, person: string): FieldDef => ({
  id: PERSON,
  label: cap(person),
  type: "choice",
  choices: [...state.deals]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((d) => ({ value: d.id, label: d.name })),
});

const getRecordField = (
  state: CrmState,
  fields: FieldDef[],
  r: ObjectRecord,
  field: string,
): FieldValue => {
  if (field === PERSON) return r.dealId;
  const def = fields.find((f) => f.id === field);
  if (def?.type === "formula" && def.formula) {
    try {
      const deal = r.dealId
        ? state.deals.find((d) => d.id === r.dealId)
        : undefined;
      return def.formula(r.values, state, deal);
    } catch {
      return undefined;
    }
  }
  if (def?.type === "relation" && r.relations?.[field] !== undefined) {
    return r.relations[field];
  }
  return r.values[field];
};

const withValue = (
  r: ObjectRecord,
  field: string,
  value: FieldValue,
  isRelation = false,
): ObjectRecord => {
  if (field === PERSON) {
    return { ...r, dealId: value ? String(value) : undefined };
  }
  if (isRelation) {
    const nextRel = { ...(r.relations ?? {}) };
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      (Array.isArray(value) && value.length === 0)
    ) {
      delete nextRel[field];
    } else {
      nextRel[field] = Array.isArray(value)
        ? value.map(String)
        : String(value);
    }
    return {
      ...r,
      relations: nextRel,
      values: { ...r.values, [field]: value },
    };
  }
  return { ...r, values: { ...r.values, [field]: value } };
};

const withValues = (
  r: ObjectRecord,
  values: FieldValues,
  fields?: FieldDef[],
) =>
  Object.entries(values).reduce<ObjectRecord>((next, [field, value]) => {
    const def = fields?.find((f) => f.id === field);
    if (def?.type === "formula" || def?.computed) return next;
    return withValue(next, field, value, def?.type === "relation");
  }, r);

export const newRecord = (
  object: string,
  values: FieldValues,
  fields?: FieldDef[],
): ObjectRecord =>
  withValues({ id: uid("rec"), object, values: {} }, values, fields);

const updateRecord = (
  s: CrmState,
  id: string,
  values: FieldValues,
  fields?: FieldDef[],
) =>
  setRecord(s, id, (r) => withValues(r, values, fields), {
    rules: true,
    changedField: Object.keys(values)[0],
  });

/** Columns a company works out from its people */
export const companyTotals = (config: Names): FieldDef[] => [
  { id: "$people", label: cap(config.people), type: "number", computed: true },
  {
    id: "$total",
    label: `Total ${config.valueLabel.toLowerCase()}`,
    type: "money",
    computed: true,
  },
];

const companySource = (
  state: CrmState,
  config: Names,
  object: ObjectDef,
): ListSource<ObjectRecord> => {
  const totals = new Map<string, { $people: number; $total: number }>();
  for (const d of state.deals) {
    const key = companyKey(d.company);
    const sum = totals.get(key) ?? { $people: 0, $total: 0 };
    totals.set(key, {
      $people: sum.$people + 1,
      $total: sum.$total + d.value,
    });
  }
  const fields = [...object.fields, ...companyTotals(config)];
  const isName = (field: FieldDef) => field.id === object.fields[0].id;
  return {
    scope: object.id,
    single: object.single.toLowerCase(),
    plural: object.label.toLowerCase(),
    fields,
    rows: state.records.filter((r) => r.object === object.id),
    get: (r, field) =>
      field === "$people" || field === "$total"
        ? (totals.get(companyKey(r.values.name))?.[field] ?? 0)
        : getRecordField(state, fields, r, field),
    set: (s, id, field, value) =>
      field.computed || field.type === "formula"
        ? s
        : isName(field)
          ? renameCompany(s, id, value)
          : setRecord(
              s,
              id,
              (r) => withValue(r, field.id, value, field.type === "relation"),
              { rules: true, changedField: field.id },
            ),
    refuse: (id, field, value) => {
      const taken = isName(field) && findCompany(state, value);
      return taken && taken.id !== id
        ? `You already have ${taken.values.name}`
        : null;
    },
    // The same company again, e.g. from a newer file, updates the one you have
    insert: (s, values) => {
      const old = findCompany(s, values.name);
      return old
        ? setRecord(s, old.id, (r) => ({
            ...r,
            values: { ...r.values, ...values, name: r.values.name },
          }))
        : addRecord(
            s,
            newRecord(
              object.id,
              { ...companyStart(object), ...values },
              object.fields,
            ),
          );
    },
    update: (s, id, { name, ...values }) =>
      updateRecord(
        name ? renameCompany(s, id, name) : s,
        id,
        values,
        object.fields,
      ),
    match: (rows, values) =>
      rows.find(
        (r) =>
          companyKey(values.name) &&
          companyKey(r.values.name) === companyKey(values.name),
      ),
    remove: removeRecords,
    boardField: object.fields.find((f) => f.type === "choice"),
  };
};

export const objectSource = (
  state: CrmState,
  config: Names,
  object: ObjectDef,
): ListSource<ObjectRecord> => {
  if (object.id === COMPANIES) return companySource(state, config, object);
  const [title, ...rest] = object.fields;
  const fields = [title, personField(state, config.person), ...rest];
  return {
    scope: object.id,
    single: object.single.toLowerCase(),
    plural: object.label.toLowerCase(),
    fields,
    rows: state.records.filter((r) => r.object === object.id),
    get: (r, field) => getRecordField(state, fields, r, field),
    set: (s, id, field, value) =>
      field.computed || field.type === "formula"
        ? s
        : setRecord(
            s,
            id,
            (r) => withValue(r, field.id, value, field.type === "relation"),
            { rules: true, changedField: field.id },
          ),
    insert: (s, values) => addRecord(s, newRecord(object.id, values, fields)),
    update: (s, id, values) => updateRecord(s, id, values, fields),
    remove: removeRecords,
    boardField: object.fields.find((f) => f.type === "choice"),
  };
};

export const titleOf = <T extends { id: string }>(
  source: ListSource<T>,
  row: T,
  state?: CrmState,
) => {
  const [first] = source.fields;
  return formatValue(first, source.get(row, first.id), state) || "No name";
};

import {
  addDeal,
  addRecord,
  dealFields,
  dealValue,
  formatValue,
  newDeal,
  removeDeals,
  removeRecords,
  setDealValue,
  setRecord,
  uid,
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
  remove: (s: CrmState, ids: string[]) => CrmState;
  /** The choice that makes the board's columns */
  boardField?: FieldDef;
}

type Names = { person: string; people: string; valueLabel: string };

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
    get: dealValue,
    set: setDealValue,
    // Automations stay quiet for a file, or 500 rows would make 500 tasks
    insert: (s, values) => addDeal(s, newDeal(s, values), { rules: false }),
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

const recordValue = (r: ObjectRecord, field: string): FieldValue =>
  field === PERSON ? r.dealId : r.values[field];

const withValue = (
  r: ObjectRecord,
  field: string,
  value: FieldValue,
): ObjectRecord =>
  field === PERSON
    ? { ...r, dealId: value ? String(value) : undefined }
    : { ...r, values: { ...r.values, [field]: value } };

export const newRecord = (object: string, values: FieldValues): ObjectRecord =>
  Object.entries(values).reduce<ObjectRecord>(
    (r, [field, value]) => withValue(r, field, value),
    { id: uid("rec"), object, values: {} },
  );

export const objectSource = (
  state: CrmState,
  config: Names,
  object: ObjectDef,
): ListSource<ObjectRecord> => {
  const [title, ...rest] = object.fields;
  return {
    scope: object.id,
    single: object.single.toLowerCase(),
    plural: object.label.toLowerCase(),
    fields: [title, personField(state, config.person), ...rest],
    rows: state.records.filter((r) => r.object === object.id),
    get: recordValue,
    set: (s, id, field, value) =>
      setRecord(s, id, (r) => withValue(r, field.id, value)),
    insert: (s, values) => addRecord(s, newRecord(object.id, values)),
    remove: removeRecords,
    boardField: object.fields.find((f) => f.type === "choice"),
  };
};

export const titleOf = <T extends { id: string }>(
  source: ListSource<T>,
  row: T,
) => {
  const [first] = source.fields;
  return formatValue(first, source.get(row, first.id)) || "No name";
};

"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  Download,
  Filter as FilterIcon,
  GitMerge,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DuplicatesModal } from "./duplicates-modal";
import { FieldInput } from "./fields";
import {
  RECORD_ID,
  cellText,
  changesIn,
  mapHeadings,
  readCsv,
  readRows,
  toCsv,
} from "./csv";
import { applyList, opLabel, opsFor } from "./list";
import {
  bulkUpdateDeals,
  bulkUpdateRecords,
  choicesOf,
  findDuplicates,
  formatValue,
  parseValue,
  setFields,
  uid,
} from "./store";
import { titleOf, type ListSource } from "./sources";
import { Card, PillButton, inputClass } from "./ui";
import {
  cap,
  formatMoneyShort,
  type CrmState,
  type CurrencyCode,
  type FieldDef,
  type Filter,
  type ListSettings,
  type SavedView,
} from "./types";

const PAGE = 60;
const MAX_IMPORT = 1000;

const START: ListSettings = {
  mode: "board",
  filters: [],
  filterLogic: "and",
  sort: null,
  hidden: [],
};

/** The board and the table for any kind of record, with filters, sorting, saved views, bulk edit, duplicates and CSV. */
export function RecordList<T extends { id: string }>({
  source,
  state,
  change,
  notify,
  open,
  add,
  card,
  startMode = "board",
  savedViews,
  currency,
  onOpenRelation,
}: {
  source: ListSource<T>;
  state: CrmState;
  change: (fn: (s: CrmState) => CrmState, notice?: string) => void;
  notify: (text: string) => void;
  open: (id: string) => void;
  /** Opens the form for a new record, filled in with the board column */
  add: (column?: string) => void;
  card: (row: T) => ReactNode;
  startMode?: ListSettings["mode"];
  /** Optional pre-seeded views from config.savedViews */
  savedViews?: Omit<SavedView, "id">[];
  currency?: CurrencyCode;
  onOpenRelation?: (targetObject: string | undefined, id: string) => void;
}) {
  const [settings, setSettings] = useState<ListSettings>({
    ...START,
    mode: source.boardField ? startMode : "table",
  });
  const [viewId, setViewId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [tool, setTool] = useState<"filter" | "columns" | "save" | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [limit, setLimit] = useState(PAGE);
  const [dupsOpen, setDupsOpen] = useState(false);
  const [bulkFieldId, setBulkFieldId] = useState<string>("");
  const [bulkVal, setBulkVal] = useState<string>("");
  const file = useRef<HTMLInputElement | null>(null);

  const cur: CurrencyCode = currency ?? state.settings?.currency ?? "USD";
  const { fields, boardField } = source;
  const { mode, filters, filterLogic = "and", filterGroups, sort, hidden } =
    settings;
  const tune = (next: Partial<ListSettings>) =>
    setSettings((s) => ({ ...s, ...next }));
  const fieldOf = (id: string) => fields.find((f) => f.id === id);

  const shown = useMemo(
    () =>
      applyList(source.rows, source.get, {
        query,
        filters: filters.filter((f) => fieldOf(f.field)),
        filterLogic,
        filterGroups,
        sort,
        show: (row) =>
          fields
            .map((f) => formatValue(f, source.get(row, f.id), state, cur))
            .join(" "),
        rank: (row, id) => {
          const field = fieldOf(id);
          const value = source.get(row, id);
          if (field?.type !== "choice" || !value) return value;
          return choicesOf(field).findIndex((c) => c.value === value);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source.rows, fields, query, filters, filterLogic, filterGroups, sort, cur, state.deals, state.records],
  );
  const chosen = shown.filter((r) => picked.includes(r.id)).map((r) => r.id);
  const columns = fields.filter((f, i) => i === 0 || !hidden.includes(f.id));

  // Combine user saved views with optional pre-seeded config.savedViews (avoid duplicates by name)
  const userViews = state.views.filter((v) => v.scope === source.scope);
  const userViewNames = new Set(userViews.map((v) => v.name.toLowerCase()));
  const presetViews: (SavedView & { preset?: boolean })[] = (savedViews ?? [])
    .filter(
      (v) =>
        v.scope === source.scope && !userViewNames.has(v.name.toLowerCase()),
    )
    .map((v, i) => ({ ...v, id: `preset-view-${i}`, preset: true }));
  const views: (SavedView & { preset?: boolean })[] = [
    ...presetViews,
    ...userViews,
  ];

  const dupCount =
    source.scope === "deals" ? findDuplicates(state).length : 0;

  const editableFields = fields.filter(
    (f) => !f.computed && f.type !== "formula",
  );
  const activeBulkField = editableFields.find((f) => f.id === bulkFieldId);

  function show(view: { id: string } & ListSettings) {
    setSettings({
      mode: view.mode,
      filters: view.filters,
      filterLogic: view.filterLogic ?? "and",
      filterGroups: view.filterGroups,
      sort: view.sort,
      hidden: view.hidden,
    });
    setViewId(view.id);
    setTool(null);
  }

  function saveView(name: string) {
    const old = userViews.find(
      (v) => v.name.toLowerCase() === name.toLowerCase(),
    );
    const view: SavedView = {
      id: old?.id ?? uid("view"),
      scope: source.scope,
      name,
      ...settings,
    };
    change(
      (s) => ({
        ...s,
        views: [...s.views.filter((v) => v.id !== view.id), view],
      }),
      `Saved the view "${name}"`,
    );
    setViewId(view.id);
    setTool(null);
  }

  function remove(ids: string[]) {
    change(
      (s) => source.remove(s, ids),
      ids.length === 1
        ? `Moved 1 ${source.single} to Trash`
        : `Moved ${ids.length} ${source.plural} to Trash`,
    );
    setPicked([]);
  }

  function applyBulkEdit() {
    if (!activeBulkField || !chosen.length) return;
    let parsed: ReturnType<typeof parseValue>;
    if (activeBulkField.type === "yesno") {
      parsed = bulkVal === "true";
    } else if (activeBulkField.type === "choice") {
      parsed = bulkVal || undefined;
    } else if (activeBulkField.type === "multiselect") {
      const items = bulkVal
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      parsed = items.length ? items : undefined;
    } else {
      parsed = parseValue(activeBulkField, bulkVal);
      if (parsed === undefined && bulkVal.trim()) {
        notify(`Enter a valid ${activeBulkField.label.toLowerCase()}`);
        return;
      }
    }
    const targetIds = [...chosen];
    const field = activeBulkField;
    change(
      (s) =>
        source.scope === "deals"
          ? bulkUpdateDeals(s, targetIds, field, parsed)
          : bulkUpdateRecords(s, targetIds, source.scope, field, parsed),
      `Updated ${field.label} on ${targetIds.length} ${
        targetIds.length === 1 ? source.single : source.plural
      }`,
    );
    setBulkVal("");
    setBulkFieldId("");
    setPicked([]);
  }

  function download() {
    const rows = [
      [...fields.map((f) => f.label), RECORD_ID],
      ...shown.map((r) => [
        ...fields.map((f) => cellText(f, source.get(r, f.id))),
        r.id,
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", toCsv(rows)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${source.plural.replace(/\s+/g, "-")}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function upload(chosenFile: File) {
    const { rows, separator } = readCsv(await chosenFile.arrayBuffer());
    const [headings, ...body] = rows;
    if (!headings || !body.length) {
      notify("That file has no rows to import");
      return;
    }
    const idAt = headings.findIndex(
      (h) => h.trim().toLowerCase() === RECORD_ID.toLowerCase(),
    );
    const { columns: found, added } = mapHeadings(
      headings.map((h, i) => (i === idAt ? "" : h)),
      fields,
    );
    if (!found.some((f) => f?.id === fields[0].id)) {
      notify(`The file needs a column called "${fields[0].label}"`);
      return;
    }
    const batch = body.slice(0, MAX_IMPORT);
    const { lines, unread } = readRows(
      batch,
      found.map((f) => (f?.computed || f?.type === "formula" ? null : f)),
      separator,
    );

    const idOf = (line: number) => batch[line][idAt]?.trim() ?? "";
    const listed = new Set(batch.map((_, i) => idOf(i)));
    const byId = new Map(source.rows.map((r) => [r.id, r]));
    const others = new Map(
      source.rows.filter((r) => !listed.has(r.id)).map((r) => [r.id, r]),
    );
    const plan = lines.map((values, i) => {
      const known = byId.get(idOf(i));
      const old = known ?? source.match?.([...others.values()], values);
      if (!old) return { values };
      byId.delete(old.id);
      others.delete(old.id);
      const changes = changesIn(values, fields, (f) => source.get(old, f));
      if (!known) delete changes[fields[0].id];
      return { id: old.id, values: changes };
    });
    const fresh = plan.filter((p) => !p.id).length;
    const updated = plan.filter(
      (p) => p.id && Object.keys(p.values).length,
    ).length;
    const same = plan.length - fresh - updated;

    const [bad] = unread;
    const example = bad && `"${bad.text.slice(0, 24)}" in ${bad.field.label}`;
    const problem = !bad
      ? ""
      : unread.length === 1
        ? `. Could not read ${example}`
        : `. Could not read ${unread.length} values, such as ${example}`;
    if (!fresh && !updated && !added.length) {
      notify(`Nothing new in that file${problem}`);
      return;
    }
    const split = [
      fresh && `${fresh} new`,
      updated && `${updated} updated`,
      same && `${same} already up to date`,
    ].filter(Boolean);
    change(
      (s) =>
        plan.reduceRight(
          (next, { id, values }) =>
            !id
              ? source.insert(next, values)
              : Object.keys(values).length
                ? source.update(next, id, values)
                : next,
          added.length
            ? setFields(s, source.scope, (old) => [...old, ...added])
            : s,
        ),
      (body.length > MAX_IMPORT
        ? `Imported the first ${MAX_IMPORT} of ${body.length} rows`
        : `Imported ${batch.length} ${batch.length === 1 ? source.single : source.plural}`) +
        (fresh === plan.length ? "" : `: ${split.join(", ")}`) +
        problem,
    );
  }

  return (
    <div>
      <div
        role="group"
        aria-label="Saved views"
        className="mb-3 flex flex-wrap items-center gap-2"
      >
        <PillButton
          solid={!viewId}
          aria-pressed={!viewId}
          onClick={() => {
            setSettings({ ...START, mode });
            setViewId(null);
          }}
        >
          All {source.plural}
        </PillButton>
        {views.map((v) => (
          <span key={v.id} className="inline-flex">
            <PillButton
              solid={viewId === v.id}
              aria-pressed={viewId === v.id}
              className={v.preset ? "" : "!rounded-r-none !pr-2"}
              onClick={() => show(v)}
            >
              {v.name}
            </PillButton>
            {!v.preset && (
              <PillButton
                solid={viewId === v.id}
                aria-label={`Delete the view ${v.name}`}
                className="!rounded-l-none !border-l-0 !px-2.5"
                onClick={() => {
                  change(
                    (s) => ({ ...s, views: s.views.filter((x) => x.id !== v.id) }),
                    `Deleted the view "${v.name}"`,
                  );
                  if (viewId === v.id) setViewId(null);
                }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </PillButton>
            )}
          </span>
        ))}
        <PillButton
          aria-expanded={tool === "save"}
          onClick={() => setTool(tool === "save" ? null : "save")}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Save view
        </PillButton>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-60">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--c-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${source.plural}`}
            aria-label={`Search ${source.plural}`}
            className={`${inputClass} pl-10 pr-4`}
          />
        </div>
        {boardField && (
          <div className="flex rounded-[var(--c-p)] bg-[var(--c-card)] p-1">
            {(["board", "table"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => tune({ mode: m })}
                className={`min-h-8 rounded-[var(--c-p)] px-3.5 text-[13px] font-semibold capitalize focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${mode === m ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : ""}`}
              >
                {m}
              </button>
            ))}
          </div>
        )}
        <PillButton
          aria-expanded={tool === "filter"}
          onClick={() => {
            if (tool !== "filter" && !filters.length)
              tune({ filters: [firstFilter(boardField ?? fields[0])] });
            setTool(tool === "filter" ? null : "filter");
          }}
        >
          <FilterIcon className="h-4 w-4" aria-hidden="true" />
          Filter
          {filters.length > 0 && ` (${filters.length})`}
        </PillButton>
        <div className="flex items-center gap-1">
          <select
            aria-label="Sort by"
            value={sort?.field ?? ""}
            onChange={(e) =>
              tune({
                sort: e.target.value
                  ? { field: e.target.value, desc: sort?.desc ?? false }
                  : null,
              })
            }
            className={`${inputClass} !w-auto max-w-[45vw] px-4 text-[13px] font-semibold`}
          >
            <option value="">Newest first</option>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                Sort: {f.label}
              </option>
            ))}
          </select>
          {sort && (
            <PillButton
              className="!px-3"
              aria-label={
                sort.desc ? "Sort lowest first" : "Sort highest first"
              }
              onClick={() => tune({ sort: { ...sort, desc: !sort.desc } })}
            >
              {sort.desc ? (
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              )}
            </PillButton>
          )}
        </div>
        {mode === "table" && (
          <PillButton
            aria-expanded={tool === "columns"}
            onClick={() => setTool(tool === "columns" ? null : "columns")}
          >
            <Columns3 className="h-4 w-4" aria-hidden="true" />
            Columns
          </PillButton>
        )}
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          {source.scope === "deals" && (
            <PillButton onClick={() => setDupsOpen(true)}>
              <GitMerge className="h-4 w-4" aria-hidden="true" />
              Find duplicates
              {dupCount > 0 && (
                <span className="rounded-full bg-[var(--c-a)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--c-a-ink)]">
                  {dupCount}
                </span>
              )}
            </PillButton>
          )}
          <PillButton onClick={() => file.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import
          </PillButton>
          <PillButton onClick={download} disabled={!shown.length}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export
          </PillButton>
          <input
            ref={file}
            type="file"
            accept=".csv,text/csv"
            aria-label={`Import ${source.plural} from a CSV file`}
            tabIndex={-1}
            className="sr-only"
            onChange={(e) => {
              const [first] = e.target.files ?? [];
              e.target.value = "";
              if (first) void upload(first);
            }}
          />
        </div>
      </div>

      {tool === "save" && (
        <Card className="mb-3">
          <form
            className="flex max-w-md gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name") ?? "",
              ).trim();
              if (name) saveView(name);
            }}
          >
            <input
              name="name"
              autoFocus
              maxLength={30}
              placeholder="Name this view"
              aria-label="View name"
              className={`${inputClass} px-4`}
            />
            <PillButton solid type="submit">
              Save
            </PillButton>
          </form>
          <p className="mt-2 text-[12px] text-[var(--c-muted)]">
            Keeps the filters, AND/OR logic, sorting, columns and layout you see
            now.
          </p>
        </Card>
      )}

      {tool === "filter" && (
        <Card className="mb-3">
          {filters.length > 1 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-[var(--c-muted)]">Match</span>
              <div
                role="group"
                aria-label="Filter match logic"
                className="flex rounded-[var(--c-p)] bg-[var(--c-bg)] p-0.5"
              >
                {(["and", "or"] as const).map((logic) => (
                  <button
                    key={logic}
                    type="button"
                    aria-pressed={filterLogic === logic}
                    onClick={() => tune({ filterLogic: logic })}
                    className={`min-h-7 rounded-[var(--c-p)] px-3 text-[12px] font-semibold uppercase ${
                      filterLogic === logic
                        ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                        : "text-[var(--c-muted)]"
                    }`}
                  >
                    {logic === "and" ? "All (AND)" : "Any (OR)"}
                  </button>
                ))}
              </div>
              <span className="text-[var(--c-muted)]">of these conditions</span>
            </div>
          )}
          <ul className="space-y-2">
            {filters.map((f, i) => (
              <li key={i}>
                <FilterRow
                  fields={fields}
                  filter={f}
                  state={state}
                  onChange={(next) =>
                    tune({
                      filters: filters.map((x, n) => (n === i ? next : x)),
                    })
                  }
                  onRemove={() =>
                    tune({ filters: filters.filter((_, n) => n !== i) })
                  }
                />
              </li>
            ))}
          </ul>
          <PillButton
            className="mt-3"
            onClick={() =>
              tune({ filters: [...filters, firstFilter(fields[0])] })
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add a filter
          </PillButton>
        </Card>
      )}

      {tool === "columns" && mode === "table" && (
        <Card className="mb-3">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {fields.slice(1).map((f) => (
              <li key={f.id}>
                <label className="flex min-h-9 cursor-pointer items-center gap-2 text-[14px]">
                  <input
                    type="checkbox"
                    checked={!hidden.includes(f.id)}
                    onChange={(e) =>
                      tune({
                        hidden: e.target.checked
                          ? hidden.filter((x) => x !== f.id)
                          : [...hidden, f.id],
                      })
                    }
                    className="h-4 w-4 accent-[var(--c-dark)]"
                  />
                  {f.label}
                </label>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="sr-only" role="status">
        {shown.length} {shown.length === 1 ? source.single : source.plural}
      </p>

      {mode === "board" && boardField ? (
        <Board
          source={source}
          boardField={boardField}
          rows={shown}
          limit={limit}
          change={change}
          open={open}
          add={add}
          card={card}
          narrowed={Boolean(query || filters.length)}
          currency={cur}
          state={state}
        />
      ) : (
        <Card>
          {chosen.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[calc(var(--c-r)*0.6)] bg-[var(--c-hi)] p-2.5 text-[var(--c-hi-ink)]">
              <p className="px-2 text-[13px] font-semibold">
                {chosen.length} selected
              </p>
              {boardField && (
                <select
                  aria-label={`Change ${boardField.label.toLowerCase()} for the selected ${source.plural}`}
                  value=""
                  onChange={(e) => {
                    const to = e.target.value;
                    const label = choicesOf(boardField).find(
                      (c) => c.value === to,
                    )?.label;
                    change(
                      (s) =>
                        source.scope === "deals"
                          ? bulkUpdateDeals(s, chosen, boardField, to)
                          : bulkUpdateRecords(
                              s,
                              chosen,
                              source.scope,
                              boardField,
                              to,
                            ),
                      `Moved ${chosen.length} to ${label}`,
                    );
                    setPicked([]);
                  }}
                  className={`${inputClass} !w-auto px-3`}
                >
                  <option value="">
                    Change {boardField.label.toLowerCase()}
                  </option>
                  {choicesOf(boardField).map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Bulk edit field"
                  value={bulkFieldId}
                  onChange={(e) => {
                    setBulkFieldId(e.target.value);
                    setBulkVal(e.target.value ? "" : "");
                  }}
                  className={`${inputClass} !w-auto px-3`}
                >
                  <option value="">Bulk edit field…</option>
                  {editableFields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                  {source.scope === "deals" && (
                    <option value="tags">Tags (comma-separated)</option>
                  )}
                </select>

                {bulkFieldId === "tags" && (
                  <>
                    <input
                      type="text"
                      value={bulkVal}
                      onChange={(e) => setBulkVal(e.target.value)}
                      placeholder="vip, warm"
                      aria-label="Tags to set"
                      className={`${inputClass} !w-40 px-3`}
                    />
                    <PillButton
                      solid
                      onClick={() => {
                        const tags = bulkVal
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean);
                        change(
                          (s) => ({
                            ...s,
                            deals: s.deals.map((d) =>
                              chosen.includes(d.id)
                                ? { ...d, tags: [...new Set([...(d.tags ?? []), ...tags])] }
                                : d,
                            ),
                          }),
                          `Tagged ${chosen.length} ${chosen.length === 1 ? source.single : source.plural}`,
                        );
                        setBulkVal("");
                        setBulkFieldId("");
                        setPicked([]);
                      }}
                    >
                      Apply
                    </PillButton>
                  </>
                )}

                {activeBulkField && (
                  <>
                    {activeBulkField.type === "choice" ? (
                      <select
                        aria-label={`New ${activeBulkField.label}`}
                        value={bulkVal}
                        onChange={(e) => setBulkVal(e.target.value)}
                        className={`${inputClass} !w-auto px-3`}
                      >
                        <option value="">Pick {activeBulkField.label}</option>
                        {choicesOf(activeBulkField).map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    ) : activeBulkField.type === "yesno" ? (
                      <select
                        aria-label={`New ${activeBulkField.label}`}
                        value={bulkVal || "true"}
                        onChange={(e) => setBulkVal(e.target.value)}
                        className={`${inputClass} !w-auto px-3`}
                      >
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    ) : (
                      <input
                        type={
                          activeBulkField.type === "date"
                            ? "date"
                            : activeBulkField.type === "datetime"
                              ? "datetime-local"
                              : "text"
                        }
                        value={bulkVal}
                        onChange={(e) => setBulkVal(e.target.value)}
                        placeholder={
                          activeBulkField.type === "multiselect"
                            ? "Comma-separated values"
                            : `New ${activeBulkField.label}`
                        }
                        aria-label={`New ${activeBulkField.label}`}
                        className={`${inputClass} !w-44 px-3`}
                      />
                    )}
                    <PillButton solid onClick={applyBulkEdit}>
                      Apply
                    </PillButton>
                  </>
                )}
              </div>

              <div className="flex gap-2 sm:ml-auto">
                <PillButton onClick={() => remove(chosen)}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </PillButton>
                <PillButton onClick={() => setPicked([])}>Clear</PillButton>
              </div>
            </div>
          )}
          <div className="relative overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead className="text-[12px] text-[var(--c-muted)]">
                <tr>
                  <th className="w-9 pb-2">
                    <input
                      type="checkbox"
                      aria-label={`Select all ${source.plural}`}
                      checked={
                        shown.length > 0 && chosen.length === shown.length
                      }
                      onChange={(e) =>
                        setPicked(
                          e.target.checked ? shown.map((r) => r.id) : [],
                        )
                      }
                      className="h-4 w-4 accent-[var(--c-dark)]"
                    />
                  </th>
                  {columns.map((f) => (
                    <th
                      key={f.id}
                      aria-sort={
                        sort?.field !== f.id
                          ? undefined
                          : sort.desc
                            ? "descending"
                            : "ascending"
                      }
                      className="whitespace-nowrap pb-2 pr-3 font-medium"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          tune({
                            sort: {
                              field: f.id,
                              desc: sort?.field === f.id && !sort.desc,
                            },
                          })
                        }
                        className="min-h-8 px-2 hover:text-[var(--c-ink)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                      >
                        {f.label}
                        {sort?.field === f.id && (
                          <span aria-hidden="true">
                            {sort.desc ? " ↓" : " ↑"}
                          </span>
                        )}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-line)]">
                {shown.slice(0, limit).map((row) => {
                  const title = titleOf(source, row, state);
                  return (
                    <tr key={row.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${title}`}
                          checked={picked.includes(row.id)}
                          onChange={(e) =>
                            setPicked((p) =>
                              e.target.checked
                                ? [...p, row.id]
                                : p.filter((x) => x !== row.id),
                            )
                          }
                          className="h-4 w-4 accent-[var(--c-dark)]"
                        />
                      </td>
                      {columns.map((f, i) =>
                        i === 0 ? (
                          <td key={f.id} className="py-1.5 pr-3">
                            <button
                              type="button"
                              onClick={() => open(row.id)}
                              className="min-h-9 max-w-[240px] truncate px-2 text-left font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                            >
                              {title}
                            </button>
                          </td>
                        ) : (
                          <td
                            key={f.id}
                            className={`py-1.5 pr-3 ${WIDTH[f.type]}`}
                          >
                            <FieldInput
                              plain
                              field={f}
                              label={`${f.label} for ${title}`}
                              value={source.get(row, f.id)}
                              state={state}
                              currency={cur}
                              onOpenRelation={onOpenRelation}
                              onSave={(v) => {
                                const why = source.refuse?.(row.id, f, v);
                                if (why) {
                                  notify(why);
                                  return false;
                                }
                                change((s) => source.set(s, row.id, f, v));
                              }}
                            />
                          </td>
                        ),
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!shown.length && (
            <p className="py-8 text-center text-[14px] text-[var(--c-muted)]">
              {source.rows.length
                ? `No ${source.plural} match.`
                : `No ${source.plural} yet.`}
            </p>
          )}
          <PillButton className="mt-3" onClick={() => add()}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add {source.single}
          </PillButton>
        </Card>
      )}
      {shown.length > limit && (
        <div className="mt-3 text-center">
          <PillButton onClick={() => setLimit((n) => n + PAGE)}>
            Show more
          </PillButton>
        </div>
      )}

      {source.scope === "deals" && (
        <DuplicatesModal
          open={dupsOpen}
          close={() => setDupsOpen(false)}
          state={state}
          change={change}
        />
      )}
    </div>
  );
}

const WIDTH: Record<FieldDef["type"], string> = {
  text: "min-w-[190px]",
  number: "min-w-[90px]",
  money: "min-w-[120px]",
  percent: "min-w-[95px]",
  date: "min-w-[150px]",
  datetime: "min-w-[205px]",
  choice: "min-w-[180px]",
  multiselect: "min-w-[220px]",
  yesno: "min-w-[90px]",
  email: "min-w-[210px]",
  phone: "min-w-[165px]",
  url: "min-w-[200px]",
  relation: "min-w-[190px]",
  formula: "min-w-[120px]",
};

export const firstFilter = (field: FieldDef): Filter => ({
  field: field.id,
  op: opsFor(field.type)[0],
  value: field.type === "yesno" ? "true" : "",
});

/** One "field, comparison, value" line. Also used for the condition of an automation. */
export function FilterRow({
  fields,
  filter,
  onChange,
  onRemove,
  state,
}: {
  fields: FieldDef[];
  filter: Filter;
  onChange: (filter: Filter) => void;
  onRemove: () => void;
  state?: CrmState;
}) {
  const field = fields.find((f) => f.id === filter.field) ?? fields[0];
  const select = `${inputClass} px-3 sm:!w-auto`;

  const relationChoices =
    field.type === "relation" && state
      ? field.targetObject === "deals"
        ? state.deals.map((d) => ({ value: d.id, label: d.name }))
        : state.records
            .filter(
              (r) => !field.targetObject || r.object === field.targetObject,
            )
            .map((r) => {
              const obj = state.objects.find((o) => o.id === r.object);
              const firstId = obj?.fields[0]?.id ?? "name";
              return {
                value: r.id,
                label: String(r.values[firstId] ?? r.values.name ?? r.id),
              };
            })
      : [];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Field"
        value={field.id}
        onChange={(e) => {
          const next = fields.find((f) => f.id === e.target.value);
          if (next) onChange(firstFilter(next));
        }}
        className={select}
      >
        {fields.map((f) => (
          <option key={f.id} value={f.id}>
            {f.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Comparison"
        value={filter.op}
        onChange={(e) =>
          onChange({ ...filter, op: e.target.value as Filter["op"] })
        }
        className={select}
      >
        {opsFor(field.type).map((op) => (
          <option key={op} value={op}>
            {opLabel(op, field.type)}
          </option>
        ))}
      </select>
      {filter.op !== "empty" && filter.op !== "filled" && (
        <div className="min-w-0 flex-1 sm:max-w-[240px]">
          {field.type === "yesno" ||
          field.type === "choice" ||
          (field.type === "multiselect" && choicesOf(field).length > 0) ? (
            <select
              aria-label="Value"
              value={filter.value}
              onChange={(e) => onChange({ ...filter, value: e.target.value })}
              className={`${inputClass} px-3`}
            >
              {field.type === "yesno" ? (
                <>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </>
              ) : (
                <>
                  <option value="">Pick one</option>
                  {choicesOf(field).map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </>
              )}
            </select>
          ) : field.type === "relation" && relationChoices.length > 0 ? (
            <select
              aria-label="Value"
              value={filter.value}
              onChange={(e) => onChange({ ...filter, value: e.target.value })}
              className={`${inputClass} px-3`}
            >
              <option value="">Pick a linked record</option>
              {relationChoices.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              aria-label="Value"
              type={
                field.type === "date"
                  ? "date"
                  : field.type === "datetime"
                    ? "datetime-local"
                    : field.type === "number" ||
                        field.type === "money" ||
                        field.type === "percent"
                      ? "number"
                      : "text"
              }
              step="any"
              value={filter.value}
              onChange={(e) => onChange({ ...filter, value: e.target.value })}
              className={`${inputClass} px-3`}
            />
          )}
        </div>
      )}
      <PillButton
        aria-label={`Remove the ${field.label} filter`}
        className="!px-3"
        onClick={onRemove}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </PillButton>
    </div>
  );
}

/* ------------------------------------------------------------------- Board */

function Board<T extends { id: string }>({
  source,
  boardField,
  rows,
  limit,
  change,
  open,
  add,
  card,
  narrowed,
  currency,
  state,
}: {
  source: ListSource<T>;
  boardField: FieldDef;
  rows: T[];
  limit: number;
  change: (fn: (s: CrmState) => CrmState, notice?: string) => void;
  open: (id: string) => void;
  add: (column?: string) => void;
  card: (row: T) => ReactNode;
  narrowed: boolean;
  currency: CurrencyCode;
  state: CrmState;
}) {
  const reduced = useReducedMotion();
  const [over, setOver] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const dragId = useRef<string | null>(null);

  const choices = choicesOf(boardField);
  const at = (row: T) => String(source.get(row, boardField.id) ?? "");
  const loose = rows.filter((r) => !choices.some((c) => c.value === at(r)));
  const columns = loose.length
    ? [{ value: "", label: `No ${boardField.label.toLowerCase()}` }, ...choices]
    : choices;
  const money = source.fields.find((f) => f.type === "money");

  const move = (id: string, to: string) =>
    change((s) => source.set(s, id, boardField, to || undefined));

  function shift(row: T, by: number) {
    const next = choices[choices.findIndex((c) => c.value === at(row)) + by];
    if (!next) return;
    move(row.id, next.value);
    setStatus(`${titleOf(source, row, state)} moved to ${next.label}`);
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById(`card-${row.id}`)?.focus(),
      ),
    );
  }

  return (
    <>
      <p className="sr-only" role="status">
        {status}
      </p>
      <p className="mb-2 hidden text-[12px] text-[var(--c-muted)] lg:block">
        Drag a card, or focus it and press ← →
      </p>
      <div className="relative -mx-1 grid snap-x auto-cols-[minmax(250px,82%)] grid-flow-col gap-3 overflow-x-auto px-1 pb-2 sm:auto-cols-[minmax(230px,1fr)]">
        {columns.map((c) => {
          const list = c.value ? rows.filter((r) => at(r) === c.value) : loose;
          return (
            <section
              key={c.value}
              aria-label={c.label}
              data-stage={c.value}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(c.value);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node))
                  setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                if (dragId.current) move(dragId.current, c.value);
                dragId.current = null;
              }}
              className={`min-h-[380px] snap-start rounded-[var(--c-r)] p-2 transition-colors ${over === c.value ? "bg-[var(--c-hi)]" : "bg-[color-mix(in_oklab,var(--c-card)_55%,transparent)]"}`}
            >
              <h2 className="flex items-center justify-between gap-2 py-1 pl-2 text-[13px] font-semibold">
                <span className="min-w-0 flex-1 truncate">
                  {c.label}{" "}
                  <span className="font-normal text-[var(--c-muted)]">
                    {list.length}
                  </span>
                </span>
                {money && (
                  <span className="shrink-0 tabular-nums">
                    {formatMoneyShort(
                      list.reduce(
                        (n, r) => n + Number(source.get(r, money.id) ?? 0),
                        0,
                      ),
                      currency,
                    )}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Add ${source.single} to ${c.label}`}
                  title={`Add ${source.single}`}
                  onClick={() => add(c.value || undefined)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-[var(--c-card)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </h2>
              <ul className="space-y-2">
                {list.slice(0, limit).map((row) => (
                  <motion.li
                    key={row.id}
                    layout={!reduced}
                    layoutId={reduced ? undefined : `card-${row.id}`}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  >
                    <div
                      id={`card-${row.id}`}
                      role="button"
                      tabIndex={0}
                      draggable
                      onDragStart={(e) => {
                        dragId.current = row.id;
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", row.id);
                      }}
                      onDragEnd={() => setOver(null)}
                      onClick={() => open(row.id)}
                      onKeyDown={(e) => {
                        const by =
                          e.key === "ArrowRight"
                            ? 1
                            : e.key === "ArrowLeft"
                              ? -1
                              : 0;
                        if (!by && e.key !== "Enter" && e.key !== " ") return;
                        e.preventDefault();
                        if (by) shift(row, by);
                        else open(row.id);
                      }}
                      className="cursor-grab rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-card)] p-3.5 transition-shadow hover:shadow-[0_10px_24px_-14px_rgba(0,0,0,0.4)] active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)]"
                    >
                      {card(row)}
                    </div>
                  </motion.li>
                ))}
              </ul>
              {!list.length && (
                <p className="px-2 py-6 text-center text-[13px] text-[var(--c-muted)]">
                  {narrowed ? "No match" : "Drop a card here"}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

/** The card for records other than people: title, then the filled-in fields. */
export function RecordCard<T extends { id: string }>({
  source,
  row,
  state,
  currency,
}: {
  source: ListSource<T>;
  row: T;
  state?: CrmState;
  currency?: CurrencyCode;
}) {
  const cur = currency ?? state?.settings?.currency ?? "USD";
  const lines = source.fields
    .slice(1)
    .filter((f) => f.id !== source.boardField?.id)
    .map((f) => ({
      f,
      text: formatValue(f, source.get(row, f.id), state, cur),
    }))
    .filter((l) => l.text)
    .slice(0, 4);
  return (
    <>
      <p className="text-[14px] font-semibold leading-snug">
        {titleOf(source, row, state)}
      </p>
      <dl className="mt-2 space-y-1 text-[12px]">
        {lines.map(({ f, text }) => (
          <div key={f.id} className="flex justify-between gap-3">
            <dt className="shrink-0 text-[var(--c-muted)]">{cap(f.label)}</dt>
            <dd className="min-w-0 truncate font-medium">{text}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

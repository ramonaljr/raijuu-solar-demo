"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  Layers,
  ListTodo,
  MessageSquare,
  Phone,
  Play,
  Search,
} from "lucide-react";
import type { CrmBackendMode, CrmCapabilities } from "./adapters";
import { CalendarView } from "./calendar-view";
import { ConnectionsView } from "./connections-view";
import { InboxView } from "./inbox-view";
import { ActionOutputModal, DealFields, StagePath } from "./panels";
import { RecordCard, RecordList } from "./record-list";
import { RevenueChart } from "./revenue-chart";
import { dealSource, objectSource } from "./sources";
import {
  COMPANIES,
  ago,
  companies,
  day,
  findDuplicates,
  stageKind,
  updateSettings,
} from "./store";
import { TaskCheck } from "./tasks-view";
import { Workflows } from "./workflows";
import {
  Avatar,
  Card,
  CountUp,
  PillButton,
  Score,
  inputClass,
  lastMessage,
  needsReply,
} from "./ui";
import {
  formatMoney,
  formatMoneyShort,
  type CrmConfig,
  type CrmDeal,
  type CrmState,
  type CurrencyCode,
  type FieldValues,
  type ObjectDef,
} from "./types";
import type { FileStore } from "./files";

export type CrmView =
  | "overview"
  | "dashboards"
  | "pipeline"
  | "contacts"
  | "tasks"
  | "inbox"
  | "calendar"
  | "automations"
  | "connections"
  | "settings"
  | `object:${string}`;

/** Everything a screen may need. Config is only read, never written. */
export interface ViewProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: CrmConfig<any>;
  state: CrmState;
  deals: CrmDeal[];
  selected: CrmDeal | null;
  select: (id: string) => void;
  openDeal: (id: string) => void;
  openRecord: (id: string) => void;
  /** Opens the form for a new record. `scope` is "deals" or an object id. */
  openNew: (scope: string, values?: FieldValues) => void;
  go: (view: CrmView) => void;
  /** Changes the data. With a notice, people see it and can undo. */
  change: (fn: (s: CrmState) => CrmState, notice?: string) => void;
  notify: (text: string) => void;
  files: FileStore;
  addSample: () => void;
  reset: () => void;
  /** Optional v3 runtime & backup hooks passed by crm-shell.tsx */
  mode?: CrmBackendMode;
  capabilities?: CrmCapabilities;
  userRole?: "admin" | "staff";
  clearSampleData?: () => void;
  exportBackupJson?: () => string;
  importBackupJson?: (json: string) => { ok: boolean; error?: string };
}

const dealAge = (deal: CrmDeal) =>
  deal.createdAt ? ago(deal.createdAt) : deal.age;

/* ---------------------------------------------------------------- Overview */

export function Overview({
  config,
  state,
  deals,
  openDeal,
  go,
  select,
  change,
  notify,
}: ViewProps) {
  const [sheet, setSheet] = useState<{ title: string; content: string } | null>(
    null,
  );
  const currency: CurrencyCode =
    state.settings?.currency ?? config.currency ?? "USD";
  const money = (n: number) => formatMoney(n, currency);
  const moneyShort = (n: number) => formatMoneyShort(n, currency);

  const stageById = new Map(state.stages.map((s) => [s.id, s]));
  const hasExplicitWon = state.stages.some((s) => stageKind(s) === "won");
  const lastStageId = state.stages[state.stages.length - 1].id;

  const wonDeals = deals.filter((d) => {
    const st = stageById.get(d.stage);
    return hasExplicitWon ? stageKind(st) === "won" : d.stage === lastStageId;
  });
  const lostDeals = deals.filter(
    (d) => stageKind(stageById.get(d.stage)) === "lost",
  );
  const closedCount = wonDeals.length + lostDeals.length;
  const closedWonValue = wonDeals.reduce((s, d) => s + d.value, 0);
  const winRate =
    closedCount > 0
      ? (wonDeals.length / closedCount) * 100
      : deals.length > 0
        ? (wonDeals.length / deals.length) * 100
        : 0;

  const openDeals = deals.filter(
    (d) => stageKind(stageById.get(d.stage)) === "open",
  );
  const total = openDeals.reduce((s, d) => s + d.value, 0);
  const weighted = openDeals.reduce(
    (s, d) => s + d.value * (stageById.get(d.stage)?.odds ?? 0),
    0,
  );
  const avg = deals.length
    ? deals.reduce((s, d) => s + d.score, 0) / deals.length
    : 0;

  const tiles = [
    {
      label: "Open pipeline",
      value: total,
      format: money,
      note: `${openDeals.length} open · Weighted ${moneyShort(weighted)}`,
      tone: "bg-[var(--c-a)] text-[var(--c-a-ink)]",
      view: "pipeline" as const,
    },
    {
      label: "Closed won",
      value: closedWonValue,
      format: money,
      note: `${wonDeals.length} won ${wonDeals.length === 1 ? "deal" : "deals"}`,
      tone: "bg-[var(--c-b)] text-[var(--c-b-ink)]",
      view: "pipeline" as const,
    },
    {
      label: "Win rate",
      value: winRate,
      format: (n: number) => `${Math.round(n)}%`,
      note:
        closedCount > 0
          ? `${wonDeals.length} won of ${closedCount} closed`
          : `${wonDeals.length} of ${deals.length} ${config.people}`,
      tone: "bg-[var(--c-dark)] text-[var(--c-dark-ink)]",
      view: "contacts" as const,
    },
    {
      label: "Average lead score",
      value: avg,
      format: (n: number) => `${Math.round(n)}`,
      note: "Out of 100",
      tone: "bg-[var(--c-hi)] text-[var(--c-hi-ink)]",
      view: "contacts" as const,
    },
  ];

  const due = state.tasks.filter((t) => t.due && t.due <= day());
  const openTasks = due.filter((t) => !t.done).length;
  const max = Math.max(
    1,
    ...state.stages.map((s) =>
      deals.filter((d) => d.stage === s.id).reduce((n, d) => n + d.value, 0),
    ),
  );

  const extras = config.overviewExtras ?? [];
  const extraToneClass = (tone?: string) => {
    switch (tone) {
      case "accent":
        return "bg-[var(--c-a)] text-[var(--c-a-ink)]";
      case "positive":
        return "bg-[var(--c-b)] text-[var(--c-b-ink)]";
      case "warning":
        return "bg-[var(--c-hi)] text-[var(--c-hi-ink)]";
      default:
        return "bg-[var(--c-card)] text-[var(--c-ink)]";
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map((t, i) => (
          <motion.button
            key={t.label}
            type="button"
            onClick={() => go(t.view)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: i * 0.06 }}
            className={`group flex min-h-[132px] flex-col justify-between rounded-[var(--c-r)] p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)] sm:p-5 ${t.tone}`}
          >
            <span className="flex items-start justify-between gap-2 text-[13px] font-medium">
              {t.label}
              <ArrowUpRight
                className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
            <span>
              <span className="block text-[clamp(1.35rem,2.4vw,2rem)] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                <CountUp value={t.value} format={t.format} />
              </span>
              <span className="mt-2 block text-[12px] opacity-90">{t.note}</span>
            </span>
          </motion.button>
        ))}
      </div>

      {/* Industry-specific Overview Extra Cards */}
      {extras.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {extras.map((ext) => {
            const action = (
              ext as typeof ext & {
                action?: {
                  label: string;
                  run: (s: CrmState) => { title: string; content: string };
                };
              }
            ).action;
            return (
              <section
                key={ext.id}
                className={`flex flex-col justify-between rounded-[var(--c-r)] p-4 ${extraToneClass(ext.tone)}`}
              >
                <div>
                  <p className="text-[12px] font-medium opacity-80">
                    {ext.label}
                  </p>
                  <p className="mt-2 text-[1.4rem] font-semibold leading-none tracking-[-0.02em] tabular-nums">
                    {ext.value(state)}
                  </p>
                  {ext.detail && (
                    <p className="mt-1.5 text-[12px] opacity-80">
                      {ext.detail(state)}
                    </p>
                  )}
                </div>
                {action && (
                  <button
                    type="button"
                    onClick={() => setSheet(action.run(state))}
                    className="mt-3 inline-flex w-fit items-center gap-1 rounded-[var(--c-p)] border border-current/25 bg-black/5 px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    {action.label}
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[1.9fr_1fr]">
        <RevenueChart
          monthly={config.monthly}
          target={state.settings?.monthlyTarget ?? config.monthlyTarget}
          state={state}
          config={config}
          currency={currency}
          onTargetChange={(monthlyTarget) =>
            change(
              (s) => updateSettings(s, { monthlyTarget }),
              "Monthly target updated",
            )
          }
        />
        <Card
          title="Today"
          note={`${openTasks} to go`}
          action={<PillButton onClick={() => go("tasks")}>All tasks</PillButton>}
        >
          <ul className="space-y-1">
            {due.slice(0, 6).map((t) => {
              const deal = deals.find((d) => d.id === t.dealId);
              const Icon = !deal
                ? ListTodo
                : needsReply(deal)
                  ? MessageSquare
                  : deal.slot
                    ? CalendarDays
                    : Phone;
              return (
                <li key={t.id} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => (deal ? openDeal(deal.id) : go("tasks"))}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--c-hi)] text-[var(--c-hi-ink)]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block truncate text-[14px] font-medium ${t.done ? "text-[var(--c-muted)] line-through" : ""}`}
                      >
                        {t.title}
                      </span>
                      {deal && (
                        <span className="block truncate text-[12px] text-[var(--c-muted)]">
                          {deal.slot ?? deal.title}
                        </span>
                      )}
                    </span>
                  </button>
                  <TaskCheck task={t} change={change} />
                </li>
              );
            })}
          </ul>
          {!due.length && (
            <p className="py-6 text-center text-[14px] text-[var(--c-muted)]">
              Nothing due today.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Pipeline by stage" note={moneyShort(total)}>
          <ul className="space-y-3">
            {state.stages.map((s) => {
              const list = deals.filter((d) => d.stage === s.id);
              const sum = list.reduce((n, d) => n + d.value, 0);
              return (
                <li key={s.id}>
                  <div className="flex justify-between gap-3 text-[13px]">
                    <span className="truncate font-medium">{s.label}</span>
                    <span className="shrink-0 tabular-nums text-[var(--c-muted)]">
                      {list.length} · {moneyShort(sum)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--c-bg)]">
                    <motion.div
                      className="h-full origin-left rounded-full bg-[var(--c-chart)]"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: sum / max }}
                      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Biggest open deals">
          <ul className="divide-y divide-[var(--c-line)]">
            {[...openDeals]
              .sort((a, b) => b.value - a.value)
              .slice(0, 5)
              .map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => openDeal(d.id)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium">
                        {d.name}
                      </span>
                      <span className="block truncate text-[12px] text-[var(--c-muted)]">
                        {d.title}
                      </span>
                    </span>
                    <span className="shrink-0 text-[14px] font-semibold tabular-nums">
                      {money(d.value)}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </Card>
        <Card title="Latest messages" className="md:col-span-2 xl:col-span-1">
          <ul className="space-y-1">
            {deals.slice(0, 4).map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => {
                    select(d.id);
                    go("inbox");
                  }}
                  className="flex min-h-12 w-full items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                >
                  <Avatar name={d.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2 text-[14px] font-medium">
                      <span className="truncate">{d.name}</span>
                      <span className="shrink-0 text-[12px] font-normal text-[var(--c-muted)]">
                        {dealAge(d)}
                      </span>
                    </span>
                    <span className="block truncate text-[12px] text-[var(--c-muted)]">
                      {lastMessage(d)?.text ?? "No messages yet"}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {sheet && (
        <ActionOutputModal
          title={sheet.title}
          content={sheet.content}
          onClose={() => setSheet(null)}
          notify={notify}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Pipeline */

export function Pipeline(props: ViewProps) {
  const { config, state, change, notify, openDeal, openRecord, openNew } = props;
  const currency: CurrencyCode =
    state.settings?.currency ?? config.currency ?? "USD";
  return (
    <RecordList
      source={dealSource(state, config)}
      state={state}
      change={change}
      notify={notify}
      open={openDeal}
      currency={currency}
      savedViews={config.savedViews}
      onOpenRelation={(target, id) =>
        target === "deals" ? openDeal(id) : openRecord(id)
      }
      add={(stage) => openNew("deals", stage ? { stage } : {})}
      card={(d) => <DealCard deal={d} currency={currency} />}
    />
  );
}

function DealCard({
  deal,
  currency,
}: {
  deal: CrmDeal;
  currency: CurrencyCode;
}) {
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-[14px] font-semibold leading-snug">
          {deal.name}
          <span className="mt-0.5 line-clamp-2 block text-[12px] font-normal text-[var(--c-muted)]">
            {deal.title}
          </span>
        </p>
        <Score score={deal.score} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[15px] font-semibold tabular-nums">
          {formatMoney(deal.value, currency)}
        </span>
        <span className="flex min-w-0 items-center gap-2 text-[12px] text-[var(--c-muted)]">
          <span className="truncate">{dealAge(deal)}</span>
          {deal.owner && <Avatar name={deal.owner} size={26} />}
        </span>
      </div>
    </>
  );
}

/** Any record type other than people */
export function Records({
  object,
  ...props
}: ViewProps & { object: ObjectDef }) {
  const { config, state, change, notify, openDeal, openRecord, openNew } = props;
  const source = objectSource(state, config, object);
  const currency: CurrencyCode =
    state.settings?.currency ?? config.currency ?? "USD";
  return (
    <RecordList
      source={source}
      state={state}
      change={change}
      notify={notify}
      open={openRecord}
      currency={currency}
      savedViews={config.savedViews}
      onOpenRelation={(target, id) =>
        target === "deals" ? openDeal(id) : openRecord(id)
      }
      add={(column) =>
        openNew(
          object.id,
          column && source.boardField ? { [source.boardField.id]: column } : {},
        )
      }
      card={(r) => (
        <RecordCard source={source} row={r} state={state} currency={currency} />
      )}
    />
  );
}

/* ---------------------------------------------------------------- Contacts */

export function Contacts(props: ViewProps) {
  const { config, state, deals, selected, select, openRecord, go, change } =
    props;
  const [query, setQuery] = useState("");
  const currency: CurrencyCode =
    state.settings?.currency ?? config.currency ?? "USD";

  const duplicateGroups = useMemo(() => findDuplicates(state), [state]);

  const shown = deals.filter((d) =>
    `${d.name} ${d.company ?? ""} ${d.email ?? ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  // Linked companies & custom object records for the selected contact
  const linkedCompanies = useMemo(() => {
    if (!selected) return [];
    const allCo = companies(state);
    const idSet = new Set(selected.companyIds ?? []);
    const primaryKey = (selected.company ?? "").trim().toLowerCase();
    return allCo.filter(
      (c) =>
        idSet.has(c.id) ||
        (primaryKey &&
          String(c.values.name ?? "").trim().toLowerCase() === primaryKey),
    );
  }, [state, selected]);

  const linkedRecords = useMemo(() => {
    if (!selected) return [];
    return state.records.filter(
      (r) => r.object !== COMPANIES && r.dealId === selected.id,
    );
  }, [state, selected]);

  return (
    <div className="grid gap-3 lg:grid-cols-[300px_1fr] xl:grid-cols-[300px_1fr_320px]">
      <Card className="lg:row-span-2 xl:row-span-1">
        {duplicateGroups.length > 0 && (
          <button
            type="button"
            onClick={() => go("pipeline")}
            className="mb-3 flex w-full items-center justify-between gap-2 rounded-[calc(var(--c-r)*0.55)] border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-left text-[12px] font-semibold transition-colors hover:bg-amber-500/20"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              {duplicateGroups.length} duplicate{" "}
              {duplicateGroups.length === 1 ? "group" : "groups"}
            </span>
            <span className="underline underline-offset-2">Review</span>
          </button>
        )}

        <div className="relative mb-3">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--c-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${config.people}`}
            aria-label={`Search ${config.people}`}
            className={`${inputClass} pl-10 pr-4`}
          />
        </div>
        <ul className="relative max-h-[260px] space-y-1 overflow-y-auto lg:max-h-[640px]">
          {shown.map((d) => (
            <li key={d.id}>
              <PersonRow
                deal={d}
                active={selected?.id === d.id}
                select={select}
              />
            </li>
          ))}
        </ul>
        {!shown.length && (
          <p className="py-6 text-center text-[13px] text-[var(--c-muted)]">
            Nobody matches.
          </p>
        )}
      </Card>

      {!selected && <NoPeople {...props} />}
      {selected && (
        <>
          <Card title="Details">
            <DealFields
              config={config}
              state={state}
              change={change}
              deal={selected}
              onOpenRelation={(target, id) =>
                target === "deals" ? props.openDeal(id) : openRecord(id)
              }
            />
          </Card>
          <div className="space-y-3">
            <section className="rounded-[var(--c-r)] bg-[var(--c-hi)] p-5 text-center text-[var(--c-hi-ink)]">
              <div className="flex justify-center">
                <Avatar name={selected.name} size={84} />
              </div>
              <h2 className="mt-3 font-[family-name:var(--c-head)] text-[1.5rem] leading-tight">
                {selected.name}
              </h2>
              <p className="mt-1 text-[13px]">{selected.title}</p>
              <p className="mt-3 text-[1.6rem] font-semibold tabular-nums">
                {formatMoney(selected.value, currency)}
              </p>
              <p className="text-[12px]">{config.valueLabel}</p>
              <PillButton
                solid
                className="mt-4 w-full"
                onClick={() => {
                  select(selected.id);
                  go("inbox");
                }}
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Open messages
              </PillButton>
            </section>

            <Card title="Stage">
              <StagePath state={state} deal={selected} change={change} />
            </Card>

            {(linkedCompanies.length > 0 || linkedRecords.length > 0) && (
              <Card
                title="Linked records"
                note={`${linkedCompanies.length + linkedRecords.length}`}
              >
                <ul className="space-y-1.5">
                  {linkedCompanies.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => openRecord(c.id)}
                        className="flex w-full items-center gap-2.5 rounded-[calc(var(--c-r)*0.5)] bg-[var(--c-bg)] px-3 py-2 text-left text-[13px] transition-colors hover:opacity-85"
                      >
                        <Building2
                          className="h-4 w-4 shrink-0 text-[var(--c-muted)]"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {String(c.values.name ?? "Company")}
                        </span>
                        <span className="text-[11px] text-[var(--c-muted)]">
                          Company
                        </span>
                      </button>
                    </li>
                  ))}
                  {linkedRecords.map((r) => {
                    const obj = state.objects.find((o) => o.id === r.object);
                    const titleKey = obj?.fields[0]?.id ?? "name";
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => openRecord(r.id)}
                          className="flex w-full items-center gap-2.5 rounded-[calc(var(--c-r)*0.5)] bg-[var(--c-bg)] px-3 py-2 text-left text-[13px] transition-colors hover:opacity-85"
                        >
                          <Layers
                            className="h-4 w-4 shrink-0 text-[var(--c-muted)]"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1 truncate font-medium">
                            {String(r.values[titleKey] ?? obj?.single ?? r.id)}
                          </span>
                          <span className="text-[11px] text-[var(--c-muted)]">
                            {obj?.single ?? r.object}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function NoPeople({ config, openNew }: Pick<ViewProps, "config" | "openNew">) {
  return (
    <Card>
      <p className="text-[14px] text-[var(--c-muted)]">
        No {config.people} yet.
      </p>
      <PillButton solid className="mt-3" onClick={() => openNew("deals")}>
        Add {config.person}
      </PillButton>
    </Card>
  );
}

function PersonRow({
  deal,
  active,
  select,
}: {
  deal: CrmDeal;
  active: boolean;
  select: (id: string) => void;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      onClick={() => select(deal.id)}
      className={`flex w-full items-center gap-3 rounded-[calc(var(--c-r)*0.7)] p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-ink)] ${active ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : "hover:bg-[var(--c-bg)]"}`}
    >
      <Avatar name={deal.name} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2 text-[14px] font-semibold">
          <span className="truncate">{deal.name}</span>
          {needsReply(deal) && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--c-b)] ring-1 ring-current">
              <span className="sr-only">Waiting for a reply</span>
            </span>
          )}
        </span>
        <span
          className={`block truncate text-[12px] ${active ? "opacity-80" : "text-[var(--c-muted)]"}`}
        >
          {lastMessage(deal)?.text ?? deal.title}
        </span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------- Inbox */

export function Inbox(props: ViewProps) {
  return <InboxView {...props} />;
}

/* ---------------------------------------------------------------- Calendar */

export function Calendar(props: ViewProps) {
  return <CalendarView {...props} />;
}

/* ------------------------------------------------------------- Automations */

export function Automations(props: ViewProps) {
  const { config, addSample } = props;
  const [step, setStep] = useState(-1);
  const running = step >= 0 && step < config.steps.length;

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setStep((s) => s + 1), 800);
    return () => window.clearTimeout(t);
  }, [running, step]);

  return (
    <div className="grid items-start gap-3 xl:grid-cols-2">
      <Workflows {...props} />
      <Card
        title="From the form to the calendar"
        action={
          <PillButton
            solid
            disabled={running}
            onClick={() => {
              setStep(0);
              addSample();
            }}
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {running ? "Running" : "Run a test lead"}
          </PillButton>
        }
      >
        <ol className="relative">
          {config.steps.map((s, i) => {
            const passed = step > i;
            const now = step === i;
            return (
              <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
                {i < config.steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 overflow-hidden bg-[var(--c-line)]"
                  >
                    <span
                      className={`block h-full w-full origin-top bg-[var(--c-chart)] transition-transform duration-500 ${passed ? "scale-y-100" : "scale-y-0"}`}
                    />
                  </span>
                )}
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold transition-colors duration-300 ${passed ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : now ? "bg-[var(--c-a)] text-[var(--c-a-ink)]" : "bg-[var(--c-bg)]"}`}
                >
                  {passed ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    i + 1
                  )}
                </span>
                <div className="pt-1.5">
                  <h3 className="text-[15px] font-semibold">{s.title}</h3>
                  <p className="mt-1 max-w-xl text-[14px] leading-relaxed text-[var(--c-muted)]">
                    {s.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-6 text-[13px] text-[var(--c-muted)]" role="status">
          {step >= config.steps.length
            ? "Done. The test lead is in the pipeline."
            : "This is a demo. No text messages or emails are sent."}
        </p>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------- Connections */

export function Connections(props: ViewProps) {
  return <ConnectionsView {...props} />;
}

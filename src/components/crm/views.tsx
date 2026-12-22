"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ListTodo,
  MessageSquare,
  Phone,
  Play,
  Search,
  Send,
} from "lucide-react";
import { toGhlContact, toGhlOpportunity } from "@/lib/ghl";
import { DealFields, StagePath } from "./panels";
import { RecordCard, RecordList } from "./record-list";
import { RevenueChart } from "./revenue-chart";
import { dealSource, objectSource } from "./sources";
import { ago, day, say } from "./store";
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
  usd,
  usdShort,
  type CrmConfig,
  type CrmDeal,
  type CrmState,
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
}: ViewProps) {
  const last = state.stages[state.stages.length - 1].id;
  const total = deals.reduce((s, d) => s + d.value, 0);
  const weighted = deals.reduce(
    (s, d) =>
      s + d.value * (state.stages.find((x) => x.id === d.stage)?.odds ?? 0),
    0,
  );
  const reached = deals.filter((d) => d.stage === last).length;
  const avg = deals.length
    ? deals.reduce((s, d) => s + d.score, 0) / deals.length
    : 0;

  const tiles = [
    {
      label: "Total pipeline",
      value: total,
      format: usd,
      note: `${deals.length} open deals`,
      tone: "bg-[var(--c-a)] text-[var(--c-a-ink)]",
      view: "pipeline" as const,
    },
    {
      label: "Weighted pipeline",
      value: weighted,
      format: usd,
      note: "Value times stage odds",
      tone: "bg-[var(--c-b)] text-[var(--c-b-ink)]",
      view: "pipeline" as const,
    },
    {
      label: state.stages[state.stages.length - 1].label,
      value: deals.length ? (reached / deals.length) * 100 : 0,
      format: (n: number) => `${Math.round(n)}%`,
      note: `${reached} of ${deals.length} ${config.people}`,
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
  const open = due.filter((t) => !t.done).length;
  const max = Math.max(
    1,
    ...state.stages.map((s) =>
      deals.filter((d) => d.stage === s.id).reduce((n, d) => n + d.value, 0),
    ),
  );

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
              <span className="mt-2 block text-[12px] opacity-90">
                {t.note}
              </span>
            </span>
          </motion.button>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.9fr_1fr]">
        <RevenueChart monthly={config.monthly} target={config.monthlyTarget} />
        <Card
          title="Today"
          note={`${open} to go`}
          action={
            <PillButton onClick={() => go("tasks")}>All tasks</PillButton>
          }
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
        <Card title="Pipeline by stage" note={usdShort(total)}>
          <ul className="space-y-3">
            {state.stages.map((s) => {
              const list = deals.filter((d) => d.stage === s.id);
              const sum = list.reduce((n, d) => n + d.value, 0);
              return (
                <li key={s.id}>
                  <div className="flex justify-between gap-3 text-[13px]">
                    <span className="truncate font-medium">{s.label}</span>
                    <span className="shrink-0 tabular-nums text-[var(--c-muted)]">
                      {list.length} · {usdShort(sum)}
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
            {[...deals]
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
                      {usd(d.value)}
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
    </div>
  );
}

/* ---------------------------------------------------------------- Pipeline */

export function Pipeline(props: ViewProps) {
  const { config, state, change, notify, openDeal, openNew } = props;
  return (
    <RecordList
      source={dealSource(state, config)}
      state={state}
      change={change}
      notify={notify}
      open={openDeal}
      add={(stage) => openNew("deals", stage ? { stage } : {})}
      card={(d) => <DealCard deal={d} />}
    />
  );
}

function DealCard({ deal }: { deal: CrmDeal }) {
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
          {usd(deal.value)}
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
  const { config, state, change, notify, openRecord, openNew } = props;
  const source = objectSource(state, config, object);
  return (
    <RecordList
      source={source}
      state={state}
      change={change}
      notify={notify}
      open={openRecord}
      add={(column) =>
        openNew(
          object.id,
          column && source.boardField ? { [source.boardField.id]: column } : {},
        )
      }
      card={(r) => <RecordCard source={source} row={r} />}
    />
  );
}

/* ---------------------------------------------------------------- Contacts */

export function Contacts(props: ViewProps) {
  const { config, state, deals, selected, select, go, change } = props;
  const [query, setQuery] = useState("");
  const shown = deals.filter((d) =>
    `${d.name} ${d.company ?? ""} ${d.email ?? ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="grid gap-3 lg:grid-cols-[300px_1fr] xl:grid-cols-[300px_1fr_320px]">
      <Card className="lg:row-span-2 xl:row-span-1">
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
                {usd(selected.value)}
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

export function Inbox({
  config,
  deals,
  selected,
  select,
  openDeal,
  openNew,
  change,
}: ViewProps) {
  const [draft, setDraft] = useState("");
  const [typingFor, setTypingFor] = useState<string | null>(null);
  const log = useRef<HTMLDivElement | null>(null);
  const timer = useRef<number | null>(null);
  const count = selected?.messages.length ?? 0;

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, selected?.id, typingFor]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function ask(deal: CrmDeal, text: string, reply: string) {
    if (typingFor) return;
    change((s) => say(s, deal.id, "in", text));
    setTypingFor(deal.id);
    timer.current = window.setTimeout(() => {
      change((s) => say(s, deal.id, "auto", reply));
      setTypingFor(null);
    }, 1100);
  }

  function send() {
    if (!selected || !draft.trim()) return;
    change((s) => say(s, selected.id, "out", draft.trim()));
    setDraft("");
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[320px_1fr]">
      <Card>
        <ul className="relative max-h-[220px] space-y-1 overflow-y-auto lg:max-h-[620px]">
          {deals.map((d) => (
            <li key={d.id}>
              <PersonRow
                deal={d}
                active={selected?.id === d.id}
                select={select}
              />
            </li>
          ))}
        </ul>
      </Card>
      {!selected && <NoPeople config={config} openNew={openNew} />}
      {selected && (
        <Card className="flex min-h-[560px] flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--c-line)] pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={selected.name} size={44} />
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-semibold">
                  {selected.name}
                </h2>
                <p className="truncate text-[13px] text-[var(--c-muted)]">
                  {selected.title}
                </p>
              </div>
            </div>
            <PillButton onClick={() => openDeal(selected.id)}>
              Open profile
            </PillButton>
          </div>

          <div
            ref={log}
            role="log"
            aria-label={`Messages with ${selected.name}`}
            tabIndex={0}
            className="max-h-[420px] min-h-[240px] flex-1 space-y-3 overflow-y-auto py-4 focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
          >
            {selected.messages.map((m) =>
              m.role === "system" ? (
                <p
                  key={m.id}
                  className="text-center text-[12px] text-[var(--c-muted)]"
                >
                  {m.text}
                </p>
              ) : (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${m.role === "in" ? "justify-start" : "justify-end"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-[calc(var(--c-r)*0.8)] px-4 py-3 text-[14px] leading-relaxed sm:max-w-[70%] ${m.role === "in" ? "bg-[var(--c-bg)]" : "bg-[var(--c-a)] text-[var(--c-a-ink)]"}`}
                  >
                    {m.text}
                    <span className="mt-1 block text-[12px] opacity-80">
                      {m.role === "in"
                        ? selected.name.split(" ")[0]
                        : m.role === "auto"
                          ? "Automatic reply"
                          : "You"}
                      {" · "}
                      {m.time}
                    </span>
                  </div>
                </motion.div>
              ),
            )}
            {typingFor === selected.id && (
              <p className="text-right text-[13px] text-[var(--c-muted)]">
                Writing an automatic reply…
              </p>
            )}
          </div>

          <div className="border-t border-[var(--c-line)] pt-4">
            <p className="mb-2 text-[12px] text-[var(--c-muted)]">
              Try a {config.person} message
            </p>
            <div className="mb-3 flex flex-wrap gap-2">
              {config.asks.map((a) => (
                <PillButton
                  key={a.text}
                  disabled={typingFor !== null}
                  className="!whitespace-normal py-2 text-left"
                  onClick={() => ask(selected, a.text, a.reply(selected))}
                >
                  {a.text}
                </PillButton>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Reply to ${selected.name.split(" ")[0]}`}
                aria-label={`Reply to ${selected.name}`}
                className={`${inputClass} px-4`}
              />
              <PillButton solid type="submit" disabled={!draft.trim()}>
                <Send className="h-4 w-4" aria-hidden="true" />
                Send
              </PillButton>
            </form>
          </div>
        </Card>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Calendar */

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const HOURS = Array.from({ length: 10 }, (_, i) => i + 9);

function parseSlot(slot: string) {
  const text = slot.toLowerCase();
  const day = DAYS.findIndex((d) => new RegExp(`\\b${d}`).test(text));
  const time = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (!time) return null;
  const hour = (Number(time[1]) % 12) + (time[3] === "pm" ? 12 : 0);
  if (hour < HOURS[0] || hour > HOURS[HOURS.length - 1]) return null;
  return { day, hour };
}

export function Calendar({ config, deals, openDeal }: ViewProps) {
  const today = (new Date().getDay() + 6) % 7;
  const booked = deals.filter((d) => d.slot);
  const placed = booked.flatMap((deal) => {
    const at = parseSlot(deal.slot ?? "");
    if (!at) return [];
    const day =
      at.day >= 0
        ? at.day
        : /tomorrow/i.test(deal.slot ?? "")
          ? (today + 1) % 7
          : today;
    return [{ deal, day, hour: at.hour }];
  });
  const rest = booked.filter((d) => !placed.some((p) => p.deal.id === d.id));

  return (
    <div className="grid gap-3 xl:grid-cols-[1fr_300px]">
      <Card
        title="This week"
        note={`${placed.length} on the calendar`}
        className="hidden md:block"
      >
        <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))]">
          <span />
          {DAYS.map((d, i) => (
            <span
              key={d}
              className={`mx-1 mb-2 rounded-[var(--c-p)] py-1.5 text-center text-[13px] font-semibold capitalize ${i === today ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : ""}`}
            >
              {d}
            </span>
          ))}
          {HOURS.map((h) => (
            <div key={h} className="contents">
              <span className="pt-1 text-[12px] text-[var(--c-muted)]">
                {((h + 11) % 12) + 1} {h < 12 ? "AM" : "PM"}
              </span>
              {DAYS.map((d, i) => (
                <div
                  key={d}
                  className={`min-h-[52px] min-w-0 space-y-1 border-t border-[var(--c-line)] p-1 ${i === today ? "bg-[color-mix(in_oklab,var(--c-hi)_45%,transparent)]" : ""}`}
                >
                  {placed
                    .filter((p) => p.day === i && p.hour === h)
                    .map(({ deal }) => (
                      <button
                        key={deal.id}
                        type="button"
                        onClick={() => openDeal(deal.id)}
                        className="block w-full truncate rounded-[calc(var(--c-r)*0.5)] bg-[var(--c-a)] px-2 py-2 text-left text-[12px] font-semibold text-[var(--c-a-ink)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)]"
                      >
                        {deal.name}
                      </button>
                    ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
      <div className="space-y-3">
        <Card title="Bookings">
          {placed.length ? (
            <ul className="space-y-1">
              {[...placed]
                .sort((a, b) => a.day - b.day || a.hour - b.hour)
                .map(({ deal }) => (
                  <SlotRow key={deal.id} deal={deal} openDeal={openDeal} />
                ))}
            </ul>
          ) : (
            <p className="text-[14px] text-[var(--c-muted)]">
              Nothing booked yet. Finish the {config.person} form and pick a
              time to see it here.
            </p>
          )}
        </Card>
        {rest.length > 0 && (
          <Card title="No fixed time">
            <ul className="space-y-1">
              {rest.map((d) => (
                <SlotRow key={d.id} deal={d} openDeal={openDeal} />
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function SlotRow({
  deal,
  openDeal,
}: {
  deal: CrmDeal;
  openDeal: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => openDeal(deal.id)}
        className="flex min-h-12 w-full items-center gap-3 py-1 text-left focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
      >
        <Avatar name={deal.name} />
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-medium">
            {deal.name}
          </span>
          <span className="block text-[12px] text-[var(--c-muted)]">
            {deal.slot}
          </span>
        </span>
      </button>
    </li>
  );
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

export function Connections({ state, deals, selected }: ViewProps) {
  const deal = selected ?? deals[0];
  const target = {
    locationId: "YOUR_LOCATION_ID",
    pipelineId: "YOUR_PIPELINE_ID",
    stageIds: Object.fromEntries(
      state.stages.map((s) => [s.id, `STAGE_ID: ${s.label}`]),
    ),
  };
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="GoHighLevel">
        <p className="inline-flex rounded-[var(--c-p)] bg-[var(--c-hi)] px-3 py-1 text-[13px] font-semibold text-[var(--c-hi-ink)]">
          Not connected. Showing sample data.
        </p>
        <p className="mt-4 text-[14px] leading-relaxed text-[var(--c-muted)]">
          Every stage here lines up with one stage in a GoHighLevel pipeline.
          Once an account is linked, a finished form can create the contact and
          its deal there.
        </p>
        <h3 className="mb-2 mt-5 text-[14px] font-semibold">Stage match</h3>
        <ul className="divide-y divide-[var(--c-line)] text-[14px]">
          {state.stages.map((s) => (
            <li key={s.id} className="flex justify-between gap-3 py-2.5">
              <span className="font-medium">{s.label}</span>
              <span className="text-[var(--c-muted)]">
                Waiting for stage ID
              </span>
            </li>
          ))}
        </ul>
      </Card>
      {deal && (
        <Card title="What would be sent" note={deal.name}>
          <pre
            tabIndex={0}
            className="max-h-[460px] overflow-auto rounded-[calc(var(--c-r)*0.7)] bg-[var(--c-dark)] p-4 font-[ui-monospace,Menlo,monospace] text-[12px] leading-relaxed text-[var(--c-dark-ink)]"
          >
            {JSON.stringify(
              {
                contact: toGhlContact(deal, target),
                opportunity: toGhlOpportunity(deal, target, "NEW_CONTACT_ID"),
              },
              null,
              2,
            )}
          </pre>
        </Card>
      )}
    </div>
  );
}

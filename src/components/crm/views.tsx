"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Mail,
  MessageSquare,
  Phone,
  Play,
  Search,
  Send,
} from "lucide-react";
import { toGhlContact, toGhlOpportunity } from "@/lib/ghl";
import { RevenueChart } from "./revenue-chart";
import {
  Avatar,
  Card,
  CountUp,
  PillButton,
  Score,
  lastMessage,
  needsReply,
} from "./ui";
import {
  usd,
  usdShort,
  type CrmConfig,
  type CrmDeal,
  type MessageRole,
} from "./types";

export type CrmView =
  | "overview"
  | "pipeline"
  | "contacts"
  | "inbox"
  | "calendar"
  | "automations"
  | "connections";

/** Everything a screen may need. Config is only read, never written. */
export interface ViewProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: CrmConfig<any>;
  deals: CrmDeal[];
  selected: CrmDeal | null;
  select: (id: string) => void;
  openDeal: (id: string) => void;
  go: (view: CrmView) => void;
  move: (id: string, stage: string) => void;
  say: (id: string, role: MessageRole, text: string) => void;
  addSample: () => void;
}

const inputClass =
  "min-h-10 w-full rounded-[var(--c-p)] border border-[var(--c-line)] bg-[var(--c-card)] text-[14px] text-[var(--c-ink)] placeholder:text-[var(--c-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)]";

const stageLabel = (config: ViewProps["config"], id: string) =>
  config.stages.find((s) => s.id === id)?.label ?? id;

/* ---------------------------------------------------------------- Overview */

export function Overview({ config, deals, openDeal, go, select }: ViewProps) {
  const [done, setDone] = useState<string[]>([]);
  const last = config.stages[config.stages.length - 1].id;
  const total = deals.reduce((s, d) => s + d.value, 0);
  const weighted = deals.reduce(
    (s, d) =>
      s + d.value * (config.stages.find((x) => x.id === d.stage)?.odds ?? 0),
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
      label: stageLabel(config, last),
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

  const tasks = useMemo(
    () =>
      [...deals]
        .sort(
          (a, b) =>
            Number(needsReply(b)) - Number(needsReply(a)) || b.score - a.score,
        )
        .slice(0, 6)
        .map((d) => ({
          id: d.id,
          title: needsReply(d)
            ? `Reply to ${d.name}`
            : d.slot
              ? `Prepare for ${d.name}`
              : `Follow up with ${d.name}`,
          note: d.slot ?? d.title,
          icon: needsReply(d) ? MessageSquare : d.slot ? CalendarDays : Phone,
        })),
    [deals],
  );
  const open = tasks.filter((t) => !done.includes(t.id)).length;
  const max = Math.max(
    1,
    ...config.stages.map((s) =>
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
        <Card title="Today" note={`${open} to go`}>
          <ul className="space-y-1">
            {tasks.map((t) => {
              const checked = done.includes(t.id);
              return (
                <li key={t.id} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openDeal(t.id)}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--c-hi)] text-[var(--c-hi-ink)]">
                      <t.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block truncate text-[14px] font-medium ${checked ? "text-[var(--c-muted)] line-through" : ""}`}
                      >
                        {t.title}
                      </span>
                      <span className="block truncate text-[12px] text-[var(--c-muted)]">
                        {t.note}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    aria-label={`Mark done: ${t.title}`}
                    onClick={() =>
                      setDone((p) =>
                        checked ? p.filter((x) => x !== t.id) : [...p, t.id],
                      )
                    }
                    className="flex h-10 w-8 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${checked ? "border-transparent bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : "border-[var(--c-muted)]"}`}
                    >
                      {checked && (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Pipeline by stage" note={usdShort(total)}>
          <ul className="space-y-3">
            {config.stages.map((s) => {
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
                        {d.age}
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

export function Pipeline({
  config,
  deals,
  selected,
  openDeal,
  move,
}: ViewProps) {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<"board" | "list">("board");
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("");
  const [over, setOver] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const dragId = useRef<string | null>(null);

  const owners = [...new Set(deals.map((d) => d.owner))];
  const shown = deals.filter(
    (d) =>
      (!owner || d.owner === owner) &&
      `${d.name} ${d.company ?? ""} ${d.title}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  function shift(deal: CrmDeal, by: number) {
    const i = config.stages.findIndex((s) => s.id === deal.stage);
    const next = config.stages[i + by];
    if (!next) return;
    move(deal.id, next.id);
    setStatus(`${deal.name} moved to ${next.label}`);
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById(`deal-${deal.id}`)?.focus(),
      ),
    );
  }

  return (
    <div>
      <p className="sr-only" role="status">
        {status}
      </p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--c-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search deals"
            aria-label="Search deals"
            className={`${inputClass} pl-10 pr-4`}
          />
        </div>
        <select
          aria-label="Filter by owner"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          className={`${inputClass} !w-auto max-w-[60vw] px-4`}
        >
          <option value="">Everyone</option>
          {owners.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <div className="flex rounded-[var(--c-p)] bg-[var(--c-card)] p-1">
          {(["board", "list"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-8 rounded-[var(--c-p)] px-3.5 text-[13px] font-semibold capitalize focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${mode === m ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : ""}`}
            >
              {m}
            </button>
          ))}
        </div>
        <p className="hidden flex-1 text-right text-[12px] text-[var(--c-muted)] xl:block">
          Drag a card, or focus it and press ← →
        </p>
      </div>

      {mode === "board" ? (
        <div className="relative -mx-1 grid snap-x auto-cols-[minmax(250px,82%)] grid-flow-col gap-3 overflow-x-auto px-1 pb-2 sm:auto-cols-[minmax(230px,1fr)]">
          {config.stages.map((s) => {
            const list = shown.filter((d) => d.stage === s.id);
            return (
              <section
                key={s.id}
                aria-label={s.label}
                data-stage={s.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(s.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node))
                    setOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(null);
                  if (dragId.current) move(dragId.current, s.id);
                  dragId.current = null;
                }}
                className={`min-h-[380px] snap-start rounded-[var(--c-r)] p-2 transition-colors ${over === s.id ? "bg-[var(--c-hi)]" : "bg-[color-mix(in_oklab,var(--c-card)_55%,transparent)]"}`}
              >
                <h2 className="flex items-center justify-between gap-2 px-2 py-2 text-[13px] font-semibold">
                  <span className="truncate">
                    {s.label}{" "}
                    <span className="font-normal text-[var(--c-muted)]">
                      {list.length}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {usdShort(list.reduce((n, d) => n + d.value, 0))}
                  </span>
                </h2>
                <ul className="space-y-2">
                  {list.map((d) => (
                    <motion.li
                      key={d.id}
                      layout={!reduced}
                      layoutId={reduced ? undefined : `card-${d.id}`}
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 36,
                      }}
                    >
                      <div
                        id={`deal-${d.id}`}
                        role="button"
                        tabIndex={0}
                        draggable
                        onDragStart={(e) => {
                          dragId.current = d.id;
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", d.id);
                        }}
                        onDragEnd={() => setOver(null)}
                        onClick={() => openDeal(d.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openDeal(d.id);
                          } else if (e.key === "ArrowRight") {
                            e.preventDefault();
                            shift(d, 1);
                          } else if (e.key === "ArrowLeft") {
                            e.preventDefault();
                            shift(d, -1);
                          }
                        }}
                        className={`cursor-grab rounded-[calc(var(--c-r)*0.8)] border bg-[var(--c-card)] p-3.5 transition-shadow hover:shadow-[0_10px_24px_-14px_rgba(0,0,0,0.4)] active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)] ${selected?.id === d.id ? "border-[var(--c-chart)]" : "border-transparent"}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 text-[14px] font-semibold leading-snug">
                            {d.name}
                            <span className="mt-0.5 line-clamp-2 block text-[12px] font-normal text-[var(--c-muted)]">
                              {d.title}
                            </span>
                          </p>
                          <Score score={d.score} />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-[15px] font-semibold tabular-nums">
                            {usd(d.value)}
                          </span>
                          <span className="flex min-w-0 items-center gap-2 text-[12px] text-[var(--c-muted)]">
                            <span className="truncate">
                              {d.live ? "Just in" : d.age}
                            </span>
                            <Avatar name={d.owner} size={26} />
                          </span>
                        </div>
                      </div>
                    </motion.li>
                  ))}
                </ul>
                {!list.length && (
                  <p className="px-2 py-6 text-center text-[13px] text-[var(--c-muted)]">
                    {query || owner ? "No match" : "Drop a card here"}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <Card>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="text-[12px] text-[var(--c-muted)]">
                <tr>
                  {["Name", "Interested in", "Stage", "Score", "Owner"].map(
                    (h) => (
                      <th key={h} className="pb-3 pr-4 font-medium">
                        {h}
                      </th>
                    ),
                  )}
                  <th className="pb-3 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-line)]">
                {shown.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() => openDeal(d.id)}
                        className="min-h-8 font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                      >
                        {d.name}
                      </button>
                    </td>
                    <td className="py-2.5 pr-4 text-[var(--c-muted)]">
                      {d.title}
                    </td>
                    <td className="py-2.5 pr-4">
                      {stageLabel(config, d.stage)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Score score={d.score} />
                    </td>
                    <td className="py-2.5 pr-4">{d.owner}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">
                      {usd(d.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && (
              <p className="py-8 text-center text-[14px] text-[var(--c-muted)]">
                No deals match.
              </p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Contacts */

export function StagePath({
  config,
  deal,
  move,
}: Pick<ViewProps, "config" | "move"> & { deal: CrmDeal }) {
  const at = config.stages.findIndex((s) => s.id === deal.stage);
  return (
    <div role="group" aria-label="Stage" className="flex flex-col gap-1.5">
      {config.stages.map((s, i) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={i === at}
          onClick={() => move(deal.id, s.id)}
          className={`flex min-h-10 items-center justify-between gap-3 rounded-[calc(var(--c-r)*0.6)] px-3.5 text-left text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)] ${
            i === at
              ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
              : i < at
                ? "bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
                : "bg-[var(--c-bg)] text-[var(--c-ink)]"
          }`}
        >
          {s.label}
          {i <= at && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

export function Fields({ deal }: { deal: CrmDeal }) {
  const rows = [
    ...(deal.company ? [{ label: "Company", value: deal.company }] : []),
    ...(deal.email ? [{ label: "Email", value: deal.email }] : []),
    ...(deal.phone ? [{ label: "Phone", value: deal.phone }] : []),
    ...deal.fields,
    { label: "Source", value: deal.source },
    { label: "Owner", value: deal.owner },
    ...(deal.slot ? [{ label: "Time", value: deal.slot }] : []),
  ];
  return (
    <dl className="divide-y divide-[var(--c-line)]">
      {rows.map((r) => (
        <div
          key={r.label}
          className="flex items-baseline justify-between gap-4 py-2.5 text-[14px]"
        >
          <dt className="shrink-0 text-[var(--c-muted)]">{r.label}</dt>
          <dd className="min-w-0 break-words text-right font-medium">
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Contacts(props: ViewProps) {
  const { config, deals, selected, select, go, move } = props;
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

      {selected && (
        <>
          <Card title="Details">
            <Fields deal={selected} />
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
              <StagePath config={config} deal={selected} move={move} />
            </Card>
          </div>
        </>
      )}
    </div>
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
  say,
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
    say(deal.id, "in", text);
    setTypingFor(deal.id);
    timer.current = window.setTimeout(() => {
      say(deal.id, "auto", reply);
      setTypingFor(null);
    }, 1100);
  }

  function send() {
    if (!selected || !draft.trim()) return;
    say(selected.id, "out", draft.trim());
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

export function Automations({ config, addSample }: ViewProps) {
  const [step, setStep] = useState(-1);
  const running = step >= 0 && step < config.steps.length;

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setStep((s) => s + 1), 800);
    return () => window.clearTimeout(t);
  }, [running, step]);

  return (
    <Card
      title="When a new lead comes in"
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
  );
}

/* ------------------------------------------------------------- Connections */

export function Connections({ config, deals, selected }: ViewProps) {
  const deal = selected ?? deals[0];
  const target = {
    locationId: "YOUR_LOCATION_ID",
    pipelineId: "YOUR_PIPELINE_ID",
    stageIds: Object.fromEntries(
      config.stages.map((s) => [s.id, `STAGE_ID: ${s.label}`]),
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
          {config.stages.map((s) => (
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

/* -------------------------------------------------------------- Deal panel */

export function DealPanel({
  deal,
  config,
  move,
  close,
  openInbox,
}: Pick<ViewProps, "config" | "move"> & {
  deal: CrmDeal;
  close: () => void;
  openInbox: () => void;
}) {
  return (
    <div className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={deal.name} size={52} />
          <div className="min-w-0">
            <h2
              id="crm-deal-title"
              className="font-[family-name:var(--c-head)] text-[1.5rem] leading-tight"
            >
              {deal.name}
            </h2>
            <p className="text-[13px] text-[var(--c-muted)]">{deal.title}</p>
          </div>
        </div>
        <PillButton onClick={close}>Close</PillButton>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-a)] p-4 text-[var(--c-a-ink)]">
          <p className="text-[12px]">{config.valueLabel}</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">
            {usd(deal.value)}
          </p>
        </div>
        <div className="rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-hi)] p-4 text-[var(--c-hi-ink)]">
          <p className="text-[12px]">Lead score</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">
            {deal.score}
          </p>
        </div>
      </div>
      <h3 className="mb-2 mt-6 text-[14px] font-semibold">Stage</h3>
      <StagePath config={config} deal={deal} move={move} />
      <h3 className="mb-1 mt-6 text-[14px] font-semibold">Details</h3>
      <Fields deal={deal} />
      <PillButton solid className="mt-6 w-full" onClick={openInbox}>
        <Mail className="h-4 w-4" aria-hidden="true" />
        Open messages
      </PillButton>
    </div>
  );
}

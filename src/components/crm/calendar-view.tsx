"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Layers,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  addEvent,
  detectConflicts,
  projectCalendarEvents,
  removeEvent,
  updateEvent,
} from "./store";
import { Avatar, Card, PillButton, inputClass } from "./ui";
import type { CalendarEvent, CrmDeal } from "./types";
import type { ViewProps } from "./views";

type CalendarMode = "week" | "month" | "resource";
type EventStatus = "confirmed" | "tentative" | "cancelled";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SHORT_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const HOURS = Array.from({ length: 12 }, (_, i) => i + 8); // 8 AM - 7 PM

const pad = (n: number) => String(n).padStart(2, "0");

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDateTimeLocal(d: Date): string {
  return `${toDateKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function startOfWeek(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (out.getDay() + 6) % 7;
  out.setDate(out.getDate() - offset);
  return out;
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() + n);
  return out;
}

function parseEventDate(raw: string): Date | null {
  if (!raw) return null;
  const normalized = raw.length === 10 ? `${raw}T09:00` : raw;
  const dt = new Date(normalized);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatHour(h: number): string {
  return `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;
}

function formatEventTime(raw: string): string {
  if (raw.length === 10) return "All day";
  const d = parseEventDate(raw);
  if (!d) return raw;
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

const normRes = (s?: string): string => (s ?? "").trim().toLowerCase();

function eventSpan(evt: CalendarEvent): {
  startKey: string;
  endKey: string;
  multiDay: boolean;
} {
  const startKey = evt.start.slice(0, 10);
  let endKey = (evt.end || evt.start).slice(0, 10);
  if (!endKey || endKey < startKey) endKey = startKey;
  if (endKey > startKey && /T00:00(:00)?$/.test(evt.end)) {
    const d = parseEventDate(endKey);
    if (d) endKey = toDateKey(addDays(d, -1));
  }
  return { startKey, endKey, multiDay: endKey > startKey };
}

function spansDay(evt: CalendarEvent, dayKey: string): boolean {
  const { startKey, endKey } = eventSpan(evt);
  return dayKey >= startKey && dayKey <= endKey;
}

function spanPosition(
  evt: CalendarEvent,
  dayKey: string,
): "single" | "start" | "mid" | "end" {
  const { startKey, endKey, multiDay } = eventSpan(evt);
  if (!multiDay) return "single";
  if (dayKey === startKey) return "start";
  if (dayKey === endKey) return "end";
  return "mid";
}

function spanRoundClass(pos: "single" | "start" | "mid" | "end"): string {
  if (pos === "single") return "rounded-[calc(var(--c-r)*0.4)]";
  if (pos === "start")
    return "rounded-l-[calc(var(--c-r)*0.4)] rounded-r-none -mr-1.5 pr-2.5";
  if (pos === "end")
    return "rounded-r-[calc(var(--c-r)*0.4)] rounded-l-none -ml-1.5 pl-2.5";
  return "rounded-none -mx-1.5 px-2 opacity-95";
}

function isAllDayOrMultiDay(evt: CalendarEvent): boolean {
  return evt.start.length === 10 || eventSpan(evt).multiDay;
}

function eventStatusTone(evt: CalendarEvent): string {
  if (evt.status === "cancelled") {
    return "border border-dashed border-[var(--c-line)] bg-[var(--c-bg)] text-[var(--c-muted)] line-through opacity-70";
  }
  if (evt.status === "tentative") {
    return "border border-dashed border-[var(--c-ink)] bg-[var(--c-hi)] text-[var(--c-hi-ink)]";
  }
  if (evt.recordId && evt.projected) {
    return "bg-[var(--c-b)] text-[var(--c-b-ink)]";
  }
  if (evt.projected) {
    return "bg-[var(--c-hi)] text-[var(--c-hi-ink)]";
  }
  return "bg-[var(--c-a)] text-[var(--c-a-ink)]";
}

function parseLegacySlot(slot: string, anchorWeekStart: Date): {
  start: string;
  end: string;
} | null {
  const text = slot.toLowerCase();
  const timeMatch = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (!timeMatch) return null;
  const hour = (Number(timeMatch[1]) % 12) + (timeMatch[3] === "pm" ? 12 : 0);
  const min = Number(timeMatch[2] ?? "0");
  const dayIdx = SHORT_DAYS.findIndex((d) => new RegExp(`\\b${d}`).test(text));
  const now = new Date();
  let date: Date;
  if (dayIdx >= 0) {
    date = addDays(anchorWeekStart, dayIdx);
  } else if (/tomorrow/i.test(slot)) {
    date = addDays(now, 1);
  } else if (/today/i.test(slot)) {
    date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else {
    return null;
  }
  const s = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, min);
  const e = new Date(s.getTime() + 60 * 60_000);
  return { start: toDateTimeLocal(s), end: toDateTimeLocal(e) };
}

interface DraftEvent {
  existingId?: string;
  sourceEventId?: string;
  isProjected?: boolean;
  title: string;
  start: string;
  end: string;
  dealId: string;
  recordId?: string;
  objectId?: string;
  resource: string;
  status: EventStatus;
  notes: string;
}

export function CalendarView({
  config,
  state,
  deals,
  openDeal,
  openRecord,
  change,
  notify,
}: ViewProps) {
  const resourceCfg = config.calendarResource;
  const hasResources = Boolean(resourceCfg && resourceCfg.options.length > 0);
  const [mode, setMode] = useState<CalendarMode>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [showBookings, setShowBookings] = useState(true);
  const [showObjectDates, setShowObjectDates] = useState(true);
  const [draft, setDraft] = useState<DraftEvent | null>(null);

  const weekStart = useMemo(() => startOfWeek(anchor), [anchor]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const todayKey = toDateKey(new Date());

  // Combine saved events + projected events + legacy human-readable deal slots
  const allEvents = useMemo(() => {
    const base = projectCalendarEvents(state, config);
    const coveredDeals = new Set(base.map((e) => e.dealId).filter(Boolean));
    const extras: CalendarEvent[] = [];
    for (const deal of state.deals) {
      if (!deal.slot || coveredDeals.has(deal.id)) continue;
      const parsed = parseLegacySlot(deal.slot, weekStart);
      if (!parsed) continue;
      extras.push({
        id: `proj-slot-${deal.id}`,
        title: `${deal.name}${deal.title ? ` — ${deal.title}` : ""}`,
        start: parsed.start,
        end: parsed.end,
        dealId: deal.id,
        status: "confirmed",
        projected: true,
      });
    }
    return [...base, ...extras].sort((a, b) => a.start.localeCompare(b.start));
  }, [state, config, weekStart]);

  const unplacedBookings = useMemo(() => {
    const placedDeals = new Set(
      allEvents.filter((e) => e.dealId).map((e) => e.dealId),
    );
    return deals.filter((d) => d.slot && !placedDeals.has(d.id));
  }, [allEvents, deals]);

  const visibleEvents = useMemo(() => {
    return allEvents.filter((e) => {
      if (!e.projected) return true;
      if (e.recordId) return showObjectDates;
      return showBookings;
    });
  }, [allEvents, showBookings, showObjectDates]);

  const bookingCount = allEvents.filter((e) => !e.projected || !e.recordId).length;
  const objectDateCount = allEvents.filter((e) => e.projected && Boolean(e.recordId)).length;

  function step(dir: -1 | 1) {
    setAnchor((prev) => {
      if (mode === "month") {
        return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
      }
      return addDays(prev, dir * 7);
    });
  }

  function openCreate(dayDate: Date, hour = 10, resource = "") {
    const start = new Date(
      dayDate.getFullYear(),
      dayDate.getMonth(),
      dayDate.getDate(),
      hour,
      0,
    );
    const end = new Date(start.getTime() + 60 * 60_000);
    setDraft({
      title: "",
      start: toDateTimeLocal(start),
      end: toDateTimeLocal(end),
      dealId: "",
      resource: resource || resourceCfg?.options[0] || "",
      status: "confirmed",
      notes: "",
    });
  }

  function openEdit(evt: CalendarEvent) {
    const matchedResource =
      resourceCfg?.options.find((o) => normRes(o) === normRes(evt.resource)) ??
      evt.resource?.trim() ??
      "";
    setDraft({
      existingId: evt.projected ? undefined : evt.id,
      sourceEventId: evt.id,
      isProjected: evt.projected,
      title: evt.title,
      start: evt.start.length === 10 ? `${evt.start}T09:00` : evt.start.slice(0, 16),
      end: evt.end.length === 10 ? `${evt.end}T10:00` : evt.end.slice(0, 16),
      dealId: evt.dealId ?? "",
      recordId: evt.recordId,
      objectId: evt.objectId,
      resource: matchedResource,
      status: evt.status ?? "confirmed",
      notes: evt.notes ?? "",
    });
  }

  function saveDraft(d: DraftEvent) {
    const title = d.title.trim() || "Scheduled event";
    const payload = {
      title,
      start: d.start,
      end: d.end,
      dealId: d.dealId || undefined,
      recordId: d.recordId || undefined,
      objectId: d.objectId || undefined,
      resource: d.resource.trim() || undefined,
      status: d.status,
      notes: d.notes.trim() || undefined,
    };
    if (d.existingId) {
      change((s) => updateEvent(s, d.existingId!, payload), "Event updated");
    } else {
      change((s) => addEvent(s, payload), "Event added");
    }
    notify(d.existingId ? "Event updated" : "Event scheduled");
    setDraft(null);
  }

  function deleteDraft(id: string) {
    change((s) => removeEvent(s, id), "Event deleted");
    notify("Event removed");
    setDraft(null);
  }

  const headerLabel = useMemo(() => {
    if (mode === "month") {
      return anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    }
    const end = addDays(weekStart, 6);
    const sameMonth = weekStart.getMonth() === end.getMonth();
    const startFmt = weekStart.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const endFmt = end.toLocaleDateString("en-US", {
      month: sameMonth ? undefined : "short",
      day: "numeric",
      year: "numeric",
    });
    return `${startFmt} – ${endFmt}`;
  }, [mode, anchor, weekStart]);

  const monthCells = useMemo(() => {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const gridStart = startOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  }, [anchor]);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-[var(--c-p)] border border-[var(--c-line)] p-0.5">
              <button
                type="button"
                aria-label="Previous"
                onClick={() => step(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setAnchor(new Date())}
                className="min-h-8 rounded-[var(--c-p)] px-3 text-[12px] font-semibold hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next"
                onClick={() => step(1)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <h2 className="px-1 text-[16px] font-semibold">{headerLabel}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-[var(--c-p)] bg-[var(--c-bg)] p-1">
              {(
                [
                  { id: "week", label: "Week" },
                  { id: "month", label: "Month" },
                  ...(hasResources
                    ? [
                        {
                          id: "resource",
                          label: resourceCfg?.label ?? "Resources",
                        },
                      ]
                    : []),
                ] as { id: CalendarMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={mode === tab.id}
                  onClick={() => setMode(tab.id)}
                  className={`min-h-8 rounded-[var(--c-p)] px-3 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                    mode === tab.id
                      ? "bg-[var(--c-card)] text-[var(--c-ink)] shadow-sm"
                      : "text-[var(--c-muted)] hover:text-[var(--c-ink)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <PillButton solid onClick={() => openCreate(anchor, 10)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New event
            </PillButton>
          </div>
        </div>

        {/* Layer toggle chips */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--c-line)] pt-3">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--c-muted)]">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Layers
          </span>
          <button
            type="button"
            aria-pressed={showBookings}
            onClick={() => setShowBookings((v) => !v)}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-[var(--c-p)] px-3 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
              showBookings
                ? "bg-[var(--c-a)] text-[var(--c-a-ink)]"
                : "border border-[var(--c-line)] bg-[var(--c-card)] text-[var(--c-muted)]"
            }`}
          >
            Bookings
            <span className="tabular-nums opacity-80">{bookingCount}</span>
          </button>
          <button
            type="button"
            aria-pressed={showObjectDates}
            onClick={() => setShowObjectDates((v) => !v)}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-[var(--c-p)] px-3 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
              showObjectDates
                ? "bg-[var(--c-b)] text-[var(--c-b-ink)]"
                : "border border-[var(--c-line)] bg-[var(--c-card)] text-[var(--c-muted)]"
            }`}
          >
            Custom Object dates
            <span className="tabular-nums opacity-80">{objectDateCount}</span>
          </button>
        </div>
      </Card>

      <div className="grid gap-3 xl:grid-cols-[1fr_290px]">
        {/* Main Calendar Surface */}
        <Card className="overflow-x-auto">
          {mode === "week" && (
            <div className="min-w-[680px]">
              <div className="grid grid-cols-[60px_repeat(7,minmax(0,1fr))]">
                <span />
                {weekDays.map((d, i) => {
                  const key = toDateKey(d);
                  const isToday = key === todayKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => openCreate(d, 10)}
                      className={`mx-1 mb-2 rounded-[var(--c-p)] py-1.5 text-center text-[12px] font-semibold transition-colors hover:opacity-85 focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                        isToday
                          ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                          : "text-[var(--c-ink)]"
                      }`}
                    >
                      <span className="block opacity-80">{WEEKDAY_LABELS[i]}</span>
                      <span className="text-[14px] tabular-nums">{d.getDate()}</span>
                    </button>
                  );
                })}
                {weekDays.some((d) =>
                  visibleEvents.some(
                    (evt) =>
                      isAllDayOrMultiDay(evt) && spansDay(evt, toDateKey(d)),
                  ),
                ) && (
                  <div className="contents">
                    <span className="border-t border-[var(--c-line)] pr-2 pt-2 text-right text-[10px] font-medium uppercase tracking-wide text-[var(--c-muted)]">
                      Span
                    </span>
                    {weekDays.map((d) => {
                      const key = toDateKey(d);
                      const isToday = key === todayKey;
                      const spanEvents = visibleEvents.filter(
                        (evt) => isAllDayOrMultiDay(evt) && spansDay(evt, key),
                      );
                      return (
                        <div
                          key={`span-${key}`}
                          className={`min-h-[34px] min-w-0 space-y-1 border-t border-[var(--c-line)] px-1 py-1 ${
                            isToday
                              ? "bg-[color-mix(in_oklab,var(--c-hi)_35%,transparent)]"
                              : ""
                          }`}
                        >
                          {spanEvents.map((evt) => {
                            const pos = spanPosition(evt, key);
                            const span = eventSpan(evt);
                            return (
                              <button
                                key={`${evt.id}-${key}`}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEdit(evt);
                                }}
                                className={`block w-full truncate px-2 py-1 text-left text-[11px] font-semibold leading-tight transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)] ${spanRoundClass(pos)} ${eventStatusTone(evt)}`}
                                title={`${evt.title}${evt.resource ? ` · ${evt.resource}` : ""} (${span.startKey}${span.multiDay ? ` → ${span.endKey}` : ""})`}
                              >
                                {pos === "mid"
                                  ? `↔ ${evt.title}`
                                  : pos === "end"
                                    ? `${evt.title} · ends`
                                    : evt.title}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}
                {HOURS.map((h) => (
                  <div key={h} className="contents">
                    <span className="pr-2 pt-1 text-right text-[11px] tabular-nums text-[var(--c-muted)]">
                      {formatHour(h)}
                    </span>
                    {weekDays.map((d) => {
                      const key = toDateKey(d);
                      const isToday = key === todayKey;
                      const slotEvents = visibleEvents.filter((evt) => {
                        if (isAllDayOrMultiDay(evt)) return false;
                        if (evt.start.slice(0, 10) !== key) return false;
                        const dt = parseEventDate(evt.start);
                        return dt ? dt.getHours() === h : false;
                      });
                      return (
                        <div
                          key={`${key}-${h}`}
                          role="button"
                          tabIndex={0}
                          aria-label={`Schedule on ${key} at ${formatHour(h)}`}
                          onClick={(e) => {
                            if (e.target === e.currentTarget) openCreate(d, h);
                          }}
                          onKeyDown={(e) => {
                            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                              e.preventDefault();
                              openCreate(d, h);
                            }
                          }}
                          className={`group relative min-h-[54px] min-w-0 cursor-pointer space-y-1 border-t border-[var(--c-line)] p-1 transition-colors hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-ink)] ${
                            isToday
                              ? "bg-[color-mix(in_oklab,var(--c-hi)_35%,transparent)]"
                              : ""
                          }`}
                        >
                          {slotEvents.map((evt) => (
                            <button
                              key={evt.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEdit(evt);
                              }}
                              className={`block w-full truncate rounded-[calc(var(--c-r)*0.45)] px-2 py-1.5 text-left text-[11px] font-semibold leading-tight transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)] ${eventStatusTone(evt)}`}
                              title={`${evt.title}${evt.resource ? ` · ${evt.resource}` : ""} (${formatEventTime(evt.start)})`}
                            >
                              <span className="block truncate">{evt.title}</span>
                              {evt.resource && (
                                <span className="block truncate text-[10px] font-normal opacity-85">
                                  {evt.resource}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === "month" && (
            <div className="min-w-[640px]">
              <div className="mb-2 grid grid-cols-7 text-center text-[12px] font-semibold text-[var(--c-muted)]">
                {WEEKDAY_LABELS.map((d) => (
                  <span key={d} className="py-1">
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 border-l border-t border-[var(--c-line)]">
                {monthCells.map((d) => {
                  const key = toDateKey(d);
                  const inMonth = d.getMonth() === anchor.getMonth();
                  const isToday = key === todayKey;
                  const dayEvents = visibleEvents.filter((e) =>
                    spansDay(e, key),
                  );
                  return (
                    <div
                      key={key}
                      role="button"
                      tabIndex={0}
                      aria-label={`Schedule on ${key}`}
                      onClick={(e) => {
                        if (e.target === e.currentTarget) openCreate(d, 10);
                      }}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          openCreate(d, 10);
                        }
                      }}
                      className={`min-h-[104px] min-w-0 cursor-pointer border-b border-r border-[var(--c-line)] p-1.5 transition-colors hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--c-ink)] ${
                        inMonth ? "" : "opacity-45"
                      } ${isToday ? "bg-[color-mix(in_oklab,var(--c-hi)_35%,transparent)]" : ""}`}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums ${
                            isToday
                              ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                              : ""
                          }`}
                        >
                          {d.getDate()}
                        </span>
                      </div>
                      <div className="space-y-1">
                        {dayEvents.slice(0, 3).map((evt) => {
                          const pos = spanPosition(evt, key);
                          const span = eventSpan(evt);
                          return (
                            <button
                              key={`${evt.id}-${key}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEdit(evt);
                              }}
                              className={`block w-full truncate px-1.5 py-0.5 text-left text-[11px] font-semibold ${spanRoundClass(pos)} ${eventStatusTone(evt)}`}
                              title={`${evt.title}${span.multiDay ? ` (${span.startKey} → ${span.endKey})` : ""}`}
                            >
                              {pos === "single"
                                ? `${evt.start.length > 10 ? `${formatEventTime(evt.start)} ` : ""}${evt.title}`
                                : pos === "start"
                                  ? `${evt.title}`
                                  : pos === "end"
                                    ? `${evt.title} · ends`
                                    : `↔ ${evt.title}`}
                            </button>
                          );
                        })}
                        {dayEvents.length > 3 && (
                          <span className="block px-1 text-[11px] font-medium text-[var(--c-muted)]">
                            +{dayEvents.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === "resource" && hasResources && resourceCfg && (
            <div className="min-w-[720px]">
              <div className="grid grid-cols-[150px_repeat(7,minmax(0,1fr))] border-b border-[var(--c-line)] pb-2">
                <span className="px-2 text-[12px] font-semibold text-[var(--c-muted)]">
                  {resourceCfg.label}
                </span>
                {weekDays.map((d, i) => {
                  const key = toDateKey(d);
                  const isToday = key === todayKey;
                  return (
                    <span
                      key={key}
                      className={`mx-1 rounded-[var(--c-p)] py-1 text-center text-[12px] font-semibold ${
                        isToday ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : ""
                      }`}
                    >
                      {WEEKDAY_LABELS[i]} {d.getDate()}
                    </span>
                  );
                })}
              </div>

              {(() => {
                const optionKeys = new Set(resourceCfg.options.map(normRes));
                return [...resourceCfg.options, "Unassigned"].map((resName) => {
                  const isUnassigned = resName === "Unassigned";
                  const targetKey = normRes(resName);
                  const rowEvents = visibleEvents.filter((e) => {
                    const eKey = normRes(e.resource);
                    return isUnassigned
                      ? !eKey || !optionKeys.has(eKey)
                      : eKey === targetKey;
                  });
                  return (
                    <div
                      key={resName}
                      className="grid grid-cols-[150px_repeat(7,minmax(0,1fr))] border-b border-[var(--c-line)]"
                    >
                      <div className="flex items-center px-2 py-3 text-[13px] font-semibold">
                        <span className="truncate">{resName}</span>
                      </div>
                      {weekDays.map((d) => {
                        const key = toDateKey(d);
                        const isToday = key === todayKey;
                        const cellEvents = rowEvents.filter((e) =>
                          spansDay(e, key),
                        );
                        return (
                          <div
                            key={`${resName}-${key}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`Schedule ${resName} on ${key}`}
                            onClick={(e) => {
                              if (e.target === e.currentTarget) {
                                openCreate(d, 10, isUnassigned ? "" : resName);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (
                                e.target === e.currentTarget &&
                                (e.key === "Enter" || e.key === " ")
                              ) {
                                e.preventDefault();
                                openCreate(d, 10, isUnassigned ? "" : resName);
                              }
                            }}
                            className={`min-h-[68px] min-w-0 cursor-pointer space-y-1 border-l border-[var(--c-line)] p-1 transition-colors hover:bg-[var(--c-bg)] ${
                              isToday
                                ? "bg-[color-mix(in_oklab,var(--c-hi)_30%,transparent)]"
                                : ""
                            }`}
                          >
                            {cellEvents.map((evt) => {
                              const pos = spanPosition(evt, key);
                              const span = eventSpan(evt);
                              return (
                                <button
                                  key={`${evt.id}-${key}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEdit(evt);
                                  }}
                                  className={`block w-full truncate px-2 py-1 text-left text-[11px] font-semibold ${spanRoundClass(pos)} ${eventStatusTone(evt)}`}
                                  title={`${evt.title} (${span.startKey}${span.multiDay ? ` → ${span.endKey}` : ` ${formatEventTime(evt.start)}`})`}
                                >
                                  <span className="block truncate">
                                    {pos === "mid"
                                      ? `↔ ${evt.title}`
                                      : pos === "end"
                                        ? `${evt.title} · ends`
                                        : evt.title}
                                  </span>
                                  <span className="block text-[10px] font-normal opacity-85">
                                    {pos === "single"
                                      ? formatEventTime(evt.start)
                                      : pos === "start"
                                        ? `Check-in ${span.startKey.slice(5)}`
                                        : pos === "end"
                                          ? `Out ${span.endKey.slice(5)}`
                                          : "Cont."}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </Card>

        {/* Sidebar */}
        <div className="space-y-3">
          <Card title="Upcoming" note={`${visibleEvents.length}`}>
            {visibleEvents.length ? (
              <ul className="max-h-[420px] space-y-1.5 overflow-y-auto">
                {visibleEvents.slice(0, 12).map((evt) => (
                  <li key={evt.id}>
                    <button
                      type="button"
                      onClick={() => openEdit(evt)}
                      className="flex w-full items-start gap-2.5 rounded-[calc(var(--c-r)*0.55)] p-2 text-left transition-colors hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                    >
                      <span
                        className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                          evt.status === "cancelled"
                            ? "bg-[var(--c-line)]"
                            : evt.recordId && evt.projected
                              ? "bg-[var(--c-b)]"
                              : evt.projected
                                ? "bg-[var(--c-hi)] ring-1 ring-[var(--c-ink)]"
                                : "bg-[var(--c-a)]"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[13px] font-semibold ${evt.status === "cancelled" ? "line-through opacity-70" : ""}`}
                        >
                          {evt.title}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--c-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" aria-hidden="true" />
                            {evt.start.slice(0, 10)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatEventTime(evt.start)}
                          </span>
                          {evt.resource && (
                            <span className="truncate font-medium text-[var(--c-ink)]">
                              {evt.resource}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-[var(--c-muted)]">
                No scheduled events yet. Click any slot to create one.
              </p>
            )}
          </Card>

          {unplacedBookings.length > 0 && (
            <Card title="No fixed date" note={`${unplacedBookings.length}`}>
              <ul className="space-y-1">
                {unplacedBookings.map((deal: CrmDeal) => (
                  <li key={deal.id}>
                    <button
                      type="button"
                      onClick={() => openDeal(deal.id)}
                      className="flex min-h-12 w-full items-center gap-3 rounded-[calc(var(--c-r)*0.55)] p-1.5 text-left hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
                    >
                      <Avatar name={deal.name} size={32} />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">
                          {deal.name}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--c-muted)]">
                          {deal.slot}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {/* Quick Create / Edit Modal */}
      {draft && (
        <EventModal
          draft={draft}
          setDraft={setDraft}
          deals={deals}
          allEvents={allEvents}
          resourceLabel={resourceCfg?.label ?? "Resource"}
          resourceOptions={resourceCfg?.options ?? []}
          personLabel={config.person}
          onSave={saveDraft}
          onDelete={draft.existingId ? () => deleteDraft(draft.existingId!) : undefined}
          onOpenDeal={
            draft.dealId
              ? () => {
                  const id = draft.dealId;
                  setDraft(null);
                  openDeal(id);
                }
              : undefined
          }
          onOpenRecord={
            draft.recordId
              ? () => {
                  const id = draft.recordId!;
                  setDraft(null);
                  openRecord(id);
                }
              : undefined
          }
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  );
}

function EventModal({
  draft,
  setDraft,
  deals,
  allEvents,
  resourceLabel,
  resourceOptions,
  personLabel,
  onSave,
  onDelete,
  onOpenDeal,
  onOpenRecord,
  onClose,
}: {
  draft: DraftEvent;
  setDraft: (d: DraftEvent) => void;
  deals: CrmDeal[];
  allEvents: CalendarEvent[];
  resourceLabel: string;
  resourceOptions: string[];
  personLabel: string;
  onSave: (d: DraftEvent) => void;
  onDelete?: () => void;
  onOpenDeal?: () => void;
  onOpenRecord?: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const conflicts = useMemo(
    () =>
      detectConflicts(
        allEvents.filter((e) => {
          if (draft.existingId && e.id === draft.existingId) return false;
          if (draft.sourceEventId && e.id === draft.sourceEventId) return false;
          return true;
        }),
        {
          id: draft.existingId ?? "",
          start: draft.start,
          end: draft.end,
          resource: draft.resource || undefined,
          status: draft.status,
        },
      ),
    [allEvents, draft],
  );

  const invalidRange = draft.start && draft.end && draft.end <= draft.start;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={draft.existingId ? "Edit event" : "New event"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-lg rounded-[var(--c-r)] border border-[var(--c-line)] bg-[var(--c-card)] p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[16px] font-semibold">
              {draft.existingId
                ? "Edit event"
                : draft.isProjected
                  ? "Derived event (save to edit)"
                  : "Schedule event"}
            </h3>
            {draft.isProjected && (
              <p className="text-[12px] text-[var(--c-muted)]">
                Projected automatically from a booking or custom object date.
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[var(--c-bg)] focus-visible:outline-2 focus-visible:outline-[var(--c-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (invalidRange) return;
            onSave(draft);
          }}
        >
          <label className="block text-[13px] font-semibold">
            Title
            <input
              required
              autoFocus
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder={`e.g. Consultation with ${personLabel}`}
              className={`${inputClass} mt-1 px-4 font-normal`}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-semibold">
              Start
              <input
                type="datetime-local"
                required
                value={draft.start}
                onChange={(e) => setDraft({ ...draft, start: e.target.value })}
                className={`${inputClass} mt-1 px-3 font-normal`}
              />
            </label>
            <label className="block text-[13px] font-semibold">
              End
              <input
                type="datetime-local"
                required
                value={draft.end}
                onChange={(e) => setDraft({ ...draft, end: e.target.value })}
                className={`${inputClass} mt-1 px-3 font-normal`}
              />
            </label>
          </div>

          {invalidRange && (
            <p className="text-[12px] font-medium text-red-600">
              End time must be after start time.
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-semibold">
              Linked {personLabel}
              <select
                value={draft.dealId}
                onChange={(e) => {
                  const id = e.target.value;
                  const deal = deals.find((d) => d.id === id);
                  setDraft({
                    ...draft,
                    dealId: id,
                    title: draft.title || (deal ? `${deal.name}${deal.title ? ` — ${deal.title}` : ""}` : ""),
                  });
                }}
                className={`${inputClass} mt-1 px-3 font-normal`}
              >
                <option value="">None</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-[13px] font-semibold">
              Status
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft({ ...draft, status: e.target.value as EventStatus })
                }
                className={`${inputClass} mt-1 px-3 font-normal`}
              >
                <option value="confirmed">Confirmed</option>
                <option value="tentative">Tentative</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
          </div>

          <label className="block text-[13px] font-semibold">
            {resourceLabel}
            {resourceOptions.length > 0 ? (
              <select
                value={draft.resource}
                onChange={(e) => setDraft({ ...draft, resource: e.target.value })}
                className={`${inputClass} mt-1 px-3 font-normal`}
              >
                <option value="">Unassigned</option>
                {resourceOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={draft.resource}
                onChange={(e) => setDraft({ ...draft, resource: e.target.value })}
                placeholder="Optional room, staff, or crew"
                className={`${inputClass} mt-1 px-4 font-normal`}
              />
            )}
          </label>

          <label className="block text-[13px] font-semibold">
            Notes
            <textarea
              rows={2}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Preparation details or meeting link"
              className={`${inputClass} mt-1 !rounded-[min(var(--c-p),16px)] px-4 py-2 font-normal`}
            />
          </label>

          {conflicts.length > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[calc(var(--c-r)*0.55)] border border-amber-500/40 bg-amber-500/10 p-3 text-[12px] text-[var(--c-ink)]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Double-booking warning ({conflicts.length}{" "}
                  {conflicts.length === 1 ? "overlap" : "overlaps"})
                </p>
                <ul className="mt-1 space-y-0.5 text-[var(--c-muted)]">
                  {conflicts.slice(0, 3).map((c) => (
                    <li key={c.id}>
                      {c.title} · {c.start.slice(0, 10)} {formatEventTime(c.start)}
                      {c.resource ? ` (${c.resource})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap gap-2">
              {onDelete && (
                <PillButton
                  onClick={onDelete}
                  className="!px-3 text-red-600 hover:border-red-500"
                  aria-label="Delete event"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </PillButton>
              )}
              {onOpenDeal && (
                <PillButton onClick={onOpenDeal} className="!px-3">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Deal
                </PillButton>
              )}
              {onOpenRecord && (
                <PillButton onClick={onOpenRecord} className="!px-3">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Record
                </PillButton>
              )}
            </div>
            <div className="flex gap-2">
              <PillButton onClick={onClose}>Cancel</PillButton>
              <PillButton solid type="submit" disabled={Boolean(invalidRange)}>
                {draft.existingId ? "Save changes" : "Create event"}
              </PillButton>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

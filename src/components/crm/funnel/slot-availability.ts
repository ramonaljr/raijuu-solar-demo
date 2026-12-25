import { resolveApiUrl } from "../api-url";
import type { CalendarEvent, CrmState } from "../types";

export interface SlotOption {
  id: string;
  label: string;
  dayLabel: string;
  timeLabel: string;
  /** ISO 8601 start datetime */
  start: string;
  /** ISO 8601 end datetime */
  end: string;
  resource?: string;
  busy: boolean;
  busyReason?: string;
}

export interface SlotDayGroup {
  id: string;
  dateIso: string;
  weekday: string;
  dateLabel: string;
  dayLabel: string;
  slots: SlotOption[];
}

export interface GenerateSlotsOptions {
  days?: number;
  includeWeekends?: boolean;
  times: readonly string[];
  durationMinutes?: number;
  startOffsetDays?: number;
  resource?: string;
  busyEvents?: CalendarEvent[];
  tzLabel?: string;
  /** Optional deterministic base date (useful for testing). Defaults to `new Date()`. */
  now?: Date;
}

/** Parses `"10:00 AM"`, `"1:30 PM"`, `"14:00"`, `"9:30 AM ET"`, etc. into `{ hours, minutes }`. */
function parseTimeLabel(raw: string): { hours: number; minutes: number } | null {
  const match = /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i.exec(raw.trim());
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? "0");
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

function toLocalDateIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Converts a local `YYYY-MM-DD` date + human time label (`"10:30 AM"`) into
 * an ISO start/end datetime pair.
 */
export function buildIsoRangeFromDateTime(
  dateIso: string,
  timeLabel: string,
  durationMinutes = 30,
): { start: string; end: string } {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso.trim());
  const parsedTime = parseTimeLabel(timeLabel) ?? { hours: 10, minutes: 0 };
  const base = dateMatch
    ? new Date(
        Number(dateMatch[1]),
        Number(dateMatch[2]) - 1,
        Number(dateMatch[3]),
        parsedTime.hours,
        parsedTime.minutes,
        0,
        0,
      )
    : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const end = new Date(base.getTime() + Math.max(15, durationMinutes) * 60 * 1000);
  return {
    start: base.toISOString(),
    end: end.toISOString(),
  };
}

function normalizeEventMs(value: string): number | null {
  if (!value) return null;
  const parsed = new Date(value);
  const ms = parsed.getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Checks whether `[startIso, endIso]` overlaps any active CRM `CalendarEvent`.
 * When both the slot and event specify a `resource`, they only conflict if they
 * refer to the same resource (case-insensitive substring or equality).
 */
export function isIntervalBusy(
  startIso: string,
  endIso: string,
  busyEvents: readonly CalendarEvent[] = [],
  resource?: string,
): { busy: boolean; reason?: string } {
  const s = normalizeEventMs(startIso);
  const e = normalizeEventMs(endIso);
  if (s === null || e === null || e <= s) return { busy: false };

  const targetResource = resource?.trim().toLowerCase();

  for (const evt of busyEvents) {
    if (!evt || evt.status === "cancelled") continue;
    const es = normalizeEventMs(evt.start);
    const ee = normalizeEventMs(evt.end);
    if (es === null || ee === null) continue;
    if (es < e && ee > s) {
      const evtResource = evt.resource?.trim().toLowerCase();
      if (targetResource && evtResource && evtResource !== targetResource) {
        continue;
      }
      return {
        busy: true,
        reason: evt.title || "Already booked",
      };
    }
  }
  return { busy: false };
}

/**
 * Reads active CRM calendar events from sandbox `localStorage` for conflict checking.
 * Returns `[]` safely during SSR or when storage is empty/malformed.
 */
export function readBusyEvents(storageKey: string): CalendarEvent[] {
  if (typeof window === "undefined" || !storageKey) return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<CrmState>;
    const events = Array.isArray(parsed.events) ? parsed.events : [];
    return events.filter((e): e is CalendarEvent => Boolean(e && e.start && e.end && e.status !== "cancelled"));
  } catch {
    return [];
  }
}

/**
 * Subscribes to same-tab (`raijuu:crm-saved`), cross-tab (`storage`), and window
 * `focus` updates so newly booked CRM events disable conflicting slots immediately.
 */
export function subscribeBusyEvents(
  storageKey: string,
  onChange: () => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (evt: StorageEvent) => {
    if (!evt.key || evt.key === storageKey) onChange();
  };
  const onLocalSave = (evt: Event) => {
    const detail = (evt as CustomEvent<{ key?: string }>).detail;
    if (!detail?.key || detail.key === storageKey) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("focus", onChange);
  window.addEventListener("raijuu:crm-saved", onLocalSave);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("focus", onChange);
    window.removeEventListener("raijuu:crm-saved", onLocalSave);
  };
}

/**
 * Fetches active calendar events from `GET /api/crm` when a live backend
 * (Supabase or Twenty) is connected. Silently returns `[]` in sandbox/offline mode.
 */
export async function fetchLiveBusyEvents(basePath?: string): Promise<CalendarEvent[]> {
  if (typeof window === "undefined") return [];
  try {
    const res = await fetch(resolveApiUrl("/api/crm", basePath), {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { mode?: string; state?: Partial<CrmState> | null };
    if (!data || data.mode === "sandbox" || !data.state) return [];
    const events = Array.isArray(data.state.events) ? data.state.events : [];
    return events.filter((e): e is CalendarEvent => Boolean(e && e.start && e.end && e.status !== "cancelled"));
  } catch {
    return [];
  }
}

/**
 * Generates real upcoming booking day groups and flags slots that conflict with
 * existing CRM `CalendarEvent` entries.
 */
export function generateUpcomingSlots(opts: GenerateSlotsOptions): SlotDayGroup[] {
  const days = opts.days ?? 3;
  const includeWeekends = opts.includeWeekends ?? false;
  const durationMinutes = opts.durationMinutes ?? 30;
  const startOffsetDays = opts.startOffsetDays ?? 1;
  const busyEvents = opts.busyEvents ?? [];
  const tzSuffix = opts.tzLabel ? ` ${opts.tzLabel.trim()}` : "";

  const cursor = new Date(opts.now ? opts.now.getTime() : Date.now());
  cursor.setHours(12, 0, 0, 0);
  if (startOffsetDays > 1) {
    cursor.setDate(cursor.getDate() + (startOffsetDays - 1));
  }

  const groups: SlotDayGroup[] = [];
  let added = 0;
  let guard = 0;

  while (added < days && guard < 30) {
    guard += 1;
    cursor.setDate(cursor.getDate() + 1);
    const dow = cursor.getDay();
    if (!includeWeekends && (dow === 0 || dow === 6)) continue;

    const dateIso = toLocalDateIso(cursor);
    const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(cursor);
    const dateLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(cursor);
    const dayLabel = `${weekday}, ${dateLabel}`;

    const slots: SlotOption[] = opts.times.map((timeLabel, idx) => {
      const { start, end } = buildIsoRangeFromDateTime(dateIso, timeLabel, durationMinutes);
      const conflict = isIntervalBusy(start, end, busyEvents, opts.resource);
      return {
        id: `${dateIso}-${idx}`,
        label: `${dayLabel} at ${timeLabel}${tzSuffix}`,
        dayLabel,
        timeLabel,
        start,
        end,
        ...(opts.resource ? { resource: opts.resource } : {}),
        busy: conflict.busy,
        ...(conflict.reason ? { busyReason: conflict.reason } : {}),
      };
    });

    groups.push({
      id: `day-${added}`,
      dateIso,
      weekday,
      dateLabel,
      dayLabel,
      slots,
    });
    added += 1;
  }

  return groups;
}

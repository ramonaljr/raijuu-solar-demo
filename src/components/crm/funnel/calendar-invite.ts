/**
 * RFC 5545 `.ics` calendar invite generator and Google Calendar deep-link builder.
 * Pure TypeScript with zero runtime dependencies.
 */

export interface CalendarInviteInput {
  title: string;
  /** ISO date or datetime string (e.g. `2026-12-26T10:00:00.000Z` or `2026-12-26`). */
  start: string;
  /** ISO date or datetime string. Defaults to start + 30 minutes (or +1 day for all-day dates). */
  end?: string;
  description?: string;
  location?: string;
  organizerName?: string;
  organizerEmail?: string;
  attendeeName?: string;
  attendeeEmail?: string;
  uid?: string;
}

function isDateOnly(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
}

function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function formatDateOnly(iso: string): string {
  return iso.trim().slice(0, 10).replace(/-/g, "");
}

function addDaysToDateOnly(iso: string, days: number): string {
  const [y, m, d] = iso.trim().slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function stableHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function resolveRange(input: CalendarInviteInput): {
  allDay: boolean;
  startValue: string;
  endValue: string;
} {
  if (isDateOnly(input.start)) {
    const startValue = formatDateOnly(input.start);
    const endValue =
      input.end && isDateOnly(input.end)
        ? formatDateOnly(input.end)
        : addDaysToDateOnly(input.start, 1);
    return { allDay: true, startValue, endValue };
  }

  const startDate = new Date(input.start);
  const safeStart = Number.isNaN(startDate.getTime()) ? new Date() : startDate;
  const endDate = input.end ? new Date(input.end) : new Date(safeStart.getTime() + 30 * 60 * 1000);
  const safeEnd =
    Number.isNaN(endDate.getTime()) || endDate.getTime() <= safeStart.getTime()
      ? new Date(safeStart.getTime() + 30 * 60 * 1000)
      : endDate;

  return {
    allDay: false,
    startValue: formatUtcStamp(safeStart),
    endValue: formatUtcStamp(safeEnd),
  };
}

/** Builds RFC 5545 compliant `.ics` content using CRLF line endings. */
export function buildIcsContent(input: CalendarInviteInput): string {
  const { allDay, startValue, endValue } = resolveRange(input);
  const uid =
    input.uid?.trim() ||
    `${stableHash(`${input.title}|${input.start}|${input.end ?? ""}|${input.location ?? ""}`)}@raijuu.app`;
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Raijuu//Funnel Calendar Invite//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${formatUtcStamp(new Date())}`,
    allDay ? `DTSTART;VALUE=DATE:${startValue}` : `DTSTART:${startValue}`,
    allDay ? `DTEND;VALUE=DATE:${endValue}` : `DTEND:${endValue}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
  ];

  if (input.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(input.description)}`);
  }
  if (input.location) {
    lines.push(`LOCATION:${escapeIcsText(input.location)}`);
  }
  if (input.organizerEmail) {
    const cn = input.organizerName ? `;CN=${escapeIcsText(input.organizerName)}` : "";
    lines.push(`ORGANIZER${cn}:mailto:${input.organizerEmail.trim()}`);
  }
  if (input.attendeeEmail) {
    const cn = input.attendeeName ? `;CN=${escapeIcsText(input.attendeeName)}` : "";
    lines.push(`ATTENDEE${cn}:mailto:${input.attendeeEmail.trim()}`);
  }

  lines.push("STATUS:CONFIRMED", "END:VEVENT", "END:VCALENDAR", "");
  return lines.join("\r\n");
}

/** Triggers a browser download for the `.ics` invite file. */
export function downloadIcs(
  input: CalendarInviteInput,
  filename?: string,
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const content = buildIcsContent(input);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const slug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `${slug || "appointment"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Builds a Google Calendar "Add Event" URL. */
export function buildGoogleCalendarUrl(input: CalendarInviteInput): string {
  const { startValue, endValue } = resolveRange(input);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${startValue}/${endValue}`,
  });
  if (input.description) params.set("details", input.description);
  if (input.location) params.set("location", input.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

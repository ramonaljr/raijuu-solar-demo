"use client";

/**
 * Persists funnel draft answers in `sessionStorage` (24-hour TTL) and provides
 * an accessible-hidden honeypot input for silent bot/spam filtering.
 */

const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export const HONEYPOT_FIELD_NAME = "company_website";

interface StoredDraft<T> {
  savedAt: number;
  data: T;
}

export function loadFunnelDraft<T>(key: string): T | null {
  if (typeof window === "undefined" || !key) return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDraft<T>>;
    if (
      typeof parsed?.savedAt !== "number" ||
      Date.now() - parsed.savedAt > DRAFT_TTL_MS ||
      parsed.data === undefined
    ) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function saveFunnelDraft<T>(key: string, data: T): void {
  if (typeof window === "undefined" || !key) return;
  try {
    const payload: StoredDraft<T> = { savedAt: Date.now(), data };
    window.sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearFunnelDraft(key: string): void {
  if (typeof window === "undefined" || !key) return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function isHoneypotTripped(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/** Visually & keyboard hidden trap field that real users never fill in. */
export function HoneypotField({
  value,
  onChange,
  name = HONEYPOT_FIELD_NAME,
}: {
  value: string;
  onChange: (value: string) => void;
  name?: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        left: "-9999px",
        top: "auto",
        width: "1px",
        height: "1px",
        overflow: "hidden",
        opacity: 0,
        pointerEvents: "none",
      }}
    >
      <label htmlFor={`hp-${name}`}>Leave this field empty</label>
      <input
        id={`hp-${name}`}
        name={name}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
      />
    </div>
  );
}

/**
 * Captures and persists UTM attribution, ad click IDs, and external referrers
 * across funnel navigation inside `sessionStorage`.
 */

export interface UtmAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  fbclid?: string;
  msclkid?: string;
  ref?: string;
  referrer?: string;
  landingPath?: string;
  capturedAt?: string;
}

const STORAGE_KEY = "raijuu:funnel:utm:v1";

const TRACKED_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "gclid",
  "fbclid",
  "msclkid",
  "ref",
] as const;

function sanitize(value: string | null | undefined, max = 160): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, max);
}

function sanitizeReferrer(referrer: string | null | undefined, currentOrigin?: string): string | undefined {
  if (!referrer) return undefined;
  const trimmed = referrer.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (currentOrigin && parsed.origin === currentOrigin) return undefined;
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
    return `${parsed.hostname}${parsed.pathname === "/" ? "" : parsed.pathname}`.slice(0, 160);
  } catch {
    return undefined;
  }
}

export function readUtmAttribution(): UtmAttribution {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as UtmAttribution;
  } catch {
    return {};
  }
}

export function captureUtmAttribution(
  overrideSearch?: string,
  overrideReferrer?: string,
  overrideOrigin?: string,
): UtmAttribution {
  const existing = readUtmAttribution();
  const isBrowser = typeof window !== "undefined";
  const search = overrideSearch ?? (isBrowser ? window.location.search : "");
  const referrer = overrideReferrer ?? (isBrowser ? document.referrer : "");
  const origin = overrideOrigin ?? (isBrowser ? window.location.origin : undefined);

  const params = new URLSearchParams(search);
  const incoming: UtmAttribution = {};
  let hasNewParam = false;

  for (const key of TRACKED_PARAMS) {
    const val = sanitize(params.get(key));
    if (val) {
      incoming[key] = val;
      hasNewParam = true;
    }
  }

  const extRef = sanitizeReferrer(referrer, origin);
  if (extRef && !existing.referrer) {
    incoming.referrer = extRef;
  }

  const merged: UtmAttribution = {
    ...existing,
    ...incoming,
    ...(hasNewParam || !existing.capturedAt ? { capturedAt: new Date().toISOString() } : {}),
    ...(isBrowser && !existing.landingPath
      ? { landingPath: window.location.pathname.slice(0, 160) }
      : {}),
  };

  if (isBrowser && Object.keys(merged).length > 0) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota or privacy errors
    }
  }

  return merged;
}

export function clearUtmAttribution(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Formats a concise human-readable source string for CRM deal lists.
 * Example: `Google · Q1 Solar` or `Meta Ads` or fallback (`Live Funnel Demo`).
 */
export function formatAttributionSource(
  fallbackSource: string,
  utm?: UtmAttribution | null,
): string {
  if (!utm) return fallbackSource;
  const primary = utm.utm_source
    ? titleCase(utm.utm_source)
    : utm.gclid
      ? "Google Ads"
      : utm.fbclid
        ? "Meta Ads"
        : utm.msclkid
          ? "Microsoft Ads"
          : utm.ref
            ? `Ref: ${utm.ref}`
            : utm.referrer
              ? utm.referrer.replace(/^www\./, "")
              : undefined;
  if (!primary) return fallbackSource;
  if (utm.utm_campaign) return `${primary} · ${utm.utm_campaign}`;
  if (utm.utm_medium) return `${primary} · ${titleCase(utm.utm_medium)}`;
  return primary;
}

/** Returns normalized attribution tags for CRM deal filtering. */
export function attributionTags(utm?: UtmAttribution | null): string[] {
  if (!utm) return [];
  const tags: string[] = [];
  if (utm.utm_source) tags.push(`src:${utm.utm_source.toLowerCase()}`);
  if (utm.utm_medium) tags.push(`med:${utm.utm_medium.toLowerCase()}`);
  if (utm.utm_campaign) tags.push(`camp:${utm.utm_campaign.toLowerCase()}`);
  if (utm.gclid) tags.push("google-ads");
  if (utm.fbclid) tags.push("meta-ads");
  if (utm.msclkid) tags.push("microsoft-ads");
  if (utm.ref) tags.push(`ref:${utm.ref.toLowerCase()}`);
  return Array.from(new Set(tags));
}

/** Returns flat attribution custom-field values suitable for `deal.values`. */
export function attributionValues(
  utm?: UtmAttribution | null,
): Record<string, string> {
  if (!utm) return {};
  const out: Record<string, string> = {};
  if (utm.utm_source) out.utm_source = utm.utm_source;
  if (utm.utm_medium) out.utm_medium = utm.utm_medium;
  if (utm.utm_campaign) out.utm_campaign = utm.utm_campaign;
  if (utm.utm_content) out.utm_content = utm.utm_content;
  if (utm.utm_term) out.utm_term = utm.utm_term;
  if (utm.gclid) out.gclid = utm.gclid;
  if (utm.fbclid) out.fbclid = utm.fbclid;
  if (utm.msclkid) out.msclkid = utm.msclkid;
  if (utm.ref) out.ref = utm.ref;
  if (utm.referrer) out.referrer = utm.referrer;
  return out;
}

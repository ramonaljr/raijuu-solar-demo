/**
 * Resolves CRM API paths against Next.js `basePath` so the same client code
 * works in standalone mode (`/api/crm`) and in every `/<slug>-demo` deployment
 * (`/accounting-demo/api/crm`, `/solar-demo/api/crm`, etc.).
 */

const DEMO_BASE_PATH_RE = /^(\/[a-z0-9-]+-demo)(?:\/|$)/i;

function normalizeBasePath(basePath?: string): string {
  if (!basePath) return "";
  const trimmed = basePath.trim().replace(/\/+$/, "");
  if (!trimmed || trimmed === "/") return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

/** Detects a `/<slug>-demo` Next.js basePath from `window.location.pathname`. */
export function detectDemoBasePath(pathname?: string): string {
  const path =
    pathname ??
    (typeof window !== "undefined" ? window.location.pathname : "");
  if (!path) return "";
  const match = DEMO_BASE_PATH_RE.exec(path);
  return match ? match[1] : "";
}

/**
 * Prepends an explicit `basePath`, or auto-detects `/<slug>-demo` in the
 * browser when `basePath` is omitted. Absolute http(s) URLs are unchanged.
 */
export function resolveApiUrl(path: string, basePath?: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const prefix =
    basePath !== undefined
      ? normalizeBasePath(basePath)
      : detectDemoBasePath();
  if (!prefix) return cleanPath;
  if (cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)) {
    return cleanPath;
  }
  return `${prefix}${cleanPath}`;
}

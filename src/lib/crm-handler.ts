import { createHmac, timingSafeEqual } from "node:crypto";
import {
  createOrUpdateGhlOpportunity,
  normalizeGhlWebhookPayload,
  sendGhlConversationMessage,
  testGhlAuth,
  toGhlContact,
  toGhlOpportunity,
  upsertGhlContact,
  type GhlTarget,
} from "@/lib/ghl";
import type { CrmDeal } from "@/components/crm/types";

/* -------------------------------------------------------------------------- */
/*                               Types & Env                                  */
/* -------------------------------------------------------------------------- */

export type ServerBackendMode = "sandbox" | "supabase" | "twenty";

export interface ServerCrmCapabilities {
  supabase: boolean;
  twenty: boolean;
  ghl: boolean;
  email: boolean;
  sms: boolean;
  resend: boolean;
  twilio: boolean;
  webhookSecret: boolean;
  authRequired: boolean;
}

export type CrmUserRole = "admin" | "staff";

export interface CrmSessionPayload {
  email: string;
  role: CrmUserRole;
  /** Unix epoch timestamp in seconds */
  exp: number;
}

type EnvMap = Record<string, string | undefined>;

const DISPATCH_TIMEOUT_MS = 8_000;
const PREVIEW_LIMIT = 500;
const SESSION_COOKIE_NAME = "raijuu_crm_session";
const SESSION_TTL_SECONDS = 604_800; // 7 days

function getEnv(env?: EnvMap): EnvMap {
  return env ?? (typeof process !== "undefined" ? process.env : {});
}

function has(env: EnvMap, key: string): boolean {
  return Boolean(env[key]?.trim());
}

/**
 * Inspects server environment variables and reports which backends are active.
 * NEVER returns secret values.
 */
export function detectBackendCapabilities(env?: EnvMap): {
  mode: ServerBackendMode;
  capabilities: ServerCrmCapabilities;
} {
  const e = getEnv(env);
  const supabase = has(e, "SUPABASE_URL") && has(e, "SUPABASE_SERVICE_ROLE_KEY");
  const twenty = has(e, "TWENTY_API_URL") && has(e, "TWENTY_API_KEY");
  const ghl = has(e, "GHL_API_TOKEN") && has(e, "GHL_LOCATION_ID");
  const resend = has(e, "RESEND_API_KEY");
  const twilio =
    has(e, "TWILIO_ACCOUNT_SID") &&
    has(e, "TWILIO_AUTH_TOKEN") &&
    has(e, "TWILIO_FROM_NUMBER");
  const webhookSecret = has(e, "CRM_WEBHOOK_SECRET");
  const supabaseAuth = has(e, "SUPABASE_URL") && has(e, "SUPABASE_ANON_KEY");
  const credentialsAuth = has(e, "CRM_ADMIN_EMAIL") && has(e, "CRM_ADMIN_PASSWORD");
  const authRequired =
    e.CRM_REQUIRE_AUTH?.trim() === "true" && (supabaseAuth || credentialsAuth);

  const preferred = e.CRM_BACKEND_MODE?.trim().toLowerCase();
  let mode: ServerBackendMode = "sandbox";
  if (preferred === "twenty" && twenty) mode = "twenty";
  else if (preferred === "supabase" && supabase) mode = "supabase";
  else if (supabase) mode = "supabase";
  else if (twenty) mode = "twenty";

  return {
    mode,
    capabilities: {
      supabase,
      twenty,
      ghl,
      resend,
      twilio,
      email: resend || ghl,
      sms: twilio || ghl,
      webhookSecret,
      authRequired,
    },
  };
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(extraHeaders ?? {}),
    },
  });
}

function workspaceSlugFromRequest(req: Request, env: EnvMap): string {
  const header = req.headers.get("x-crm-workspace")?.trim();
  if (header && /^[a-z0-9][a-z0-9-_]{0,63}$/i.test(header)) return header;
  try {
    const url = new URL(req.url);
    const qp = url.searchParams.get("workspace")?.trim();
    if (qp && /^[a-z0-9][a-z0-9-_]{0,63}$/i.test(qp)) return qp;
    const match = /^\/([a-z0-9-]+-demo)(?:\/|$)/i.exec(url.pathname);
    if (match) return match[1].toLowerCase();
  } catch {
    // ignore malformed URL
  }
  return env.CRM_WORKSPACE_SLUG?.trim() || "default";
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/* -------------------------------------------------------------------------- */
/*                         Auth & Signed Session Cookie                       */
/* -------------------------------------------------------------------------- */

function getAuthSecret(env: EnvMap): string {
  return (
    env.CRM_AUTH_SECRET?.trim() ||
    env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    env.CRM_ADMIN_PASSWORD?.trim() ||
    ""
  );
}

function authProviders(env: EnvMap): {
  supabaseAuth: boolean;
  credentials: boolean;
} {
  return {
    supabaseAuth: has(env, "SUPABASE_URL") && has(env, "SUPABASE_ANON_KEY"),
    credentials: has(env, "CRM_ADMIN_EMAIL") && has(env, "CRM_ADMIN_PASSWORD"),
  };
}

/**
 * Signs a session payload (`{ email, role, exp }`) using HMAC-SHA256.
 * `exp` defaults to 7 days from now (Unix epoch seconds).
 */
export function createSessionToken(
  payload: { email: string; role: CrmUserRole; exp?: number },
  secret: string,
): string {
  const full: CrmSessionPayload = {
    email: payload.email,
    role: payload.role,
    exp:
      typeof payload.exp === "number" && Number.isFinite(payload.exp)
        ? Math.floor(payload.exp)
        : Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and returns its payload, or
 * `null` if missing, malformed, tampered, or expired.
 */
export function verifySessionToken(
  token: string | null | undefined,
  secret: string,
): CrmSessionPayload | null {
  if (!token || !secret || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [body, sig] = parts;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  if (!constantTimeEquals(sig, expected)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as Partial<CrmSessionPayload>;
    if (
      typeof parsed.email !== "string" ||
      !parsed.email.trim() ||
      (parsed.role !== "admin" && parsed.role !== "staff") ||
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return { email: parsed.email, role: parsed.role, exp: parsed.exp };
  } catch {
    return null;
  }
}

function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  const fwd = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (fwd === "https") return true;
  return req.url.toLowerCase().startsWith("https://");
}

function buildSessionCookieHeader(req: Request, value: string, maxAge: number): string {
  const secure = isHttpsRequest(req) ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

function getSessionFromRequest(req: Request, env: EnvMap): CrmSessionPayload | null {
  const secret = getAuthSecret(env);
  if (!secret) return null;
  return verifySessionToken(readCookie(req, SESSION_COOKIE_NAME), secret);
}

/* -------------------------------------------------------------------------- */
/*                           GET/POST/DELETE /api/crm/auth                    */
/* -------------------------------------------------------------------------- */

export async function handleAuthGet(
  req: Request,
  envOverride?: EnvMap,
): Promise<Response> {
  const env = getEnv(envOverride);
  const { capabilities } = detectBackendCapabilities(env);
  const session = getSessionFromRequest(req, env);
  return jsonResponse({
    authRequired: capabilities.authRequired,
    user: session ? { email: session.email, role: session.role } : null,
    providers: authProviders(env),
  });
}

export async function handleAuthPost(
  req: Request,
  envOverride?: EnvMap,
): Promise<Response> {
  const env = getEnv(envOverride);
  const providers = authProviders(env);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ ok: false, error: "Request body must be a JSON object" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
  }

  const action = typeof body.action === "string" ? body.action : "login";

  if (action === "magic-link") {
    if (!providers.supabaseAuth) {
      return jsonResponse(
        { ok: false, error: "Supabase Auth is not configured for magic links" },
        400,
      );
    }
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!email || !email.includes("@")) {
      return jsonResponse({ ok: false, error: "A valid email address is required" }, 400);
    }
    const anonKey = env.SUPABASE_ANON_KEY!.trim();
    try {
      const res = await fetchWithTimeout(`${supabaseBase(env)}/auth/v1/otp`, {
        method: "POST",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, create_user: false }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        return jsonResponse(
          {
            ok: false,
            error: String(errBody.msg ?? errBody.message ?? `Magic link failed (HTTP ${res.status})`),
          },
          res.status >= 400 && res.status < 500 ? res.status : 502,
        );
      }
      return jsonResponse({ ok: true, message: "Magic link sent. Check your inbox." });
    } catch (err) {
      return jsonResponse(
        { ok: false, error: err instanceof Error ? err.message : "Magic link request failed" },
        502,
      );
    }
  }

  if (action === "login") {
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      return jsonResponse({ ok: false, error: "Email and password are required" }, 400);
    }

    const emailLower = email.toLowerCase();
    let authenticated: { email: string; role: CrmUserRole } | null = null;

    // 1. Admin credentials
    const adminEmail = env.CRM_ADMIN_EMAIL?.trim();
    const adminPassword = env.CRM_ADMIN_PASSWORD?.trim();
    if (
      adminEmail &&
      adminPassword &&
      constantTimeEquals(emailLower, adminEmail.toLowerCase()) &&
      constantTimeEquals(password, adminPassword)
    ) {
      authenticated = { email: adminEmail, role: "admin" };
    }

    // 2. Staff credentials
    if (!authenticated) {
      const staffEmail = env.CRM_STAFF_EMAIL?.trim();
      const staffPassword = env.CRM_STAFF_PASSWORD?.trim();
      if (
        staffEmail &&
        staffPassword &&
        constantTimeEquals(emailLower, staffEmail.toLowerCase()) &&
        constantTimeEquals(password, staffPassword)
      ) {
        authenticated = { email: staffEmail, role: "staff" };
      }
    }

    // 3. Supabase Auth password grant
    if (!authenticated && providers.supabaseAuth) {
      const anonKey = env.SUPABASE_ANON_KEY!.trim();
      try {
        const res = await fetchWithTimeout(
          `${supabaseBase(env)}/auth/v1/token?grant_type=password`,
          {
            method: "POST",
            headers: {
              apikey: anonKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ email, password }),
          },
        );
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            user?: { email?: string; app_metadata?: { role?: string } };
          };
          const role: CrmUserRole =
            data.user?.app_metadata?.role === "staff" ? "staff" : "admin";
          authenticated = {
            email: data.user?.email || email,
            role,
          };
        }
      } catch {
        // Fall through to 401
      }
    }

    if (!authenticated) {
      return jsonResponse({ ok: false, error: "Invalid email or password" }, 401);
    }

    const secret = getAuthSecret(env);
    if (!secret) {
      return jsonResponse(
        { ok: false, error: "Server auth secret is not configured" },
        500,
      );
    }

    const token = createSessionToken(authenticated, secret);
    return jsonResponse(
      { ok: true, user: authenticated },
      200,
      { "Set-Cookie": buildSessionCookieHeader(req, token, SESSION_TTL_SECONDS) },
    );
  }

  return jsonResponse({ ok: false, error: "Unknown auth action" }, 400);
}

export async function handleAuthDelete(req: Request): Promise<Response> {
  return jsonResponse(
    { ok: true },
    200,
    { "Set-Cookie": buildSessionCookieHeader(req, "", 0) },
  );
}

/* -------------------------------------------------------------------------- */
/*                               SSRF Guard                                   */
/* -------------------------------------------------------------------------- */

function isBlockedIpv4(octets: number[]): boolean {
  if (octets.length !== 4 || octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  return false;
}

function parseDottedIpv4(host: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

function isBlockedIpv6(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "::" || h === "::1" || h === "0:0:0:0:0:0:0:1" || h === "0:0:0:0:0:0:0:0") {
    return true;
  }
  // Unique local addresses fc00::/7 (fc.. or fd..)
  if (/^f[cd][0-9a-f]{2}:/i.test(h) || /^f[cd][0-9a-f]{0,2}$/i.test(h)) {
    return true;
  }
  // Link-local fe80::/10 (fe80..febf)
  if (/^fe[89ab][0-9a-f]:/i.test(h)) {
    return true;
  }
  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (h.startsWith("::ffff:")) {
    const rest = h.slice(7);
    const ipv4 = parseDottedIpv4(rest);
    if (ipv4) return isBlockedIpv4(ipv4);
    const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(rest);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      return isBlockedIpv4([(hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255]);
    }
    return true;
  }
  return false;
}

/**
 * Validates that an outbound webhook URL uses http(s) and does not target
 * localhost, loopback, link-local, metadata, or RFC1918/ULA private ranges.
 */
export function isSafeWebhookUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }
  const rawHost = parsed.hostname.toLowerCase();
  if (!rawHost) return false;

  // Strip IPv6 brackets
  const isBracketedV6 = rawHost.startsWith("[") && rawHost.endsWith("]");
  const host = isBracketedV6 ? rawHost.slice(1, -1) : rawHost;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return false;
  }

  // Block integer / hex obfuscated IPv4 hostnames (e.g. http://2130706433, http://0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return false;
  }

  const ipv4 = parseDottedIpv4(host);
  if (ipv4) {
    return !isBlockedIpv4(ipv4);
  }

  if (isBracketedV6 || host.includes(":")) {
    return !isBlockedIpv6(host);
  }

  return true;
}

/* -------------------------------------------------------------------------- */
/*                          Supabase REST Helpers                             */
/* -------------------------------------------------------------------------- */

function supabaseBase(env: EnvMap): string {
  return (env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
}

function supabaseHeaders(env: EnvMap): Record<string, string> {
  const key = (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DISPATCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function toIsoTimestamp(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof value === "string" && value.trim()) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

function toIsoDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  return null;
}

async function loadSupabaseState(
  slug: string,
  env: EnvMap,
): Promise<{ state: unknown | null; updatedAt?: string }> {
  const url = `${supabaseBase(env)}/rest/v1/crm_workspaces?slug=eq.${encodeURIComponent(slug)}&select=state_snapshot,updated_at&limit=1`;
  const res = await fetchWithTimeout(url, {
    method: "GET",
    headers: supabaseHeaders(env),
  });
  if (!res.ok) {
    throw new Error(`Supabase load failed (HTTP ${res.status})`);
  }
  const rows = (await res.json()) as Array<{
    state_snapshot?: unknown;
    updated_at?: string;
  }>;
  if (!Array.isArray(rows) || rows.length === 0) return { state: null };
  return {
    state: rows[0].state_snapshot ?? null,
    updatedAt: rows[0].updated_at,
  };
}

async function saveSupabaseState(
  slug: string,
  state: unknown,
  env: EnvMap,
): Promise<{ warnings: string[]; synced?: { deals: number; tasks: number } }> {
  const obj = state && typeof state === "object" ? (state as Record<string, unknown>) : {};
  const settings =
    obj.settings && typeof obj.settings === "object"
      ? (obj.settings as Record<string, unknown>)
      : {};
  const payload = {
    slug,
    currency:
      typeof settings.currency === "string" &&
      ["USD", "PHP", "EUR", "GBP"].includes(settings.currency)
        ? settings.currency
        : "USD",
    monthly_target:
      typeof settings.monthlyTarget === "number" ? settings.monthlyTarget : 0,
    mode: "supabase",
    version: typeof obj.version === "number" ? obj.version : 3,
    state_snapshot: state,
  };
  const url = `${supabaseBase(env)}/rest/v1/crm_workspaces?on_conflict=slug`;
  const res = await fetchWithTimeout(url, {
    method: "POST",
    headers: {
      ...supabaseHeaders(env),
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Supabase save failed (HTTP ${res.status})`);
  }

  // Best-effort sync of normalized crm_deals and crm_tasks rows using exact schema.sql columns.
  // Never fail the workspace snapshot save if normalized sync encounters an error.
  const warnings: string[] = [];
  let workspaceId: string | null = null;
  try {
    const rows = (await res.json().catch(() => [])) as Array<{ id?: unknown }>;
    if (Array.isArray(rows) && typeof rows[0]?.id === "string" && rows[0].id) {
      workspaceId = rows[0].id;
    }
  } catch {
    workspaceId = null;
  }

  if (!workspaceId) {
    return { warnings };
  }

  let syncedDeals = 0;
  let syncedTasks = 0;

  const rawDeals = Array.isArray(obj.deals) ? obj.deals : [];
  const dealRows = rawDeals
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object" && typeof (d as Record<string, unknown>).id === "string" && typeof (d as Record<string, unknown>).name === "string"))
    .map((d) => ({
      workspace_id: workspaceId,
      id: String(d.id),
      name: String(d.name),
      company: typeof d.company === "string" ? d.company : null,
      email: typeof d.email === "string" ? d.email : null,
      phone: typeof d.phone === "string" ? d.phone : null,
      title: typeof d.title === "string" ? d.title : "",
      value: typeof d.value === "number" && Number.isFinite(d.value) ? d.value : 0,
      score: typeof d.score === "number" && Number.isFinite(d.score) ? Math.round(d.score) : 0,
      stage: typeof d.stage === "string" ? d.stage : "new",
      owner: typeof d.owner === "string" ? d.owner : "",
      source: typeof d.source === "string" ? d.source : "",
      age: typeof d.age === "string" ? d.age : "",
      slot: typeof d.slot === "string" ? d.slot : null,
      live: Boolean(d.live),
      closed_at: toIsoTimestamp(d.closedAt),
      lost_reason: typeof d.lostReason === "string" ? d.lostReason : null,
      company_ids: Array.isArray(d.companyIds) ? d.companyIds.map(String) : [],
      tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      values: d.values && typeof d.values === "object" && !Array.isArray(d.values) ? d.values : {},
      messages: Array.isArray(d.messages) ? d.messages : [],
      notes: Array.isArray(d.notes) ? d.notes : [],
      log: Array.isArray(d.log) ? d.log : [],
    }));

  if (dealRows.length > 0) {
    try {
      const dealsRes = await fetchWithTimeout(
        `${supabaseBase(env)}/rest/v1/crm_deals?on_conflict=workspace_id,id`,
        {
          method: "POST",
          headers: {
            ...supabaseHeaders(env),
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify(dealRows),
        },
      );
      if (dealsRes.ok) {
        syncedDeals = dealRows.length;
      } else {
        warnings.push(`crm_deals sync failed (HTTP ${dealsRes.status})`);
      }
    } catch (err) {
      warnings.push(
        `crm_deals sync error: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const rawTasks = Array.isArray(obj.tasks) ? obj.tasks : [];
  const taskRows = rawTasks
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object" && typeof (t as Record<string, unknown>).id === "string" && typeof (t as Record<string, unknown>).title === "string"))
    .map((t) => ({
      workspace_id: workspaceId,
      id: String(t.id),
      title: String(t.title),
      due: toIsoDate(t.due),
      done: Boolean(t.done),
      deal_id: typeof t.dealId === "string" ? t.dealId : null,
    }));

  if (taskRows.length > 0) {
    try {
      const tasksRes = await fetchWithTimeout(
        `${supabaseBase(env)}/rest/v1/crm_tasks?on_conflict=workspace_id,id`,
        {
          method: "POST",
          headers: {
            ...supabaseHeaders(env),
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify(taskRows),
        },
      );
      if (tasksRes.ok) {
        syncedTasks = taskRows.length;
      } else {
        warnings.push(`crm_tasks sync failed (HTTP ${tasksRes.status})`);
      }
    } catch (err) {
      warnings.push(
        `crm_tasks sync error: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  return { warnings, synced: { deals: syncedDeals, tasks: syncedTasks } };
}

/* -------------------------------------------------------------------------- */
/*                            Twenty REST Helpers                             */
/* -------------------------------------------------------------------------- */

const TWENTY_STATE_NOTE_PREFIX = "__RAIJUU_CRM_STATE__:";

function twentyBase(env: EnvMap): string {
  return (env.TWENTY_API_URL ?? "").trim().replace(/\/+$/, "");
}

function twentyHeaders(env: EnvMap): Record<string, string> {
  return {
    Authorization: `Bearer ${(env.TWENTY_API_KEY ?? "").trim()}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

function twentyStateNoteTitle(workspace: string): string {
  return `${TWENTY_STATE_NOTE_PREFIX}${workspace}`;
}

function extractTwentyList(raw: unknown, key: string): Record<string, unknown>[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
  }
  if (!raw || typeof raw !== "object") return [];
  const data = (raw as Record<string, unknown>).data;
  if (Array.isArray(data)) {
    return data.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
  }
  if (data && typeof data === "object") {
    const list = (data as Record<string, unknown>)[key];
    if (Array.isArray(list)) {
      return list.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
    }
  }
  const direct = (raw as Record<string, unknown>)[key];
  if (Array.isArray(direct)) {
    return direct.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
  }
  return [];
}

function extractTwentyId(raw: unknown, singularKey?: string): string | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id === "string" && obj.id) return obj.id;
  const data = obj.data;
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (typeof d.id === "string" && d.id) return d.id;
    const candidates = singularKey
      ? [
          d[singularKey],
          d[`create${singularKey.charAt(0).toUpperCase()}${singularKey.slice(1)}`],
          d[`createOne${singularKey.charAt(0).toUpperCase()}${singularKey.slice(1)}`],
          d[`update${singularKey.charAt(0).toUpperCase()}${singularKey.slice(1)}`],
          d[`updateOne${singularKey.charAt(0).toUpperCase()}${singularKey.slice(1)}`],
        ]
      : Object.values(d);
    for (const c of candidates) {
      if (c && typeof c === "object" && typeof (c as Record<string, unknown>).id === "string") {
        return String((c as Record<string, unknown>).id);
      }
    }
  }
  return null;
}

function extractTwentyNoteText(note: Record<string, unknown>): string | null {
  const bodyV2 = note.bodyV2;
  if (bodyV2 && typeof bodyV2 === "object") {
    const v2 = bodyV2 as Record<string, unknown>;
    if (typeof v2.markdown === "string" && v2.markdown.trim()) return v2.markdown;
    if (typeof v2.blocknote === "string" && v2.blocknote.trim()) {
      try {
        const blocks = JSON.parse(v2.blocknote) as unknown;
        if (Array.isArray(blocks)) {
          const texts: string[] = [];
          for (const block of blocks) {
            if (!block || typeof block !== "object") continue;
            const content = (block as Record<string, unknown>).content;
            if (typeof content === "string") texts.push(content);
            else if (Array.isArray(content)) {
              for (const span of content) {
                if (span && typeof span === "object" && typeof (span as Record<string, unknown>).text === "string") {
                  texts.push(String((span as Record<string, unknown>).text));
                }
              }
            }
          }
          if (texts.length > 0) return texts.join("");
        }
      } catch {
        return v2.blocknote;
      }
    }
  }
  if (typeof note.body === "string" && note.body.trim()) return note.body;
  return null;
}

function parseSnapshotFromNote(note: Record<string, unknown>): unknown | null {
  const raw = extractTwentyNoteText(note);
  if (!raw) return null;
  let candidate = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(candidate);
  if (fenced) candidate = fenced[1].trim();
  try {
    const parsed = JSON.parse(candidate) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function fetchTwentyCollection(
  path: string,
  key: string,
  env: EnvMap,
): Promise<{ ok: boolean; status: number; items: Record<string, unknown>[] }> {
  try {
    const res = await fetchWithTimeout(`${twentyBase(env)}${path}`, {
      method: "GET",
      headers: twentyHeaders(env),
    });
    if (!res.ok) {
      return { ok: false, status: res.status, items: [] };
    }
    const json = (await res.json().catch(() => ({}))) as unknown;
    return { ok: true, status: res.status, items: extractTwentyList(json, key) };
  } catch {
    return { ok: false, status: 0, items: [] };
  }
}

async function loadTwentyState(
  workspace: string,
  env: EnvMap,
): Promise<{
  state: unknown | null;
  recordsCount: number;
  counts: { companies: number; people: number; opportunities: number; tasks: number };
}> {
  const [companiesRes, peopleRes, opportunitiesRes, tasksRes, notesRes] = await Promise.all([
    fetchTwentyCollection("/rest/companies?limit=100", "companies", env),
    fetchTwentyCollection("/rest/people?limit=100", "people", env),
    fetchTwentyCollection("/rest/opportunities?limit=100", "opportunities", env),
    fetchTwentyCollection("/rest/tasks?limit=100", "tasks", env),
    fetchTwentyCollection("/rest/notes?limit=100", "notes", env),
  ]);

  if (
    !companiesRes.ok &&
    !peopleRes.ok &&
    !opportunitiesRes.ok &&
    !tasksRes.ok &&
    !notesRes.ok
  ) {
    const status = opportunitiesRes.status || notesRes.status || companiesRes.status;
    throw new Error(
      status > 0 ? `Twenty load failed (HTTP ${status})` : "Twenty load failed (network error)",
    );
  }

  const targetTitle = twentyStateNoteTitle(workspace);
  const snapshotNote = notesRes.items.find((n) => n.title === targetTitle);
  const state = snapshotNote ? parseSnapshotFromNote(snapshotNote) : null;

  const counts = {
    companies: companiesRes.items.length,
    people: peopleRes.items.length,
    opportunities: opportunitiesRes.items.length,
    tasks: tasksRes.items.length,
  };

  return {
    state,
    recordsCount: counts.opportunities,
    counts,
  };
}

function splitPersonName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "Lead", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function personDisplayName(person: Record<string, unknown>): string {
  const nameObj = person.name;
  if (nameObj && typeof nameObj === "object") {
    const n = nameObj as Record<string, unknown>;
    return `${String(n.firstName ?? "")} ${String(n.lastName ?? "")}`.trim().toLowerCase();
  }
  return typeof person.name === "string" ? person.name.trim().toLowerCase() : "";
}

function personPrimaryEmail(person: Record<string, unknown>): string {
  const emails = person.emails;
  if (emails && typeof emails === "object") {
    const e = emails as Record<string, unknown>;
    if (typeof e.primaryEmail === "string") return e.primaryEmail.trim().toLowerCase();
  }
  return typeof person.email === "string" ? person.email.trim().toLowerCase() : "";
}

async function upsertTwentyRecord(
  endpoint: string,
  singularKey: string,
  existingId: string | undefined,
  payload: Record<string, unknown>,
  env: EnvMap,
): Promise<{ ok: boolean; id: string | null; status: number; error?: string }> {
  const url = existingId
    ? `${twentyBase(env)}/rest/${endpoint}/${encodeURIComponent(existingId)}`
    : `${twentyBase(env)}/rest/${endpoint}`;
  const method = existingId ? "PATCH" : "POST";
  try {
    const res = await fetchWithTimeout(url, {
      method,
      headers: twentyHeaders(env),
      body: JSON.stringify(payload),
    });
    const text = await res.text().catch(() => "");
    let json: unknown = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = {};
    }
    if (!res.ok) {
      return {
        ok: false,
        id: null,
        status: res.status,
        error: `${method} /rest/${endpoint} failed (HTTP ${res.status})`,
      };
    }
    return {
      ok: true,
      id: extractTwentyId(json, singularKey) ?? existingId ?? null,
      status: res.status,
    };
  } catch (err) {
    return {
      ok: false,
      id: null,
      status: 0,
      error: err instanceof Error ? err.message : `${method} /rest/${endpoint} network error`,
    };
  }
}

async function saveTwentyState(
  workspace: string,
  state: unknown,
  env: EnvMap,
): Promise<{
  synced: {
    companies: number;
    people: number;
    opportunities: number;
    tasks: number;
    noteId: string | null;
  };
  warnings: string[];
}> {
  const obj = state && typeof state === "object" ? (state as Record<string, unknown>) : {};
  const settings =
    obj.settings && typeof obj.settings === "object"
      ? (obj.settings as Record<string, unknown>)
      : {};
  const currencyCode =
    typeof settings.currency === "string" &&
    ["USD", "PHP", "EUR", "GBP"].includes(settings.currency)
      ? settings.currency
      : "USD";

  const deals = Array.isArray(obj.deals)
    ? obj.deals.filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
    : [];
  const tasks = Array.isArray(obj.tasks)
    ? obj.tasks.filter((t): t is Record<string, unknown> => Boolean(t && typeof t === "object"))
    : [];

  // Load existing collections in parallel so upserts match & update without duplicating
  const [existingCompanies, existingPeople, existingOpps, existingTasks, existingNotes] =
    await Promise.all([
      fetchTwentyCollection("/rest/companies?limit=100", "companies", env),
      fetchTwentyCollection("/rest/people?limit=100", "people", env),
      fetchTwentyCollection("/rest/opportunities?limit=100", "opportunities", env),
      fetchTwentyCollection("/rest/tasks?limit=100", "tasks", env),
      fetchTwentyCollection("/rest/notes?limit=100", "notes", env),
    ]);

  const warnings: string[] = [];

  // 1. Companies
  const companyByName = new Map<string, string>();
  for (const c of existingCompanies.items) {
    if (typeof c.name === "string" && typeof c.id === "string") {
      companyByName.set(c.name.trim().toLowerCase(), c.id);
    }
  }
  const companyNames = new Set<string>();
  if (Array.isArray(obj.companies)) {
    for (const c of obj.companies) {
      if (c && typeof c === "object" && typeof (c as Record<string, unknown>).name === "string") {
        const name = String((c as Record<string, unknown>).name).trim();
        if (name) companyNames.add(name);
      }
    }
  }
  if (Array.isArray(obj.records)) {
    for (const r of obj.records) {
      if (
        r &&
        typeof r === "object" &&
        (r as Record<string, unknown>).object === "companies"
      ) {
        const vals = (r as Record<string, unknown>).values;
        if (
          vals &&
          typeof vals === "object" &&
          typeof (vals as Record<string, unknown>).name === "string"
        ) {
          const name = String((vals as Record<string, unknown>).name).trim();
          if (name) companyNames.add(name);
        }
      }
    }
  }
  for (const d of deals) {
    if (typeof d.company === "string" && d.company.trim()) {
      companyNames.add(d.company.trim());
    }
  }

  let syncedCompanies = 0;
  for (const name of companyNames) {
    const existingId = companyByName.get(name.toLowerCase());
    const result = await upsertTwentyRecord("companies", "company", existingId, { name }, env);
    if (result.ok) {
      syncedCompanies += 1;
      if (result.id) companyByName.set(name.toLowerCase(), result.id);
    } else if (result.error) {
      warnings.push(result.error);
    }
  }

  // 2. People
  const personByEmail = new Map<string, string>();
  const personByName = new Map<string, string>();
  for (const p of existingPeople.items) {
    if (typeof p.id !== "string") continue;
    const email = personPrimaryEmail(p);
    if (email) personByEmail.set(email, p.id);
    const fullName = personDisplayName(p);
    if (fullName) personByName.set(fullName, p.id);
  }

  let syncedPeople = 0;
  const personIdByDealId = new Map<string, string>();
  for (const d of deals) {
    const fullName = typeof d.name === "string" ? d.name.trim() : "";
    if (!fullName) continue;
    const email = typeof d.email === "string" ? d.email.trim().toLowerCase() : "";
    const phone = typeof d.phone === "string" ? d.phone.trim() : "";
    const existingId =
      (email ? personByEmail.get(email) : undefined) ??
      personByName.get(fullName.toLowerCase());
    const { firstName, lastName } = splitPersonName(fullName);
    const companyName = typeof d.company === "string" ? d.company.trim().toLowerCase() : "";
    const companyId = companyName ? companyByName.get(companyName) : undefined;
    const payload: Record<string, unknown> = {
      name: { firstName, lastName },
      ...(email ? { emails: { primaryEmail: email } } : {}),
      ...(phone ? { phones: { primaryPhoneNumber: phone } } : {}),
      ...(companyId ? { companyId } : {}),
    };
    const result = await upsertTwentyRecord("people", "person", existingId, payload, env);
    if (result.ok) {
      syncedPeople += 1;
      if (result.id) {
        if (email) personByEmail.set(email, result.id);
        personByName.set(fullName.toLowerCase(), result.id);
        if (typeof d.id === "string") personIdByDealId.set(d.id, result.id);
      }
    } else if (result.error) {
      warnings.push(result.error);
    }
  }

  // 3. Opportunities
  const oppByName = new Map<string, string>();
  for (const o of existingOpps.items) {
    if (typeof o.name === "string" && typeof o.id === "string") {
      oppByName.set(o.name.trim().toLowerCase(), o.id);
    }
  }

  let syncedOpportunities = 0;
  for (const d of deals) {
    const dealName = typeof d.name === "string" ? d.name.trim() : "";
    const title = typeof d.title === "string" && d.title.trim() ? d.title.trim() : dealName;
    if (!title) continue;
    const oppName = dealName && title !== dealName ? `${dealName} — ${title}` : title;
    const existingId = oppByName.get(oppName.toLowerCase()) ?? oppByName.get(title.toLowerCase());
    const value = typeof d.value === "number" && Number.isFinite(d.value) ? d.value : 0;
    const companyName = typeof d.company === "string" ? d.company.trim().toLowerCase() : "";
    const companyId = companyName ? companyByName.get(companyName) : undefined;
    const pointOfContactId = typeof d.id === "string" ? personIdByDealId.get(d.id) : undefined;
    const payload: Record<string, unknown> = {
      name: oppName,
      amount: {
        amountMicros: Math.round(value * 1_000_000),
        currencyCode,
      },
      ...(companyId ? { companyId } : {}),
      ...(pointOfContactId ? { pointOfContactId } : {}),
    };
    const result = await upsertTwentyRecord(
      "opportunities",
      "opportunity",
      existingId,
      payload,
      env,
    );
    if (result.ok) {
      syncedOpportunities += 1;
      if (result.id) oppByName.set(oppName.toLowerCase(), result.id);
    } else if (result.error) {
      warnings.push(result.error);
    }
  }

  // 4. Tasks
  const taskByTitle = new Map<string, string>();
  for (const t of existingTasks.items) {
    if (typeof t.title === "string" && typeof t.id === "string") {
      taskByTitle.set(t.title.trim().toLowerCase(), t.id);
    }
  }

  let syncedTasks = 0;
  for (const t of tasks) {
    const title = typeof t.title === "string" ? t.title.trim() : "";
    if (!title) continue;
    const existingId = taskByTitle.get(title.toLowerCase());
    const due = toIsoTimestamp(t.due);
    const payload: Record<string, unknown> = {
      title,
      status: t.done ? "DONE" : "TODO",
      ...(due ? { dueAt: due } : {}),
    };
    const result = await upsertTwentyRecord("tasks", "task", existingId, payload, env);
    if (result.ok) {
      syncedTasks += 1;
      if (result.id) taskByTitle.set(title.toLowerCase(), result.id);
    } else if (result.error) {
      warnings.push(result.error);
    }
  }

  // 5. Persist full v3 workspace snapshot in a dedicated Note (__RAIJUU_CRM_STATE__:<workspace>)
  const noteTitle = twentyStateNoteTitle(workspace);
  const existingNote = existingNotes.items.find((n) => n.title === noteTitle);
  const existingNoteId = typeof existingNote?.id === "string" ? existingNote.id : undefined;
  const serializedState = JSON.stringify(state);

  let noteResult = await upsertTwentyRecord(
    "notes",
    "note",
    existingNoteId,
    {
      title: noteTitle,
      bodyV2: { markdown: serializedState },
    },
    env,
  );

  // Fallback for older Twenty schemas expecting flat `body` instead of `bodyV2`
  if (!noteResult.ok && noteResult.status === 400) {
    noteResult = await upsertTwentyRecord(
      "notes",
      "note",
      existingNoteId,
      {
        title: noteTitle,
        body: serializedState,
      },
      env,
    );
  }

  if (!noteResult.ok) {
    throw new Error(
      noteResult.error || `Twenty snapshot note save failed (HTTP ${noteResult.status})`,
    );
  }

  return {
    synced: {
      companies: syncedCompanies,
      people: syncedPeople,
      opportunities: syncedOpportunities,
      tasks: syncedTasks,
      noteId: noteResult.id,
    },
    warnings,
  };
}

/* -------------------------------------------------------------------------- */
/*                              GET /api/crm                                  */
/* -------------------------------------------------------------------------- */

export async function handleCrmGet(
  req: Request,
  envOverride?: EnvMap,
): Promise<Response> {
  const env = getEnv(envOverride);
  const { mode, capabilities } = detectBackendCapabilities(env);
  if (capabilities.authRequired && !getSessionFromRequest(req, env)) {
    return jsonResponse({ ok: false, error: "Authentication required" }, 401);
  }
  const workspace = workspaceSlugFromRequest(req, env);

  if (mode === "supabase") {
    try {
      const { state, updatedAt } = await loadSupabaseState(workspace, env);
      return jsonResponse({ mode, capabilities, workspace, state, updatedAt });
    } catch (err) {
      return jsonResponse(
        {
          mode,
          capabilities,
          workspace,
          state: null,
          error: err instanceof Error ? err.message : "Failed to load from Supabase",
        },
        502,
      );
    }
  }

  if (mode === "twenty") {
    try {
      const { state, recordsCount, counts } = await loadTwentyState(workspace, env);
      return jsonResponse({ mode, capabilities, workspace, state, recordsCount, counts });
    } catch (err) {
      return jsonResponse(
        {
          mode,
          capabilities,
          workspace,
          state: null,
          error: err instanceof Error ? err.message : "Failed to load from Twenty",
        },
        502,
      );
    }
  }

  return jsonResponse({ mode, capabilities, workspace, state: null });
}

/* -------------------------------------------------------------------------- */
/*                             POST /api/crm                                  */
/* -------------------------------------------------------------------------- */

export async function handleCrmPost(
  req: Request,
  envOverride?: EnvMap,
): Promise<Response> {
  const env = getEnv(envOverride);
  const { mode, capabilities } = detectBackendCapabilities(env);
  const session = capabilities.authRequired ? getSessionFromRequest(req, env) : null;
  if (capabilities.authRequired && !session) {
    return jsonResponse({ ok: false, error: "Authentication required" }, 401);
  }
  const workspace = workspaceSlugFromRequest(req, env);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ ok: false, error: "Request body must be a JSON object" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
  }

  const action = typeof body.action === "string" ? body.action : "save";

  if (action === "ghl-sync") {
    if (!capabilities.ghl) {
      return jsonResponse(
        {
          ok: false,
          simulated: true,
          error: "GoHighLevel is not configured (set GHL_API_TOKEN and GHL_LOCATION_ID)",
        },
        400,
      );
    }
    const deal = body.deal as CrmDeal | undefined;
    if (!deal || typeof deal !== "object" || typeof deal.name !== "string") {
      return jsonResponse({ ok: false, error: "Missing deal payload for ghl-sync" }, 400);
    }
    const inputTarget =
      body.target && typeof body.target === "object"
        ? (body.target as Partial<GhlTarget>)
        : {};
    const target: GhlTarget = {
      locationId: inputTarget.locationId || env.GHL_LOCATION_ID!.trim(),
      pipelineId: inputTarget.pipelineId || env.GHL_PIPELINE_ID?.trim() || "",
      stageIds:
        inputTarget.stageIds && typeof inputTarget.stageIds === "object"
          ? inputTarget.stageIds
          : {},
    };
    const auth = {
      token: env.GHL_API_TOKEN!.trim(),
      locationId: target.locationId,
      pipelineId: target.pipelineId,
      stageIds: target.stageIds,
    };

    const contactRes = await upsertGhlContact(toGhlContact(deal, target), auth);
    if (!contactRes.ok || !contactRes.data) {
      return jsonResponse(
        { ok: false, step: "contact", error: contactRes.error || "Contact upsert failed" },
        contactRes.status >= 400 ? contactRes.status : 502,
      );
    }
    const contactId = contactRes.data.contactId;

    if (!target.pipelineId) {
      return jsonResponse({ ok: true, contactId, opportunityId: null });
    }

    const oppRes = await createOrUpdateGhlOpportunity(
      toGhlOpportunity(deal, target, contactId),
      auth,
      typeof body.opportunityId === "string" ? body.opportunityId : undefined,
    );
    if (!oppRes.ok || !oppRes.data) {
      return jsonResponse(
        {
          ok: false,
          step: "opportunity",
          contactId,
          error: oppRes.error || "Opportunity sync failed",
        },
        oppRes.status >= 400 ? oppRes.status : 502,
      );
    }
    return jsonResponse({
      ok: true,
      contactId,
      opportunityId: oppRes.data.opportunityId,
    });
  }

  if (action === "test-connection") {
    const target = typeof body.target === "string" ? body.target : mode;
    const start = Date.now();
    try {
      if (target === "supabase") {
        if (!capabilities.supabase) {
          return jsonResponse({ ok: false, target, error: "Supabase env vars not set" }, 400);
        }
        const res = await fetchWithTimeout(
          `${supabaseBase(env)}/rest/v1/crm_workspaces?select=slug&limit=1`,
          { method: "GET", headers: supabaseHeaders(env) },
        );
        return jsonResponse(
          {
            ok: res.ok,
            target,
            status: res.status,
            latencyMs: Date.now() - start,
            detail: res.ok ? "Connected to Supabase" : `HTTP ${res.status}`,
          },
          res.ok ? 200 : 502,
        );
      }

      if (target === "twenty") {
        if (!capabilities.twenty) {
          return jsonResponse({ ok: false, target, error: "Twenty env vars not set" }, 400);
        }
        const res = await fetchWithTimeout(`${twentyBase(env)}/rest/metadata/objects`, {
          method: "GET",
          headers: twentyHeaders(env),
        });
        return jsonResponse(
          {
            ok: res.ok,
            target,
            status: res.status,
            latencyMs: Date.now() - start,
            detail: res.ok ? "Connected to Twenty CRM" : `HTTP ${res.status}`,
          },
          res.ok ? 200 : 502,
        );
      }

      if (target === "ghl") {
        if (!capabilities.ghl) {
          return jsonResponse({ ok: false, target, error: "GoHighLevel env vars not set" }, 400);
        }
        const result = await testGhlAuth({
          token: env.GHL_API_TOKEN!.trim(),
          locationId: env.GHL_LOCATION_ID!.trim(),
        });
        return jsonResponse(
          {
            ok: result.ok,
            target,
            status: result.status,
            latencyMs: Date.now() - start,
            detail: result.ok
              ? result.data?.locationName
                ? `Connected to ${result.data.locationName}`
                : "Connected to GoHighLevel"
              : result.error,
          },
          result.ok ? 200 : 502,
        );
      }

      return jsonResponse({
        ok: true,
        target: "sandbox",
        status: 200,
        latencyMs: Date.now() - start,
        detail: "Sandbox mode active (browser storage)",
      });
    } catch (err) {
      return jsonResponse(
        {
          ok: false,
          target,
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : "Connection test failed",
        },
        502,
      );
    }
  }

  if (action === "clear") {
    if (capabilities.authRequired && session?.role === "staff") {
      return jsonResponse(
        { ok: false, error: "Forbidden: admin role required to clear workspace data" },
        403,
      );
    }
    if (mode === "supabase") {
      try {
        const res = await fetchWithTimeout(
          `${supabaseBase(env)}/rest/v1/crm_workspaces?slug=eq.${encodeURIComponent(workspace)}`,
          { method: "DELETE", headers: supabaseHeaders(env) },
        );
        if (!res.ok) {
          return jsonResponse({ ok: false, error: `Supabase clear failed (HTTP ${res.status})` }, 502);
        }
        return jsonResponse({ ok: true, mode, workspace, cleared: true });
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "Clear failed" },
          502,
        );
      }
    }
    if (mode === "twenty") {
      try {
        const notesRes = await fetchTwentyCollection("/rest/notes?limit=100", "notes", env);
        const noteTitle = twentyStateNoteTitle(workspace);
        const existingNote = notesRes.items.find((n) => n.title === noteTitle);
        if (typeof existingNote?.id === "string") {
          const delRes = await fetchWithTimeout(
            `${twentyBase(env)}/rest/notes/${encodeURIComponent(existingNote.id)}`,
            { method: "DELETE", headers: twentyHeaders(env) },
          );
          if (!delRes.ok) {
            return jsonResponse(
              { ok: false, error: `Twenty clear failed (HTTP ${delRes.status})` },
              502,
            );
          }
          return jsonResponse({ ok: true, mode, workspace, cleared: true });
        }
        return jsonResponse({ ok: true, mode, workspace, cleared: true });
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "Clear failed" },
          502,
        );
      }
    }
    return jsonResponse({ ok: true, mode, workspace, cleared: false });
  }

  // Default: save workspace state
  const state = body.state;
  if (state === undefined || state === null || typeof state !== "object") {
    return jsonResponse({ ok: false, error: "Missing state object" }, 400);
  }

  if (mode === "supabase") {
    try {
      const { warnings, synced } = await saveSupabaseState(workspace, state, env);
      return jsonResponse({
        ok: true,
        mode,
        workspace,
        persisted: true,
        ...(synced ? { synced } : {}),
        ...(warnings.length > 0 ? { warnings } : {}),
      });
    } catch (err) {
      return jsonResponse(
        { ok: false, mode, error: err instanceof Error ? err.message : "Save failed" },
        502,
      );
    }
  }

  if (mode === "twenty") {
    try {
      const { synced, warnings } = await saveTwentyState(workspace, state, env);
      return jsonResponse({
        ok: true,
        mode: "twenty",
        workspace,
        persisted: true,
        synced,
        ...(warnings.length > 0 ? { warnings } : {}),
      });
    } catch (err) {
      return jsonResponse(
        { ok: false, mode: "twenty", persisted: false, error: err instanceof Error ? err.message : "Twenty save failed" },
        502,
      );
    }
  }

  return jsonResponse({ ok: true, mode: "sandbox", workspace, persisted: false });
}

/* -------------------------------------------------------------------------- */
/*                         POST /api/crm/webhook                              */
/* -------------------------------------------------------------------------- */

export async function handleWebhookPost(
  req: Request,
  envOverride?: EnvMap,
): Promise<Response> {
  const env = getEnv(envOverride);
  const { mode, capabilities } = detectBackendCapabilities(env);
  const workspace = workspaceSlugFromRequest(req, env);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ ok: false, error: "Webhook body must be a JSON object" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON body" }, 400);
  }

  const action = typeof body.action === "string" ? body.action : "ingest";
  const secret = env.CRM_WEBHOOK_SECRET?.trim();

  const hasValidSecretHeader = (): boolean => {
    if (!secret) return false;
    const authHeader = req.headers.get("authorization") ?? "";
    const bearer = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const altSecret = req.headers.get("x-webhook-secret")?.trim() ?? "";
    const provided = bearer || altSecret;
    return Boolean(provided && constantTimeEquals(provided, secret));
  };

  const isSameOriginBrowser = (): boolean => {
    const origin = req.headers.get("origin")?.trim();
    if (!origin) return false;
    try {
      return new URL(origin).origin === new URL(req.url).origin;
    } catch {
      return false;
    }
  };

  const hasValidSession = (): boolean => Boolean(getSessionFromRequest(req, env));

  /* ---- 1. Outbound SSRF-safe webhook dispatch ---- */
  if (action === "dispatch") {
    if (capabilities.authRequired) {
      if (!hasValidSession() && !hasValidSecretHeader()) {
        return jsonResponse({ ok: false, error: "Authentication required" }, 401);
      }
    } else if (secret && !isSameOriginBrowser() && !hasValidSecretHeader()) {
      return jsonResponse({ ok: false, error: "Unauthorized webhook request" }, 401);
    }
    const url = typeof body.url === "string" ? body.url.trim() : "";
    if (!isSafeWebhookUrl(url)) {
      return jsonResponse(
        {
          ok: false,
          error: "Blocked or invalid webhook URL (private, loopback, and non-http(s) targets are forbidden)",
        },
        400,
      );
    }
    const event = typeof body.event === "string" ? body.event : "crm.event";
    const payload = {
      event,
      sentAt: new Date().toISOString(),
      data: body.payload ?? {},
    };
    const bodyText = JSON.stringify(payload);
    const start = Date.now();
    try {
      let currentUrl = url;
      let method: "POST" | "GET" = "POST";
      let res: Response | null = null;
      const MAX_REDIRECTS = 3;

      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const headers: Record<string, string> = {
          "User-Agent": "Raijuu-CRM-Webhook/1.0",
          ...(typeof body.event === "string" ? { "X-CRM-Event": event } : {}),
        };
        if (method === "POST") headers["Content-Type"] = "application/json";

        res = await fetchWithTimeout(
          currentUrl,
          {
            method,
            headers,
            ...(method === "POST" ? { body: bodyText } : {}),
            redirect: "manual",
          },
          DISPATCH_TIMEOUT_MS,
        );

        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get("location")?.trim();
          if (!location) break;
          if (hop === MAX_REDIRECTS) {
            return jsonResponse(
              { ok: false, error: "Too many webhook redirects (max 3)" },
              400,
            );
          }
          let nextUrl: string;
          try {
            nextUrl = new URL(location, currentUrl).toString();
          } catch {
            return jsonResponse(
              { ok: false, error: "Blocked or invalid redirect target" },
              400,
            );
          }
          if (!isSafeWebhookUrl(nextUrl)) {
            return jsonResponse(
              {
                ok: false,
                error: "Blocked unsafe redirect target (private, loopback, and non-http(s) targets are forbidden)",
              },
              400,
            );
          }
          currentUrl = nextUrl;
          method = res.status === 307 || res.status === 308 ? method : "GET";
          continue;
        }
        break;
      }

      if (!res) {
        return jsonResponse({ ok: false, error: "Webhook dispatch failed" }, 502);
      }
      const rawText = await res.text();
      return jsonResponse({
        ok: res.ok,
        status: res.status,
        latencyMs: Date.now() - start,
        responsePreview: rawText.slice(0, PREVIEW_LIMIT),
      });
    } catch (err) {
      const timedOut = err instanceof Error && err.name === "AbortError";
      return jsonResponse(
        {
          ok: false,
          status: timedOut ? 504 : 502,
          latencyMs: Date.now() - start,
          responsePreview: timedOut
            ? "Webhook timed out after 8s"
            : err instanceof Error
              ? err.message.slice(0, PREVIEW_LIMIT)
              : "Webhook dispatch failed",
        },
        timedOut ? 504 : 502,
      );
    }
  }

  /* ---- 2. Live message send (Resend / Twilio / GHL) ---- */
  if (action === "send-message") {
    if (capabilities.authRequired) {
      if (!hasValidSession() && !hasValidSecretHeader()) {
        return jsonResponse({ ok: false, error: "Authentication required" }, 401);
      }
    } else if (secret && !isSameOriginBrowser() && !hasValidSecretHeader()) {
      return jsonResponse({ ok: false, error: "Unauthorized webhook request" }, 401);
    }
    const channel =
      typeof body.channel === "string" ? body.channel.toLowerCase() : "sms";
    const to = typeof body.to === "string" ? body.to.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const subject =
      typeof body.subject === "string" && body.subject.trim()
        ? body.subject.trim()
        : "Follow-up from our team";
    const contactId =
      typeof body.contactId === "string" ? body.contactId.trim() : "";

    if (!message) {
      return jsonResponse({ ok: false, error: "Message text is required" }, 400);
    }

    // Resend (Email)
    if (channel === "email" && capabilities.resend) {
      if (!to) {
        return jsonResponse({ ok: false, error: "Recipient email is required" }, 400);
      }
      const from = env.RESEND_FROM_EMAIL?.trim() || "CRM <onboarding@resend.dev>";
      try {
        const res = await fetchWithTimeout("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY!.trim()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ from, to: [to], subject, text: message }),
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          return jsonResponse(
            { delivered: false, provider: "resend", error: String(data.message ?? `HTTP ${res.status}`) },
            502,
          );
        }
        return jsonResponse({
          delivered: true,
          simulated: false,
          provider: "resend",
          messageId: typeof data.id === "string" ? data.id : undefined,
        });
      } catch (err) {
        return jsonResponse(
          { delivered: false, provider: "resend", error: err instanceof Error ? err.message : "Resend error" },
          502,
        );
      }
    }

    // Twilio (SMS)
    if (channel === "sms" && capabilities.twilio) {
      if (!to) {
        return jsonResponse({ ok: false, error: "Recipient phone number is required" }, 400);
      }
      const sid = env.TWILIO_ACCOUNT_SID!.trim();
      const token = env.TWILIO_AUTH_TOKEN!.trim();
      const from = env.TWILIO_FROM_NUMBER!.trim();
      const basic = Buffer.from(`${sid}:${token}`).toString("base64");
      const form = new URLSearchParams({ From: from, To: to, Body: message });
      try {
        const res = await fetchWithTimeout(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${basic}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: form.toString(),
          },
        );
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          return jsonResponse(
            { delivered: false, provider: "twilio", error: String(data.message ?? `HTTP ${res.status}`) },
            502,
          );
        }
        return jsonResponse({
          delivered: true,
          simulated: false,
          provider: "twilio",
          messageId: typeof data.sid === "string" ? data.sid : undefined,
        });
      } catch (err) {
        return jsonResponse(
          { delivered: false, provider: "twilio", error: err instanceof Error ? err.message : "Twilio error" },
          502,
        );
      }
    }

    // GoHighLevel Conversations v2 fallback
    if (capabilities.ghl && contactId) {
      const ghlType =
        channel === "email" ? "Email" : channel === "whatsapp" ? "WhatsApp" : "SMS";
      const result = await sendGhlConversationMessage(
        {
          contactId,
          type: ghlType,
          message,
          ...(ghlType === "Email" ? { subject, emailFrom: env.RESEND_FROM_EMAIL?.trim() } : {}),
        },
        {
          token: env.GHL_API_TOKEN!.trim(),
          locationId: env.GHL_LOCATION_ID!.trim(),
        },
      );
      if (!result.ok) {
        return jsonResponse(
          { delivered: false, provider: "ghl", error: result.error },
          result.status >= 400 ? result.status : 502,
        );
      }
      return jsonResponse({
        delivered: true,
        simulated: false,
        provider: "ghl",
        messageId: result.data?.messageId,
      });
    }

    // Default sandbox simulation
    return jsonResponse({
      delivered: false,
      simulated: true,
      reason: "Demo sandbox mode",
    });
  }

  /* ---- 3. Inbound lead ingest (kept public for /funnel unless CRM_WEBHOOK_SECRET is set) ---- */
  if (secret && !hasValidSecretHeader()) {
    return jsonResponse({ ok: false, error: "Unauthorized webhook signature" }, 401);
  }

  const rawPayload =
    body.lead && typeof body.lead === "object" && !Array.isArray(body.lead)
      ? (body.lead as Record<string, unknown>)
      : body.payload && typeof body.payload === "object" && !Array.isArray(body.payload)
        ? (body.payload as Record<string, unknown>)
        : body;

  // Silent honeypot spam drop for public funnel submissions
  const honeypotVal =
    (typeof body.honeypot === "string" && body.honeypot.trim()) ||
    (typeof rawPayload.company_website === "string" && rawPayload.company_website.trim()) ||
    "";
  if (honeypotVal) {
    return jsonResponse({ ok: true, persisted: false, ignored: true });
  }

  const isUpdate = body.update === true;
  const incomingEvent =
    body.event && typeof body.event === "object" && !Array.isArray(body.event)
      ? (body.event as Record<string, unknown>)
      : null;
  const incomingRecords = Array.isArray(body.records)
    ? body.records.filter(
        (r): r is Record<string, unknown> =>
          Boolean(r && typeof r === "object" && !Array.isArray(r)),
      )
    : [];

  const normalized = normalizeGhlWebhookPayload(rawPayload);
  const rawId =
    typeof rawPayload.id === "string" && rawPayload.id.trim()
      ? rawPayload.id.trim()
      : normalized.externalId || `live-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const incomingTags = Array.isArray(rawPayload.tags)
    ? rawPayload.tags.filter((t): t is string => typeof t === "string" && Boolean(t.trim()))
    : normalized.tags;
  const incomingSlot =
    typeof rawPayload.slot === "string" && rawPayload.slot.trim()
      ? rawPayload.slot.trim()
      : undefined;

  const lead: CrmDeal & { externalId?: string; rawType?: string } = {
    id: rawId,
    name:
      normalized.name ||
      (typeof rawPayload.name === "string" && rawPayload.name.trim()
        ? rawPayload.name.trim()
        : "Inbound Lead"),
    ...(normalized.company ? { company: normalized.company } : {}),
    ...(normalized.email ? { email: normalized.email } : {}),
    ...(normalized.phone ? { phone: normalized.phone } : {}),
    title: normalized.title || "Inbound inquiry",
    value: typeof normalized.value === "number" && Number.isFinite(normalized.value) ? normalized.value : 0,
    score:
      typeof rawPayload.score === "number" && Number.isFinite(rawPayload.score)
        ? rawPayload.score
        : 70,
    stage:
      normalized.stage ||
      (typeof rawPayload.stage === "string" && rawPayload.stage.trim()
        ? rawPayload.stage.trim()
        : "new"),
    owner:
      typeof rawPayload.owner === "string" && rawPayload.owner.trim()
        ? rawPayload.owner.trim()
        : "Unassigned",
    source: normalized.source || "Web Funnel",
    age:
      typeof rawPayload.age === "string" && rawPayload.age.trim()
        ? rawPayload.age.trim()
        : "just now",
    live: true,
    ...(incomingSlot ? { slot: incomingSlot } : {}),
    ...(incomingTags && incomingTags.length > 0 ? { tags: incomingTags } : {}),
    values:
      rawPayload.values && typeof rawPayload.values === "object" && !Array.isArray(rawPayload.values)
        ? (rawPayload.values as Record<string, string | number | boolean | string[]>)
        : {},
    messages: Array.isArray(rawPayload.messages)
      ? (rawPayload.messages as CrmDeal["messages"])
      : [],
    ...(normalized.externalId ? { externalId: normalized.externalId } : {}),
    ...(normalized.rawType ? { rawType: normalized.rawType } : {}),
  };

  let persisted = false;
  let warning: string | undefined;

  if (mode === "supabase" || mode === "twenty") {
    try {
      const existingLoaded =
        mode === "supabase"
          ? await loadSupabaseState(workspace, env)
          : await loadTwentyState(workspace, env);
      const baseState: Record<string, unknown> =
        existingLoaded.state && typeof existingLoaded.state === "object" && !Array.isArray(existingLoaded.state)
          ? { ...(existingLoaded.state as Record<string, unknown>) }
          : {
              version: 3,
              deals: [],
              seen: {},
              stages: [],
              fields: [],
              objects: [],
              records: [],
              tasks: [],
              views: [],
              rules: [],
              waits: [],
              files: [],
              trash: [],
              events: [],
              templates: [],
              ruleLogs: [],
              settings: { currency: "USD", monthlyTarget: 0, mode },
              connections: { webhooks: [] },
            };
      const existingDeals = Array.isArray(baseState.deals) ? baseState.deals : [];
      const existingMatch = existingDeals.find(
        (d): d is Record<string, unknown> =>
          Boolean(d && typeof d === "object" && (d as Record<string, unknown>).id === lead.id),
      );
      const mergedLead =
        existingMatch && isUpdate
          ? (() => {
              const prevValues =
                existingMatch.values &&
                typeof existingMatch.values === "object" &&
                !Array.isArray(existingMatch.values)
                  ? (existingMatch.values as Record<string, unknown>)
                  : {};
              const prevMsgs = Array.isArray(existingMatch.messages)
                ? (existingMatch.messages as CrmDeal["messages"])
                : [];
              const seenMsgIds = new Set(prevMsgs.map((m) => m.id));
              const nextMsgs = [
                ...prevMsgs,
                ...lead.messages.filter((m) => !seenMsgIds.has(m.id)),
              ];
              const prevTags = Array.isArray(existingMatch.tags)
                ? (existingMatch.tags as string[])
                : [];
              const nextTags = Array.from(
                new Set([...prevTags, ...(lead.tags ?? [])]),
              );
              return {
                ...existingMatch,
                ...lead,
                ...(nextTags.length > 0 ? { tags: nextTags } : {}),
                values: { ...prevValues, ...lead.values },
                messages: nextMsgs,
              };
            })()
          : lead;

      const dedupedDeals = existingDeals.filter(
        (d) => !(d && typeof d === "object" && (d as Record<string, unknown>).id === lead.id),
      );
      baseState.deals = [mergedLead, ...dedupedDeals];

      // Upsert optional structured CalendarEvent
      if (incomingEvent && incomingEvent.start && incomingEvent.end) {
        const evtId =
          typeof incomingEvent.id === "string" && incomingEvent.id.trim()
            ? incomingEvent.id.trim()
            : `evt-funnel-${lead.id}`;
        const evtRecord = {
          ...incomingEvent,
          id: evtId,
          dealId:
            typeof incomingEvent.dealId === "string" && incomingEvent.dealId.trim()
              ? incomingEvent.dealId.trim()
              : lead.id,
        };
        const existingEvents = Array.isArray(baseState.events) ? baseState.events : [];
        const dedupedEvents = existingEvents.filter(
          (e) => !(e && typeof e === "object" && (e as Record<string, unknown>).id === evtId),
        );
        baseState.events = [evtRecord, ...dedupedEvents];
      }

      // Upsert optional linked Custom Object records
      if (incomingRecords.length > 0) {
        let nextRecords = Array.isArray(baseState.records) ? [...baseState.records] : [];
        for (let i = 0; i < incomingRecords.length; i++) {
          const rec = incomingRecords[i];
          if (typeof rec.object !== "string" || !rec.object.trim()) continue;
          const recId =
            typeof rec.id === "string" && rec.id.trim()
              ? rec.id.trim()
              : `rec-funnel-${rec.object}-${lead.id}-${i}`;
          const existingIdx = nextRecords.findIndex(
            (r) => r && typeof r === "object" && (r as Record<string, unknown>).id === recId,
          );
          const nextRec: Record<string, unknown> = {
            ...rec,
            id: recId,
            dealId:
              typeof rec.dealId === "string" && rec.dealId.trim()
                ? rec.dealId.trim()
                : lead.id,
          };
          if (existingIdx >= 0) {
            const prevRec = nextRecords[existingIdx] as Record<string, unknown>;
            const prevVals =
              prevRec.values && typeof prevRec.values === "object" && !Array.isArray(prevRec.values)
                ? (prevRec.values as Record<string, unknown>)
                : {};
            const nextVals =
              nextRec.values && typeof nextRec.values === "object" && !Array.isArray(nextRec.values)
                ? (nextRec.values as Record<string, unknown>)
                : {};
            nextRecords[existingIdx] = {
              ...prevRec,
              ...nextRec,
              values: { ...prevVals, ...nextVals },
            };
          } else {
            nextRecords = [nextRec, ...nextRecords];
          }
        }
        baseState.records = nextRecords;
      }

      if (mode === "supabase") {
        await saveSupabaseState(workspace, baseState, env);
      } else {
        await saveTwentyState(workspace, baseState, env);
      }
      persisted = true;
    } catch (err) {
      warning = err instanceof Error ? err.message : "Failed to persist live lead";
    }
  }

  let ghlSynced: boolean | undefined;
  if (capabilities.ghl) {
    try {
      const target: GhlTarget = {
        locationId: env.GHL_LOCATION_ID!.trim(),
        pipelineId: env.GHL_PIPELINE_ID?.trim() || "",
        stageIds: {},
      };
      const auth = {
        token: env.GHL_API_TOKEN!.trim(),
        locationId: target.locationId,
        pipelineId: target.pipelineId,
        stageIds: target.stageIds,
      };
      const contactRes = await upsertGhlContact(toGhlContact(lead, target), auth);
      if (contactRes.ok && contactRes.data) {
        ghlSynced = true;
        if (target.pipelineId) {
          const oppRes = await createOrUpdateGhlOpportunity(
            toGhlOpportunity(lead, target, contactRes.data.contactId),
            auth,
          );
          if (!oppRes.ok) ghlSynced = false;
        }
      } else {
        ghlSynced = false;
      }
    } catch {
      ghlSynced = false;
    }
  }

  return jsonResponse({
    ok: true,
    lead,
    persisted,
    ...(ghlSynced !== undefined ? { ghlSynced } : {}),
    ...(warning ? { warning } : {}),
  });
}

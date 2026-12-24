import type { CrmDeal } from "@/components/crm/types";

/**
 * Maps a CRM deal to GoHighLevel's API v2 request bodies and provides
 * zero-dependency server-side helpers (using native `fetch`).
 *
 * Call the async helpers ONLY from server routes / API handlers so access
 * tokens stay off the browser:
 *   1. POST https://services.leadconnectorhq.com/contacts/upsert
 *   2. POST https://services.leadconnectorhq.com/opportunities/
 *   3. POST https://services.leadconnectorhq.com/conversations/messages
 * Required headers: `Authorization: Bearer <token>` and `Version: 2021-07-28`.
 */

export const GHL_API_BASE = "https://services.leadconnectorhq.com";
export const GHL_API_VERSION = "2021-07-28";

export interface GhlTarget {
  locationId: string;
  pipelineId: string;
  /** Our stage id -> the GoHighLevel pipeline stage id */
  stageIds: Record<string, string>;
}

export interface GhlContactBody {
  locationId: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  companyName?: string;
  source: string;
  tags: string[];
}

export interface GhlOpportunityBody {
  locationId: string;
  pipelineId: string;
  pipelineStageId: string;
  contactId: string;
  name: string;
  status: "open" | "won" | "lost" | "abandoned";
  monetaryValue: number;
}

export interface GhlAuthConfig {
  token: string;
  locationId: string;
  pipelineId?: string;
  stageIds?: Record<string, string>;
  apiBase?: string;
}

export interface GhlApiResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export interface GhlMessageInput {
  contactId: string;
  type: "SMS" | "Email" | "WhatsApp";
  message: string;
  subject?: string;
  emailFrom?: string;
}

export function toGhlContact(deal: CrmDeal, target: GhlTarget): GhlContactBody {
  const [firstName = "", ...rest] = deal.name.trim().split(/\s+/);
  const tags = [`score-${deal.score}`, deal.stage];
  if (Array.isArray(deal.tags)) {
    for (const tag of deal.tags) {
      if (tag && !tags.includes(tag)) tags.push(tag);
    }
  }
  return {
    locationId: target.locationId,
    firstName,
    lastName: rest.join(" "),
    ...(deal.email ? { email: deal.email } : {}),
    ...(deal.phone ? { phone: deal.phone } : {}),
    ...(deal.company ? { companyName: deal.company } : {}),
    source: deal.source,
    tags,
  };
}

export function toGhlOpportunity(
  deal: CrmDeal,
  target: GhlTarget,
  contactId: string,
): GhlOpportunityBody {
  const status: GhlOpportunityBody["status"] = deal.lostReason
    ? "lost"
    : deal.closedAt
      ? "won"
      : "open";
  return {
    locationId: target.locationId,
    pipelineId: target.pipelineId,
    pipelineStageId: target.stageIds[deal.stage] ?? "",
    contactId,
    name: `${deal.name}: ${deal.title}`,
    status,
    monetaryValue: deal.value,
  };
}

function ghlHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Version: GHL_API_VERSION,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

async function ghlRequest<T>(
  url: string,
  token: string,
  init: RequestInit = {},
  timeoutMs = 10_000,
): Promise<GhlApiResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        ...ghlHeaders(token),
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = text ? JSON.parse(text) : undefined;
    } catch {
      parsed = text;
    }
    if (!res.ok) {
      const msg =
        parsed &&
        typeof parsed === "object" &&
        "message" in parsed &&
        typeof (parsed as { message?: unknown }).message === "string"
          ? (parsed as { message: string }).message
          : `GoHighLevel responded with HTTP ${res.status}`;
      return { ok: false, status: res.status, error: msg };
    }
    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "GoHighLevel request timed out"
          : err.message
        : "GoHighLevel request failed";
    return { ok: false, status: 502, error: message };
  } finally {
    clearTimeout(timer);
  }
}

/** Upserts a contact in GoHighLevel API v2 (`/contacts/upsert`). */
export async function upsertGhlContact(
  contact: GhlContactBody,
  auth: GhlAuthConfig,
): Promise<GhlApiResult<{ contactId: string; raw: unknown }>> {
  const base = (auth.apiBase || GHL_API_BASE).replace(/\/+$/, "");
  const result = await ghlRequest<Record<string, unknown>>(
    `${base}/contacts/upsert`,
    auth.token,
    {
      method: "POST",
      body: JSON.stringify({
        ...contact,
        locationId: contact.locationId || auth.locationId,
      }),
    },
  );
  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error };
  }
  const raw = result.data ?? {};
  const nested =
    raw.contact && typeof raw.contact === "object"
      ? (raw.contact as Record<string, unknown>)
      : raw;
  const contactId =
    typeof nested.id === "string"
      ? nested.id
      : typeof raw.id === "string"
        ? raw.id
        : "";
  if (!contactId) {
    return {
      ok: false,
      status: 502,
      error: "GoHighLevel contact upsert returned no contact id",
    };
  }
  return { ok: true, status: result.status, data: { contactId, raw } };
}

/** Creates or updates an opportunity in GoHighLevel API v2. */
export async function createOrUpdateGhlOpportunity(
  opportunity: GhlOpportunityBody,
  auth: GhlAuthConfig,
  existingOpportunityId?: string,
): Promise<GhlApiResult<{ opportunityId: string; raw: unknown }>> {
  const base = (auth.apiBase || GHL_API_BASE).replace(/\/+$/, "");
  const isUpdate = Boolean(existingOpportunityId);
  const url = isUpdate
    ? `${base}/opportunities/${encodeURIComponent(existingOpportunityId!)}`
    : `${base}/opportunities/`;
  const payload = isUpdate
    ? {
        pipelineStageId: opportunity.pipelineStageId,
        name: opportunity.name,
        status: opportunity.status,
        monetaryValue: opportunity.monetaryValue,
      }
    : {
        ...opportunity,
        locationId: opportunity.locationId || auth.locationId,
        pipelineId: opportunity.pipelineId || auth.pipelineId || "",
      };
  const result = await ghlRequest<Record<string, unknown>>(url, auth.token, {
    method: isUpdate ? "PUT" : "POST",
    body: JSON.stringify(payload),
  });
  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error };
  }
  const raw = result.data ?? {};
  const nested =
    raw.opportunity && typeof raw.opportunity === "object"
      ? (raw.opportunity as Record<string, unknown>)
      : raw;
  const opportunityId =
    typeof nested.id === "string"
      ? nested.id
      : typeof raw.id === "string"
        ? raw.id
        : existingOpportunityId ?? "";
  return { ok: true, status: result.status, data: { opportunityId, raw } };
}

/** Sends an outbound SMS, Email, or WhatsApp message via GoHighLevel Conversations v2. */
export async function sendGhlConversationMessage(
  input: GhlMessageInput,
  auth: GhlAuthConfig,
): Promise<GhlApiResult<{ messageId?: string; raw: unknown }>> {
  const base = (auth.apiBase || GHL_API_BASE).replace(/\/+$/, "");
  const body: Record<string, unknown> = {
    type: input.type,
    contactId: input.contactId,
    message: input.message,
  };
  if (input.type === "Email") {
    body.subject = input.subject || "Follow-up";
    body.html = `<p>${input.message.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br/>")}</p>`;
    if (input.emailFrom) body.emailFrom = input.emailFrom;
  }
  const result = await ghlRequest<Record<string, unknown>>(
    `${base}/conversations/messages`,
    auth.token,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error };
  }
  const raw = result.data ?? {};
  const messageId =
    typeof raw.messageId === "string"
      ? raw.messageId
      : typeof raw.id === "string"
        ? raw.id
        : undefined;
  return { ok: true, status: result.status, data: { messageId, raw } };
}

/** Verifies GoHighLevel API credentials without leaking the token. */
export async function testGhlAuth(
  auth: GhlAuthConfig,
): Promise<GhlApiResult<{ locationName?: string }>> {
  const base = (auth.apiBase || GHL_API_BASE).replace(/\/+$/, "");
  const result = await ghlRequest<Record<string, unknown>>(
    `${base}/locations/${encodeURIComponent(auth.locationId)}`,
    auth.token,
    { method: "GET" },
  );
  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error };
  }
  const loc =
    result.data?.location && typeof result.data.location === "object"
      ? (result.data.location as Record<string, unknown>)
      : result.data;
  const locationName =
    loc && typeof loc.name === "string" ? loc.name : undefined;
  return { ok: true, status: result.status, data: { locationName } };
}

function asString(v: unknown): string | undefined {
  if (typeof v === "string" && v.trim()) return v.trim();
  return undefined;
}

function asNumber(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

/**
 * Normalizes a GoHighLevel webhook payload (ContactCreate, OpportunityCreate,
 * FormSubmission, or generic inbound JSON) into a partial `CrmDeal`.
 */
export function normalizeGhlWebhookPayload(
  payload: Record<string, unknown>,
): Partial<CrmDeal> & { externalId?: string; rawType?: string } {
  const contact =
    payload.contact && typeof payload.contact === "object"
      ? (payload.contact as Record<string, unknown>)
      : undefined;
  const opp =
    payload.opportunity && typeof payload.opportunity === "object"
      ? (payload.opportunity as Record<string, unknown>)
      : undefined;

  const first = asString(payload.first_name) ?? asString(payload.firstName) ?? asString(contact?.firstName);
  const last = asString(payload.last_name) ?? asString(payload.lastName) ?? asString(contact?.lastName);
  const fullName =
    asString(payload.full_name) ??
    asString(payload.fullName) ??
    asString(payload.name) ??
    asString(contact?.name) ??
    ([first, last].filter(Boolean).join(" ") || undefined);

  const email = asString(payload.email) ?? asString(contact?.email);
  const phone = asString(payload.phone) ?? asString(contact?.phone);
  const company =
    asString(payload.company_name) ??
    asString(payload.companyName) ??
    asString(payload.company) ??
    asString(contact?.companyName);

  const title =
    asString(payload.opportunity_name) ??
    asString(payload.title) ??
    asString(opp?.name) ??
    asString(payload.service) ??
    asString(payload.inquiry) ??
    "Inbound inquiry";

  const value =
    asNumber(payload.monetaryValue) ??
    asNumber(payload.monetary_value) ??
    asNumber(payload.value) ??
    asNumber(opp?.monetaryValue) ??
    0;

  const source =
    asString(payload.source) ??
    asString(contact?.source) ??
    asString(payload.attributionSource) ??
    "GoHighLevel";

  const rawTags = payload.tags ?? contact?.tags;
  const tags = Array.isArray(rawTags)
    ? rawTags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    : typeof rawTags === "string"
      ? rawTags.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;

  const externalId =
    asString(payload.contact_id) ??
    asString(payload.contactId) ??
    asString(payload.id) ??
    asString(contact?.id);

  const rawType = asString(payload.type) ?? asString(payload.event);
  const stage = asString(payload.stage) ?? asString(opp?.stage);

  return {
    ...(fullName ? { name: fullName } : {}),
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(company ? { company } : {}),
    title,
    value,
    source,
    ...(stage ? { stage } : {}),
    ...(tags && tags.length > 0 ? { tags } : {}),
    ...(externalId ? { externalId } : {}),
    ...(rawType ? { rawType } : {}),
  };
}

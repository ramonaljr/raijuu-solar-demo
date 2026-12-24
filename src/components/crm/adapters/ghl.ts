import { resolveApiUrl } from "../api-url";
import type { CalendarEvent, CrmDeal, ObjectRecord } from "../types";

export interface GhlSyncTarget {
  locationId?: string;
  pipelineId?: string;
  stageIds?: Record<string, string>;
}

export interface GhlSyncResult {
  ok: boolean;
  simulated?: boolean;
  contactId?: string;
  opportunityId?: string | null;
  step?: "contact" | "opportunity";
  error?: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  target?: string;
  status?: number;
  latencyMs?: number;
  detail?: string;
  error?: string;
}

export interface SendMessageResult {
  delivered: boolean;
  simulated?: boolean;
  provider?: string;
  messageId?: string;
  reason?: string;
  error?: string;
}

export interface WebhookDispatchResult {
  ok: boolean;
  status?: number;
  latencyMs?: number;
  responsePreview?: string;
  error?: string;
}

export interface IngestLeadResult {
  ok: boolean;
  persisted?: boolean;
  lead?: Partial<CrmDeal> & { id?: string; live?: boolean };
  ghlSynced?: boolean;
  error?: string;
}

export interface IngestLeadOptions {
  /** When true, updates an existing lead by `lead.id` instead of inserting a duplicate. */
  update?: boolean;
  /** Optional structured calendar event to upsert alongside the lead. */
  event?: CalendarEvent;
  /** Optional linked custom object records to upsert alongside the lead. */
  records?: ObjectRecord[];
  /** Optional honeypot field value (server silently drops non-empty values). */
  honeypot?: string;
}

/**
 * Fire-and-forget safe helper that posts a public `/funnel` lead (or slot
 * booking update) to `POST /api/crm/webhook` (`action: "ingest"`). Never throws
 * in sandbox or offline mode.
 */
export async function ingestLiveLead(
  lead: Partial<CrmDeal> & Record<string, unknown>,
  basePath?: string,
  options?: IngestLeadOptions,
): Promise<IngestLeadResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm/webhook", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ingest",
        lead,
        ...(options?.update ? { update: true } : {}),
        ...(options?.event ? { event: options.event } : {}),
        ...(options?.records && options.records.length > 0
          ? { records: options.records }
          : {}),
        ...(options?.honeypot !== undefined ? { honeypot: options.honeypot } : {}),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<IngestLeadResult>;
    if (!res.ok) {
      return {
        ok: false,
        persisted: false,
        error: data.error || `HTTP ${res.status}`,
      };
    }
    return {
      ok: Boolean(data.ok),
      persisted: Boolean(data.persisted),
      lead: data.lead,
      ...(typeof data.ghlSynced === "boolean" ? { ghlSynced: data.ghlSynced } : {}),
    };
  } catch (err) {
    return {
      ok: false,
      persisted: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Proxies a deal sync to GoHighLevel API v2 through `/api/crm`. */
export async function syncDealToGhl(
  deal: CrmDeal,
  options?: {
    basePath?: string;
    target?: GhlSyncTarget;
    opportunityId?: string;
  },
): Promise<GhlSyncResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm", options?.basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ghl-sync",
        deal,
        target: options?.target,
        opportunityId: options?.opportunityId,
      }),
    });
    return (await res.json()) as GhlSyncResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Validates GoHighLevel server credentials via `/api/crm` without leaking keys. */
export async function testGhlConnection(
  basePath?: string,
): Promise<ConnectionTestResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test-connection", target: "ghl" }),
    });
    return (await res.json()) as ConnectionTestResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Sends an SMS, Email, or WhatsApp message via `/api/crm/webhook` (GHL, Resend, or Twilio). */
export async function sendGhlMessage(
  input: {
    channel: "sms" | "email" | "whatsapp";
    to?: string;
    contactId?: string;
    subject?: string;
    message: string;
  },
  basePath?: string,
): Promise<SendMessageResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm/webhook", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send-message", ...input }),
    });
    return (await res.json()) as SendMessageResult;
  } catch (err) {
    return {
      delivered: false,
      simulated: true,
      reason: "Offline or API unreachable",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Dispatches an SSRF-checked outbound webhook via `/api/crm/webhook`. */
export async function dispatchWebhook(
  url: string,
  event: string,
  payload: unknown,
  basePath?: string,
): Promise<WebhookDispatchResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm/webhook", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dispatch", url, event, payload }),
    });
    return (await res.json()) as WebhookDispatchResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Tests Supabase, Twenty, or GoHighLevel connectivity via `/api/crm`. */
export async function testBackendConnection(
  target: "supabase" | "twenty" | "ghl" | "sandbox",
  basePath?: string,
): Promise<ConnectionTestResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test-connection", target }),
    });
    return (await res.json()) as ConnectionTestResult;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

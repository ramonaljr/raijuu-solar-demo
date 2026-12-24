import { resolveApiUrl } from "../api-url";
import { createSandboxAdapter } from "./sandbox";
import { createSupabaseAdapter } from "./supabase";
import { createTwentyAdapter } from "./twenty";
import {
  SANDBOX_CAPABILITIES,
  type CrmBackendMode,
  type CrmCapabilitiesResponse,
  type CrmStorageAdapter,
} from "./types";

export { createSandboxAdapter } from "./sandbox";
export { createSupabaseAdapter } from "./supabase";
export { createTwentyAdapter, testTwentyConnection } from "./twenty";
export {
  fetchAuthStatus,
  loginCrm,
  logoutCrm,
  requestMagicLink,
  type CrmAuthActionResult,
  type CrmAuthProviders,
  type CrmAuthRole,
  type CrmAuthStatusResponse,
  type CrmAuthUser,
} from "./auth";
export {
  dispatchWebhook,
  ingestLiveLead,
  sendGhlMessage,
  syncDealToGhl,
  testBackendConnection,
  testGhlConnection,
  type ConnectionTestResult,
  type GhlSyncResult,
  type GhlSyncTarget,
  type IngestLeadOptions,
  type IngestLeadResult,
  type SendMessageResult,
  type WebhookDispatchResult,
} from "./ghl";
export {
  SANDBOX_CAPABILITIES,
  type CrmBackendMode,
  type CrmCapabilities,
  type CrmCapabilitiesResponse,
  type CrmStorageAdapter,
} from "./types";

/**
 * Queries `GET /api/crm` to discover which server backends are active.
 * Always degrades gracefully to sandbox mode when offline or unconfigured.
 */
export async function fetchCrmCapabilities(
  basePath?: string,
): Promise<CrmCapabilitiesResponse> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm", basePath), {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        mode: "sandbox",
        capabilities: SANDBOX_CAPABILITIES,
        state: null,
      };
    }
    const data = (await res.json()) as Partial<CrmCapabilitiesResponse>;
    const mode: CrmBackendMode =
      data.mode === "supabase" || data.mode === "twenty" ? data.mode : "sandbox";
    return {
      mode,
      capabilities: {
        ...SANDBOX_CAPABILITIES,
        ...(data.capabilities ?? {}),
      },
      workspace: data.workspace,
      state: data.state ?? null,
      updatedAt: data.updatedAt,
      recordsCount: data.recordsCount,
    };
  } catch {
    return {
      mode: "sandbox",
      capabilities: SANDBOX_CAPABILITIES,
      state: null,
    };
  }
}

/**
 * Creates a CRM storage adapter. Defaults to browser sandbox mode; pass
 * `mode: "supabase"` or `"twenty"` (or probe via `fetchCrmCapabilities`)
 * to route persistence through `/api/crm`.
 */
export function createStorageAdapter(
  key: string,
  basePath?: string,
  mode: CrmBackendMode = "sandbox",
): CrmStorageAdapter {
  if (mode === "supabase") return createSupabaseAdapter(key, basePath);
  if (mode === "twenty") return createTwentyAdapter(key, basePath);
  return createSandboxAdapter(key);
}

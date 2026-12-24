import { resolveApiUrl } from "../api-url";
import { readState } from "../store";
import type { CrmState } from "../types";
import { createSandboxAdapter } from "./sandbox";
import {
  SANDBOX_CAPABILITIES,
  type CrmCapabilitiesResponse,
  type CrmStorageAdapter,
} from "./types";

function parseRemoteState(raw: unknown): CrmState | null {
  if (!raw || typeof raw !== "object") return null;
  try {
    return readState(JSON.stringify(raw));
  } catch {
    return null;
  }
}

export interface TwentySaveResult {
  ok: boolean;
  persisted: boolean;
  status?: number;
  error?: string;
  warnings?: string[];
  synced?: Record<string, unknown>;
  at: number;
}

export interface TwentyStorageAdapter extends CrmStorageAdapter {
  getLastSaveResult: () => TwentySaveResult | null;
}

/**
 * Storage adapter backed by `/api/crm` -> Twenty CRM REST Core (`/rest/*`)
 * and Metadata (`/rest/metadata/*`) APIs, with local browser cache fallback.
 */
export function createTwentyAdapter(
  key: string,
  basePath?: string,
): TwentyStorageAdapter {
  const local = createSandboxAdapter(key);
  const endpoint = () => resolveApiUrl("/api/crm", basePath);
  let lastSaveResult: TwentySaveResult | null = null;
  let remoteLoadFailed = false;

  async function getCapabilities(): Promise<CrmCapabilitiesResponse> {
    try {
      const res = await fetch(endpoint(), {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        return {
          mode: "sandbox",
          capabilities: SANDBOX_CAPABILITIES,
          state: null,
          error: `HTTP ${res.status}`,
        };
      }
      return (await res.json()) as CrmCapabilitiesResponse;
    } catch (err) {
      return {
        mode: "sandbox",
        capabilities: SANDBOX_CAPABILITIES,
        state: null,
        error: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  return {
    mode: "twenty",
    files: local.files,
    getCapabilities,
    getLastSaveResult: () => lastSaveResult,
    async load() {
      try {
        const res = await fetch(endpoint(), {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (res.ok) {
          remoteLoadFailed = false;
          const data = (await res.json()) as CrmCapabilitiesResponse;
          const remote = parseRemoteState(data.state);
          if (remote) {
            await local.save(remote).catch(() => undefined);
            return remote;
          }
        } else {
          remoteLoadFailed = true;
          console.warn(`[crm/twenty] Remote load returned HTTP ${res.status}; using local cache`);
        }
      } catch (err) {
        remoteLoadFailed = true;
        console.warn(
          "[crm/twenty] Remote load failed; using local cache:",
          err instanceof Error ? err.message : err,
        );
      }
      return local.load();
    },
    async save(state) {
      await local.save(state).catch(() => undefined);
      if (remoteLoadFailed) {
        const probe = await fetch(endpoint(), {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        }).catch(() => null);
        if (!probe || !probe.ok) {
          const message = "Twenty remote state unavailable; kept edit in local cache without overwriting remote";
          lastSaveResult = {
            ok: false,
            persisted: false,
            status: probe?.status,
            error: message,
            at: Date.now(),
          };
          console.warn(`[crm/twenty] ${message}`);
          throw new Error(message);
        }
        const probeData = (await probe.json().catch(() => ({}))) as CrmCapabilitiesResponse;
        if (parseRemoteState(probeData.state)) {
          const message = "Twenty remote snapshot exists from prior offline load; refusing to overwrite automatically";
          lastSaveResult = {
            ok: false,
            persisted: false,
            error: message,
            at: Date.now(),
          };
          console.warn(`[crm/twenty] ${message}`);
          throw new Error(message);
        }
        remoteLoadFailed = false;
      }
      try {
        const res = await fetch(endpoint(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "save", state }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          persisted?: boolean;
          error?: string;
          warnings?: string[];
          synced?: Record<string, unknown>;
        };
        const warnings = Array.isArray(data.warnings) ? data.warnings : [];
        if (warnings.length > 0) {
          console.warn("[crm/twenty] Remote sync warnings:", warnings);
        }
        if (!res.ok || data.ok === false || data.persisted === false) {
          const error = data.error || `Remote sync returned HTTP ${res.status}`;
          lastSaveResult = {
            ok: false,
            persisted: false,
            status: res.status,
            error,
            warnings,
            synced: data.synced,
            at: Date.now(),
          };
          console.warn(`[crm/twenty] ${error}`);
          throw new Error(error);
        }
        lastSaveResult = {
          ok: true,
          persisted: data.persisted ?? true,
          status: res.status,
          warnings,
          synced: data.synced,
          at: Date.now(),
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (!lastSaveResult || lastSaveResult.ok) {
          lastSaveResult = {
            ok: false,
            persisted: false,
            error: message,
            at: Date.now(),
          };
        }
        console.warn("[crm/twenty] Remote sync failed; kept in local cache:", message);
        throw err instanceof Error ? err : new Error(message);
      }
    },
    async clear() {
      await local.clear();
      try {
        const res = await fetch(endpoint(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "clear" }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          const error = data.error || `Remote clear returned HTTP ${res.status}`;
          lastSaveResult = { ok: false, persisted: false, status: res.status, error, at: Date.now() };
          console.warn(`[crm/twenty] ${error}`);
        } else {
          remoteLoadFailed = false;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        lastSaveResult = { ok: false, persisted: false, error: message, at: Date.now() };
        console.warn("[crm/twenty] Remote clear failed:", message);
      }
    },
  };
}

/** Tests Twenty CRM API connectivity through the server route. */
export async function testTwentyConnection(basePath?: string): Promise<{
  ok: boolean;
  status?: number;
  latencyMs?: number;
  detail?: string;
  error?: string;
}> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test-connection", target: "twenty" }),
    });
    return (await res.json()) as {
      ok: boolean;
      status?: number;
      latencyMs?: number;
      detail?: string;
      error?: string;
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

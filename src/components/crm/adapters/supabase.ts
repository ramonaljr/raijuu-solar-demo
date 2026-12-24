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

export interface SupabaseSaveResult {
  ok: boolean;
  persisted: boolean;
  status?: number;
  error?: string;
  warnings?: string[];
  synced?: Record<string, unknown>;
  at: number;
}

export interface SupabaseStorageAdapter extends CrmStorageAdapter {
  getLastSaveResult: () => SupabaseSaveResult | null;
}

/**
 * Storage adapter backed by `/api/crm` (Supabase Postgres snapshot + tables).
 * Always mirrors state locally so transient network errors never lose edits.
 */
export function createSupabaseAdapter(
  key: string,
  basePath?: string,
): SupabaseStorageAdapter {
  const local = createSandboxAdapter(key);
  const endpoint = () => resolveApiUrl("/api/crm", basePath);
  let lastSaveResult: SupabaseSaveResult | null = null;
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
    mode: "supabase",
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
          console.warn(`[crm/supabase] Remote load returned HTTP ${res.status}; using local cache`);
        }
      } catch (err) {
        remoteLoadFailed = true;
        console.warn(
          "[crm/supabase] Remote load failed; using local cache:",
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
          const message = "Supabase remote state unavailable; kept edit in local cache without overwriting remote";
          lastSaveResult = {
            ok: false,
            persisted: false,
            status: probe?.status,
            error: message,
            at: Date.now(),
          };
          console.warn(`[crm/supabase] ${message}`);
          throw new Error(message);
        }
        const probeData = (await probe.json().catch(() => ({}))) as CrmCapabilitiesResponse;
        if (parseRemoteState(probeData.state)) {
          const message = "Supabase remote snapshot exists from prior offline load; refusing to overwrite automatically";
          lastSaveResult = {
            ok: false,
            persisted: false,
            error: message,
            at: Date.now(),
          };
          console.warn(`[crm/supabase] ${message}`);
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
          console.warn("[crm/supabase] Remote save warnings:", warnings);
        }
        if (!res.ok || data.ok === false || data.persisted === false) {
          const error = data.error || `Remote save returned HTTP ${res.status}`;
          lastSaveResult = {
            ok: false,
            persisted: false,
            status: res.status,
            error,
            warnings,
            synced: data.synced,
            at: Date.now(),
          };
          console.warn(`[crm/supabase] ${error}`);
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
        console.warn("[crm/supabase] Remote save failed; kept in local cache:", message);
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
          console.warn(`[crm/supabase] ${error}`);
        } else {
          remoteLoadFailed = false;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        lastSaveResult = { ok: false, persisted: false, error: message, at: Date.now() };
        console.warn("[crm/supabase] Remote clear failed:", message);
      }
    },
  };
}

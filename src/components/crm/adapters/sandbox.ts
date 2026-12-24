import { browserFiles } from "../files";
import { readState } from "../store";
import type { CrmState } from "../types";
import { SANDBOX_CAPABILITIES, type CrmStorageAdapter } from "./types";

// In-memory fallback when localStorage is unavailable or quota is exceeded
const memoryFallback = new Map<string, CrmState>();

/**
 * Default zero-login browser adapter backed by localStorage (state) and
 * IndexedDB (binary file attachments).
 */
export function createSandboxAdapter(key: string): CrmStorageAdapter {
  return {
    mode: "sandbox",
    files: browserFiles(key),
    async load() {
      const held = memoryFallback.get(key);
      if (held) return held;
      if (typeof window === "undefined") return null;
      try {
        return readState(window.localStorage.getItem(key));
      } catch {
        return null;
      }
    },
    async save(state) {
      if (typeof window === "undefined") {
        memoryFallback.set(key, state);
        return;
      }
      try {
        window.localStorage.setItem(key, JSON.stringify(state));
        memoryFallback.delete(key);
      } catch (error) {
        memoryFallback.set(key, state);
        throw error;
      }
    },
    async clear() {
      memoryFallback.delete(key);
      if (typeof window === "undefined") return;
      try {
        window.localStorage.removeItem(key);
      } catch {
        // ignore storage removal errors in restricted environments
      }
    },
    async getCapabilities() {
      return {
        mode: "sandbox",
        capabilities: SANDBOX_CAPABILITIES,
        state: null,
      };
    },
  };
}

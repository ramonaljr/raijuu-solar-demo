import { resolveApiUrl } from "../api-url";

export type CrmAuthRole = "admin" | "staff";

export interface CrmAuthUser {
  email: string;
  role: CrmAuthRole;
}

export interface CrmAuthProviders {
  supabaseAuth: boolean;
  credentials: boolean;
}

export interface CrmAuthStatusResponse {
  authRequired: boolean;
  user: CrmAuthUser | null;
  providers: CrmAuthProviders;
}

export interface CrmAuthActionResult {
  ok: boolean;
  user?: CrmAuthUser;
  message?: string;
  error?: string;
}

const DEFAULT_AUTH_STATUS: CrmAuthStatusResponse = {
  authRequired: false,
  user: null,
  providers: {
    supabaseAuth: false,
    credentials: false,
  },
};

/**
 * Fetches current auth status from `GET /api/crm/auth`.
 * Degrades cleanly to `{ authRequired: false, user: null }` when offline or
 * running in zero-login public demo mode.
 */
export async function fetchAuthStatus(
  basePath?: string,
): Promise<CrmAuthStatusResponse> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm/auth", basePath), {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return DEFAULT_AUTH_STATUS;
    const data = (await res.json()) as Partial<CrmAuthStatusResponse>;
    const user =
      data.user &&
      typeof data.user.email === "string" &&
      (data.user.role === "admin" || data.user.role === "staff")
        ? { email: data.user.email, role: data.user.role }
        : null;
    return {
      authRequired: Boolean(data.authRequired),
      user,
      providers: {
        supabaseAuth: Boolean(data.providers?.supabaseAuth),
        credentials: Boolean(data.providers?.credentials),
      },
    };
  } catch {
    return DEFAULT_AUTH_STATUS;
  }
}

/** Authenticates with email and password via `POST /api/crm/auth`. */
export async function loginCrm(
  email: string,
  password: string,
  basePath?: string,
): Promise<CrmAuthActionResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm/auth", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "login", email, password }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<CrmAuthActionResult>;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || `Sign in failed (HTTP ${res.status})`,
      };
    }
    return { ok: true, user: data.user };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Requests a Supabase Auth magic link via `POST /api/crm/auth`. */
export async function requestMagicLink(
  email: string,
  basePath?: string,
): Promise<CrmAuthActionResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm/auth", basePath), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "magic-link", email }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<CrmAuthActionResult>;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || `Magic link request failed (HTTP ${res.status})`,
      };
    }
    return {
      ok: true,
      message: data.message || "Magic link sent. Check your inbox.",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Clears the session cookie via `DELETE /api/crm/auth`. */
export async function logoutCrm(
  basePath?: string,
): Promise<CrmAuthActionResult> {
  try {
    const res = await fetch(resolveApiUrl("/api/crm/auth", basePath), {
      method: "DELETE",
      credentials: "same-origin",
    });
    const data = (await res.json().catch(() => ({}))) as Partial<CrmAuthActionResult>;
    if (!res.ok) {
      return {
        ok: false,
        error: data.error || `Sign out failed (HTTP ${res.status})`,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

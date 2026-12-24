import type { CrmStorage } from "../store";
import type { CrmState } from "../types";

export type CrmBackendMode = "sandbox" | "supabase" | "twenty";

export interface CrmCapabilities {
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

export interface CrmCapabilitiesResponse {
  mode: CrmBackendMode;
  capabilities: CrmCapabilities;
  workspace?: string;
  state?: CrmState | null;
  updatedAt?: string;
  recordsCount?: number;
  error?: string;
}

export interface CrmStorageAdapter extends CrmStorage {
  mode: CrmBackendMode;
  getCapabilities?: () => Promise<CrmCapabilitiesResponse>;
}

export const SANDBOX_CAPABILITIES: CrmCapabilities = {
  supabase: false,
  twenty: false,
  ghl: false,
  email: false,
  sms: false,
  resend: false,
  twilio: false,
  webhookSecret: false,
  authRequired: false,
};

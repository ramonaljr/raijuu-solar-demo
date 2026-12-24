"use client";

import { useState, type FormEvent } from "react";
import { Lock, Mail, Sparkles } from "lucide-react";
import {
  loginCrm,
  requestMagicLink,
  type CrmAuthProviders,
  type CrmAuthUser,
} from "./adapters/auth";
import { Card, PillButton, inputClass } from "./ui";

export interface AuthGateProps {
  brand: string;
  basePath?: string;
  providers: CrmAuthProviders;
  onAuthenticated: (user?: CrmAuthUser) => void;
}

export function AuthGate({
  brand,
  basePath,
  providers,
  onAuthenticated,
}: AuthGateProps) {
  const [tab, setTab] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const showMagicTab = providers.supabaseAuth;

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const res = await loginCrm(email.trim(), password, basePath);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Invalid email or password.");
      return;
    }
    onAuthenticated(res.user);
  }

  async function handleMagicSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const res = await requestMagicLink(email.trim(), basePath);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Could not send magic link.");
      return;
    }
    setInfo(res.message ?? "Magic link sent. Check your inbox.");
  }

  return (
    <div className="flex min-h-[640px] items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-[420px]">
        <Card>
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--c-dark)] text-[var(--c-dark-ink)]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-[family-name:var(--c-head)] text-[1.45rem] leading-tight tracking-[-0.02em]">
                {brand}
              </h1>
              <p className="text-[13px] text-[var(--c-muted)]">
                Sign in to access this workspace
              </p>
            </div>
          </div>

          {showMagicTab && (
            <div
              role="tablist"
              aria-label="Sign-in method"
              className="mb-4 grid grid-cols-2 gap-1 rounded-[var(--c-p)] bg-[var(--c-bg)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "password"}
                onClick={() => {
                  setTab("password");
                  setError(null);
                  setInfo(null);
                }}
                className={`min-h-9 rounded-[var(--c-p)] text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                  tab === "password"
                    ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                    : "text-[var(--c-muted)] hover:text-[var(--c-ink)]"
                }`}
              >
                Password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "magic"}
                onClick={() => {
                  setTab("magic");
                  setError(null);
                  setInfo(null);
                }}
                className={`min-h-9 rounded-[var(--c-p)] text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${
                  tab === "magic"
                    ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                    : "text-[var(--c-muted)] hover:text-[var(--c-ink)]"
                }`}
              >
                Magic link
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-[calc(var(--c-r)*0.6)] border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-[13px] font-medium text-[var(--c-ink)]"
            >
              {error}
            </div>
          )}

          {info && (
            <div
              role="status"
              className="mb-4 rounded-[calc(var(--c-r)*0.6)] border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-[13px] font-medium text-[var(--c-ink)]"
            >
              {info}
            </div>
          )}

          {tab === "password" ? (
            <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-3">
              <label className="block text-[13px] font-semibold">
                Email
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.com"
                  className={`${inputClass} mt-1.5 px-4 font-normal`}
                />
              </label>
              <label className="block text-[13px] font-semibold">
                Password
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className={`${inputClass} mt-1.5 px-4 font-normal`}
                />
              </label>
              <PillButton
                solid
                type="submit"
                disabled={busy}
                className="mt-2 w-full"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                {busy ? "Signing in..." : "Sign in"}
              </PillButton>
            </form>
          ) : (
            <form onSubmit={(e) => void handleMagicSubmit(e)} className="space-y-3">
              <label className="block text-[13px] font-semibold">
                Email
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className={`${inputClass} mt-1.5 px-4 font-normal`}
                />
              </label>
              <PillButton
                solid
                type="submit"
                disabled={busy}
                className="mt-2 w-full"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {busy ? "Sending..." : "Send magic link"}
              </PillButton>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Webhook,
  XCircle,
} from "lucide-react";
import { toGhlContact, toGhlOpportunity } from "@/lib/ghl";
import {
  dispatchWebhook,
  fetchCrmCapabilities,
  syncDealToGhl,
  testBackendConnection,
  testGhlConnection,
  type ConnectionTestResult,
  type CrmBackendMode,
  type CrmCapabilities,
  type WebhookDispatchResult,
} from "./adapters";
import { resolveApiUrl } from "./api-url";
import { buildEmbedSnippet } from "./funnel/embed-mode";
import { uid, updateConnections } from "./store";
import { Card, PillButton, inputClass } from "./ui";
import type { WebhookEndpoint } from "./types";
import type { ViewProps } from "./views";

const WEBHOOK_EVENTS = [
  "deal.created",
  "deal.stage_changed",
  "deal.won",
  "record.created",
  "record.updated",
] as const;

const KNOWN_INDUSTRIES = [
  "solar",
  "dental",
  "real-estate",
  "accounting",
  "medspa",
  "hotel",
  "restaurant",
  "salon",
  "retail",
  "cafe",
] as const;

function guessIndustry(basePath?: string, brand?: string): string {
  const haystack = `${basePath ?? ""} ${brand ?? ""}`.toLowerCase();
  for (const id of KNOWN_INDUSTRIES) {
    if (haystack.includes(id)) return id;
  }
  if (haystack.includes("real")) return "real-estate";
  if (haystack.includes("med spa") || haystack.includes("aesthet")) return "medspa";
  if (haystack.includes("dent")) return "dental";
  if (haystack.includes("coffee") || haystack.includes("espresso")) return "cafe";
  if (haystack.includes("hair") || haystack.includes("beauty")) return "salon";
  if (haystack.includes("villa") || haystack.includes("resort")) return "hotel";
  return "accounting";
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--c-p)] px-2.5 py-1 text-[12px] font-semibold ${
        ok
          ? "bg-[var(--c-a)] text-[var(--c-a-ink)]"
          : "bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
      }`}
    >
      {ok ? (
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}

function EnvChecklist({
  vars,
}: {
  vars: { name: string; set?: boolean; note?: string }[];
}) {
  return (
    <ul className="space-y-1.5 text-[12px]">
      {vars.map((v) => (
        <li
          key={v.name}
          className="flex flex-wrap items-center justify-between gap-2 rounded-[calc(var(--c-r)*0.4)] bg-[var(--c-bg)] px-3 py-1.5"
        >
          <code className="font-[ui-monospace,Menlo,monospace] font-semibold">
            {v.name}
          </code>
          <span className="text-[var(--c-muted)]">
            {v.set !== undefined ? (v.set ? "Configured" : "Missing") : v.note}
          </span>
        </li>
      ))}
    </ul>
  );
}

function TestResultBanner({ result }: { result: ConnectionTestResult | null }) {
  if (!result) return null;
  return (
    <div
      role="status"
      className={`mt-3 rounded-[calc(var(--c-r)*0.5)] border p-2.5 text-[12px] ${
        result.ok
          ? "border-emerald-500/40 bg-emerald-500/10"
          : "border-amber-500/40 bg-amber-500/10"
      }`}
    >
      <p className="font-semibold">
        {result.ok ? "Connection OK" : "Not connected"}
        {result.status ? ` · HTTP ${result.status}` : ""}
        {result.latencyMs !== undefined ? ` · ${result.latencyMs}ms` : ""}
      </p>
      {(result.detail || result.error) && (
        <p className="mt-0.5 text-[var(--c-muted)]">
          {result.detail ?? result.error}
        </p>
      )}
    </div>
  );
}

export function ConnectionsView({
  config,
  state,
  deals,
  selected,
  change,
  notify,
  mode: propMode,
  capabilities: propCaps,
}: ViewProps) {
  const [liveMode, setLiveMode] = useState<CrmBackendMode>(propMode ?? "sandbox");
  const [caps, setCaps] = useState<CrmCapabilities | null>(propCaps ?? null);
  const [refreshingCaps, setRefreshingCaps] = useState(false);

  const [testingTarget, setTestingTarget] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, ConnectionTestResult>>({});

  // GHL local state synced to state.connections.ghl
  const ghlConn = state.connections.ghl ?? {};
  const [ghlLocationId, setGhlLocationId] = useState(ghlConn.locationId ?? "");
  const [ghlPipelineId, setGhlPipelineId] = useState(ghlConn.pipelineId ?? "");
  const [ghlStageIds, setGhlStageIds] = useState<Record<string, string>>(
    ghlConn.stageIds ?? {},
  );
  const [ghlDealId, setGhlDealId] = useState(selected?.id ?? deals[0]?.id ?? "");
  const [ghlSyncing, setGhlSyncing] = useState(false);
  const [ghlSyncResult, setGhlSyncResult] = useState<string | null>(null);

  // Twenty local state
  const twentyConn = state.connections.twenty ?? {};
  const [twentyUrl, setTwentyUrl] = useState(twentyConn.url ?? "");
  const [copiedCmd, setCopiedCmd] = useState(false);

  // Webhooks
  const [copiedInbound, setCopiedInbound] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [editingHook, setEditingHook] = useState<WebhookEndpoint | null>(null);
  const [hookTestResults, setHookTestResults] = useState<
    Record<string, WebhookDispatchResult>
  >({});
  const [testingHookId, setTestingHookId] = useState<string | null>(null);

  // Stripe link
  const [stripeUrl, setStripeUrl] = useState(
    state.connections.stripePaymentUrl ?? "",
  );

  useEffect(() => {
    let active = true;
    setRefreshingCaps(true);
    fetchCrmCapabilities(config.basePath)
      .then((res) => {
        if (!active) return;
        setLiveMode(res.mode);
        setCaps(res.capabilities);
      })
      .finally(() => {
        if (active) setRefreshingCaps(false);
      });
    return () => {
      active = false;
    };
  }, [config.basePath]);

  const activeDeal =
    deals.find((d) => d.id === ghlDealId) ?? selected ?? deals[0];

  const previewTarget = useMemo(
    () => ({
      locationId: ghlLocationId.trim() || "YOUR_LOCATION_ID",
      pipelineId: ghlPipelineId.trim() || "YOUR_PIPELINE_ID",
      stageIds: Object.fromEntries(
        state.stages.map((s) => [
          s.id,
          ghlStageIds[s.id]?.trim() || `STAGE_ID_${s.id.toUpperCase()}`,
        ]),
      ),
    }),
    [ghlLocationId, ghlPipelineId, ghlStageIds, state.stages],
  );

  const industrySlug = useMemo(
    () => guessIndustry(config.basePath, config.brand),
    [config.basePath, config.brand],
  );

  const provisionCmd = `npx tsx cli/provision-twenty.ts --industry ${industrySlug} --url ${twentyUrl.trim() || "https://your-twenty.example.com"} --key $TWENTY_API_KEY --seed`;

  const inboundWebhookUrl = useMemo(() => {
    const path = resolveApiUrl("/api/crm/webhook", config.basePath);
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
  }, [config.basePath]);

  const embedUrl = useMemo(() => {
    const path = resolveApiUrl("/funnel?embed=1", config.basePath);
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
  }, [config.basePath]);

  const embedSnippet = useMemo(() => {
    const origin =
      typeof window === "undefined"
        ? "https://demos.ramonvallejera.com"
        : window.location.origin;
    return buildEmbedSnippet(origin, config.basePath ?? "", `${config.brand} Funnel`);
  }, [config.basePath, config.brand]);

  async function refreshCapabilities() {
    setRefreshingCaps(true);
    const res = await fetchCrmCapabilities(config.basePath);
    setLiveMode(res.mode);
    setCaps(res.capabilities);
    setRefreshingCaps(false);
    notify("Capabilities refreshed");
  }

  async function runTest(target: "supabase" | "twenty" | "ghl") {
    setTestingTarget(target);
    const res =
      target === "ghl"
        ? await testGhlConnection(config.basePath)
        : await testBackendConnection(target, config.basePath);
    setResults((prev) => ({ ...prev, [target]: res }));
    setTestingTarget(null);
  }

  function saveGhlConfig() {
    change(
      (s) =>
        updateConnections(s, {
          ghl: {
            ...s.connections.ghl,
            locationId: ghlLocationId.trim(),
            pipelineId: ghlPipelineId.trim(),
            stageIds: ghlStageIds,
            enabled: Boolean(ghlLocationId.trim() && ghlPipelineId.trim()),
          },
        }),
      "GoHighLevel mapping saved",
    );
    notify("GoHighLevel settings saved");
  }

  async function handleSyncGhl() {
    if (!activeDeal) return;
    setGhlSyncing(true);
    setGhlSyncResult(null);
    const res = await syncDealToGhl(activeDeal, {
      basePath: config.basePath,
      target: {
        locationId: ghlLocationId.trim() || undefined,
        pipelineId: ghlPipelineId.trim() || undefined,
        stageIds: ghlStageIds,
      },
    });
    setGhlSyncing(false);
    if (res.ok && !res.simulated) {
      setGhlSyncResult(
        `Synced live! Contact: ${res.contactId ?? "ok"}, Opportunity: ${res.opportunityId ?? "ok"}`,
      );
    } else if (res.simulated) {
      setGhlSyncResult("Simulated in Sandbox mode (no GHL token configured).");
    } else {
      setGhlSyncResult(`Sync failed: ${res.error ?? "Unknown error"}`);
    }
  }

  function saveTwentyConfig() {
    change(
      (s) =>
        updateConnections(s, {
          twenty: {
            ...s.connections.twenty,
            url: twentyUrl.trim(),
            enabled: Boolean(twentyUrl.trim()),
          },
        }),
      "Twenty CRM URL saved",
    );
    notify("Twenty CRM URL saved");
  }

  function copyText(text: string, which: "cmd" | "inbound") {
    navigator.clipboard?.writeText(text).then(() => {
      if (which === "cmd") {
        setCopiedCmd(true);
        setTimeout(() => setCopiedCmd(false), 1800);
      } else {
        setCopiedInbound(true);
        setTimeout(() => setCopiedInbound(false), 1800);
      }
      notify("Copied to clipboard");
    });
  }

  function saveHook(hook: WebhookEndpoint) {
    if (!hook.name.trim() || !hook.url.trim()) return;
    const exists = state.connections.webhooks.some((w) => w.id === hook.id);
    change(
      (s) =>
        updateConnections(s, {
          webhooks: exists
            ? s.connections.webhooks.map((w) => (w.id === hook.id ? hook : w))
            : [...s.connections.webhooks, hook],
        }),
      exists ? "Webhook updated" : "Webhook added",
    );
    setEditingHook(null);
  }

  function toggleHook(id: string) {
    change((s) =>
      updateConnections(s, {
        webhooks: s.connections.webhooks.map((w) =>
          w.id === id ? { ...w, enabled: !w.enabled } : w,
        ),
      }),
    );
  }

  function deleteHook(id: string) {
    change(
      (s) =>
        updateConnections(s, {
          webhooks: s.connections.webhooks.filter((w) => w.id !== id),
        }),
      "Webhook deleted",
    );
  }

  async function testWebhook(hook: WebhookEndpoint) {
    setTestingHookId(hook.id);
    const res = await dispatchWebhook(
      hook.url,
      hook.events[0] ?? "deal.created",
      {
        event: hook.events[0] ?? "deal.created",
        test: true,
        brand: config.brand,
        at: new Date().toISOString(),
        deal: activeDeal
          ? {
              id: activeDeal.id,
              name: activeDeal.name,
              title: activeDeal.title,
              value: activeDeal.value,
              stage: activeDeal.stage,
            }
          : null,
      },
      config.basePath,
    );
    setHookTestResults((prev) => ({ ...prev, [hook.id]: res }));
    setTestingHookId(null);
  }

  return (
    <div className="space-y-3">
      {/* Row 1: Supabase + Email/SMS/Stripe */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Card
          title="Supabase Backend"
          note={`Mode: ${liveMode}`}
          action={
            <div className="flex items-center gap-2">
              <StatusPill
                ok={Boolean(caps?.supabase)}
                label={caps?.supabase ? "Live" : "Sandbox"}
              />
              <PillButton
                className="!min-h-8 !px-3 text-[12px]"
                onClick={() => void refreshCapabilities()}
                disabled={refreshingCaps}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingCaps ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </PillButton>
            </div>
          }
        >
          <p className="mb-3 text-[13px] leading-relaxed text-[var(--c-muted)]">
            Persists all deals, custom objects, tasks, events, templates, and
            rule logs in PostgreSQL using <code className="font-mono">supabase/schema.sql</code>.
          </p>
          <EnvChecklist
            vars={[
              {
                name: "SUPABASE_URL",
                set: caps ? caps.supabase : undefined,
              },
              {
                name: "SUPABASE_SERVICE_ROLE_KEY",
                set: caps ? caps.supabase : undefined,
              },
              {
                name: "CRM_WORKSPACE_SLUG",
                note: "Optional tenant key",
              },
            ]}
          />
          <div className="mt-3">
            <PillButton
              onClick={() => void runTest("supabase")}
              disabled={testingTarget === "supabase"}
            >
              {testingTarget === "supabase" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Database className="h-4 w-4" aria-hidden="true" />
              )}
              Test connection
            </PillButton>
          </div>
          <TestResultBanner result={results.supabase ?? null} />
        </Card>

        <Card
          title="Email, SMS & Stripe"
          action={
            <StatusPill
              ok={Boolean(caps?.resend || caps?.twilio || caps?.email || caps?.sms)}
              label={
                caps?.resend || caps?.twilio || caps?.email || caps?.sms
                  ? "Provider active"
                  : "Sandbox"
              }
            />
          }
        >
          <p className="mb-3 text-[13px] text-[var(--c-muted)]">
            Inbox sends route through <code className="font-mono">/api/crm/webhook</code>{" "}
            using Resend (Email), Twilio (SMS), or GoHighLevel when keys are set.
          </p>
          <EnvChecklist
            vars={[
              { name: "RESEND_API_KEY", set: caps ? caps.resend : undefined },
              { name: "TWILIO_ACCOUNT_SID", set: caps ? caps.twilio : undefined },
              { name: "TWILIO_AUTH_TOKEN", set: caps ? caps.twilio : undefined },
              {
                name: "CRM_WEBHOOK_SECRET",
                set: caps ? caps.webhookSecret : undefined,
              },
            ]}
          />
          <div className="mt-3 border-t border-[var(--c-line)] pt-3">
            <label className="block text-[12px] font-semibold">
              Stripe Payment Link (optional)
              <div className="mt-1 flex gap-2">
                <input
                  value={stripeUrl}
                  onChange={(e) => setStripeUrl(e.target.value)}
                  placeholder="https://buy.stripe.com/..."
                  className={`${inputClass} !min-h-9 px-3 text-[13px] font-normal`}
                />
                <PillButton
                  className="!min-h-9 !px-3 text-[12px]"
                  onClick={() => {
                    change(
                      (s) =>
                        updateConnections(s, {
                          stripePaymentUrl: stripeUrl.trim(),
                        }),
                      "Stripe link saved",
                    );
                    notify("Stripe payment link saved");
                  }}
                >
                  Save
                </PillButton>
                {stripeUrl.trim() && (
                  <a
                    href={stripeUrl.trim()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-9 items-center rounded-[var(--c-p)] border border-[var(--c-line)] px-3 hover:border-[var(--c-ink)]"
                    aria-label="Open Stripe link"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </label>
          </div>
        </Card>
      </div>

      {/* Row 2: GoHighLevel API v2 */}
      <Card
        title="GoHighLevel API v2"
        action={
          <StatusPill
            ok={Boolean(caps?.ghl)}
            label={caps?.ghl ? "Token detected" : "Sandbox preview"}
          />
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-[12px] font-semibold">
                Location ID
                <input
                  value={ghlLocationId}
                  onChange={(e) => setGhlLocationId(e.target.value)}
                  placeholder="e.g. abc123Location"
                  className={`${inputClass} mt-1 !min-h-9 px-3 text-[13px] font-normal`}
                />
              </label>
              <label className="block text-[12px] font-semibold">
                Pipeline ID
                <input
                  value={ghlPipelineId}
                  onChange={(e) => setGhlPipelineId(e.target.value)}
                  placeholder="e.g. pipe_98765"
                  className={`${inputClass} mt-1 !min-h-9 px-3 text-[13px] font-normal`}
                />
              </label>
            </div>

            <div>
              <h3 className="mb-1.5 text-[12px] font-semibold">
                Stage ID mappings
              </h3>
              <ul className="space-y-1.5">
                {state.stages.map((s) => (
                  <li
                    key={s.id}
                    className="grid grid-cols-[140px_1fr] items-center gap-2 text-[13px]"
                  >
                    <span className="truncate font-medium">{s.label}</span>
                    <input
                      aria-label={`GHL stage ID for ${s.label}`}
                      value={ghlStageIds[s.id] ?? ""}
                      onChange={(e) =>
                        setGhlStageIds((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      placeholder={`STAGE_ID_${s.id}`}
                      className={`${inputClass} !min-h-9 px-3 font-[ui-monospace,Menlo,monospace] text-[12px]`}
                    />
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <PillButton solid onClick={saveGhlConfig}>
                Save mapping
              </PillButton>
              <PillButton
                onClick={() => void runTest("ghl")}
                disabled={testingTarget === "ghl"}
              >
                {testingTarget === "ghl" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Test connection
              </PillButton>
            </div>
            <TestResultBanner result={results.ghl ?? null} />

            {deals.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--c-line)] pt-3">
                <select
                  aria-label="Select deal to sync to GoHighLevel"
                  value={activeDeal?.id ?? ""}
                  onChange={(e) => setGhlDealId(e.target.value)}
                  className={`${inputClass} !min-h-9 !w-auto min-w-[180px] flex-1 px-3 text-[13px]`}
                >
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} — {d.title}
                    </option>
                  ))}
                </select>
                <PillButton
                  onClick={() => void handleSyncGhl()}
                  disabled={ghlSyncing || !activeDeal}
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {ghlSyncing ? "Syncing..." : "Sync selected deal"}
                </PillButton>
              </div>
            )}
            {ghlSyncResult && (
              <p
                role="status"
                className="text-[12px] font-medium text-[var(--c-muted)]"
              >
                {ghlSyncResult}
              </p>
            )}
          </div>

          {/* Live JSON payload preview */}
          <div>
            <h3 className="mb-1.5 text-[12px] font-semibold">
              Live payload preview{" "}
              {activeDeal && (
                <span className="font-normal text-[var(--c-muted)]">
                  · {activeDeal.name}
                </span>
              )}
            </h3>
            {activeDeal ? (
              <pre
                tabIndex={0}
                className="max-h-[400px] overflow-auto rounded-[calc(var(--c-r)*0.65)] bg-[var(--c-dark)] p-4 font-[ui-monospace,Menlo,monospace] text-[12px] leading-relaxed text-[var(--c-dark-ink)]"
              >
                {JSON.stringify(
                  {
                    contact: toGhlContact(activeDeal, previewTarget),
                    opportunity: toGhlOpportunity(
                      activeDeal,
                      previewTarget,
                      "NEW_CONTACT_ID",
                    ),
                  },
                  null,
                  2,
                )}
              </pre>
            ) : (
              <p className="text-[13px] text-[var(--c-muted)]">
                Add a {config.person} to preview the GoHighLevel payload.
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Row 3: Twenty CRM */}
      <Card
        title="Twenty CRM (twentyhq/twenty)"
        note={`Industry: ${industrySlug}`}
        action={
          <StatusPill
            ok={Boolean(caps?.twenty)}
            label={caps?.twenty ? "Live" : "Unconnected"}
          />
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-[12px] font-semibold">
              Twenty Workspace URL
              <div className="mt-1 flex gap-2">
                <input
                  value={twentyUrl}
                  onChange={(e) => setTwentyUrl(e.target.value)}
                  placeholder="https://twenty.yourdomain.com"
                  className={`${inputClass} !min-h-9 px-3 text-[13px] font-normal`}
                />
                <PillButton
                  className="!min-h-9 !px-3 text-[12px]"
                  onClick={saveTwentyConfig}
                >
                  Save
                </PillButton>
              </div>
            </label>

            <div className="flex flex-wrap gap-2">
              <PillButton
                onClick={() => void runTest("twenty")}
                disabled={testingTarget === "twenty"}
              >
                {testingTarget === "twenty" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Test connection
              </PillButton>
              <PillButton onClick={() => copyText(provisionCmd, "cmd")}>
                {copiedCmd ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copiedCmd ? "Copied CLI command" : "Copy provision CLI command"}
              </PillButton>
            </div>
            <TestResultBanner result={results.twenty ?? null} />

            <pre className="overflow-x-auto rounded-[calc(var(--c-r)*0.55)] bg-[var(--c-bg)] p-3 font-[ui-monospace,Menlo,monospace] text-[11px]">
              {provisionCmd}
            </pre>
          </div>

          <div>
            <h3 className="mb-2 text-[12px] font-semibold">
              Schema summary for {config.brand}
            </h3>
            <ul className="space-y-2">
              {state.objects.map((obj) => (
                <li
                  key={obj.id}
                  className="rounded-[calc(var(--c-r)*0.55)] border border-[var(--c-line)] p-3 text-[12px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{obj.label}</span>
                    <span className="tabular-nums text-[var(--c-muted)]">
                      {obj.fields.length} fields
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--c-muted)]">
                    {obj.fields.map((f) => `${f.label} (${f.type})`).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      {/* Row 4: Webhooks (n8n / Zapier / Make) */}
      <Card
        title="Webhooks (n8n / Zapier / Make)"
        note={`${state.connections.webhooks.filter((w) => w.enabled).length} enabled`}
        action={
          <PillButton
            onClick={() =>
              setEditingHook({
                id: uid("wh"),
                name: "",
                url: "",
                events: ["deal.created"],
                enabled: true,
              })
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add endpoint
          </PillButton>
        }
      >
        {/* Inbound webhook URL */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[calc(var(--c-r)*0.55)] bg-[var(--c-bg)] p-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--c-muted)]">
              Inbound webhook URL
            </p>
            <code className="block truncate font-[ui-monospace,Menlo,monospace] text-[12px] font-semibold">
              {inboundWebhookUrl}
            </code>
          </div>
          <PillButton
            className="!min-h-8 !px-3 text-[12px]"
            onClick={() => copyText(inboundWebhookUrl, "inbound")}
          >
            {copiedInbound ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedInbound ? "Copied" : "Copy URL"}
          </PillButton>
        </div>

        {/* Add/Edit endpoint form */}
        {editingHook && (
          <div className="mb-4 space-y-3 rounded-[calc(var(--c-r)*0.6)] border border-[var(--c-line)] p-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-[12px] font-semibold">
                Name
                <input
                  value={editingHook.name}
                  onChange={(e) =>
                    setEditingHook({ ...editingHook, name: e.target.value })
                  }
                  placeholder="e.g. Zapier Slack Alert"
                  className={`${inputClass} mt-1 !min-h-9 px-3 text-[13px] font-normal`}
                />
              </label>
              <label className="block text-[12px] font-semibold">
                Endpoint URL (HTTPS)
                <input
                  type="url"
                  value={editingHook.url}
                  onChange={(e) =>
                    setEditingHook({ ...editingHook, url: e.target.value })
                  }
                  placeholder="https://hooks.zapier.com/..."
                  className={`${inputClass} mt-1 !min-h-9 px-3 text-[13px] font-normal`}
                />
              </label>
            </div>
            <div>
              <p className="mb-1.5 text-[12px] font-semibold">Events</p>
              <div className="flex flex-wrap gap-1.5">
                {WEBHOOK_EVENTS.map((ev) => {
                  const active = editingHook.events.includes(ev);
                  return (
                    <button
                      key={ev}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setEditingHook({
                          ...editingHook,
                          events: active
                            ? editingHook.events.filter((x) => x !== ev)
                            : [...editingHook.events, ev],
                        })
                      }
                      className={`min-h-8 rounded-[var(--c-p)] px-3 font-[ui-monospace,Menlo,monospace] text-[11px] font-semibold ${
                        active
                          ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
                          : "border border-[var(--c-line)] bg-[var(--c-card)] text-[var(--c-muted)]"
                      }`}
                    >
                      {ev}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <PillButton
                className="!min-h-8 !px-3 text-[12px]"
                onClick={() => setEditingHook(null)}
              >
                Cancel
              </PillButton>
              <PillButton
                solid
                className="!min-h-8 !px-3 text-[12px]"
                disabled={!editingHook.name.trim() || !editingHook.url.trim()}
                onClick={() => saveHook(editingHook)}
              >
                Save endpoint
              </PillButton>
            </div>
          </div>
        )}

        {/* List of outbound webhooks */}
        {state.connections.webhooks.length ? (
          <ul className="divide-y divide-[var(--c-line)]">
            {state.connections.webhooks.map((hook) => {
              const testRes = hookTestResults[hook.id];
              return (
                <li key={hook.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={hook.enabled}
                      aria-label={`Toggle ${hook.name}`}
                      onClick={() => toggleHook(hook.id)}
                      className={`flex h-6 w-11 shrink-0 items-center rounded-full border border-[var(--c-ink)] p-0.5 transition-colors ${
                        hook.enabled
                          ? "justify-end bg-[var(--c-a)]"
                          : "justify-start bg-[var(--c-bg)]"
                      }`}
                    >
                      <span className="h-4 w-4 rounded-full bg-[var(--c-ink)]" />
                    </button>
                    <div className="min-w-[180px] flex-1">
                      <p className="text-[14px] font-semibold">{hook.name}</p>
                      <p className="truncate font-[ui-monospace,Menlo,monospace] text-[12px] text-[var(--c-muted)]">
                        {hook.url}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {hook.events.map((ev) => (
                          <span
                            key={ev}
                            className="rounded-[var(--c-p)] bg-[var(--c-bg)] px-2 py-0.5 font-[ui-monospace,Menlo,monospace] text-[10px] font-semibold"
                          >
                            {ev}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <PillButton
                        className="!min-h-8 !px-3 text-[12px]"
                        disabled={testingHookId === hook.id}
                        onClick={() => void testWebhook(hook)}
                      >
                        {testingHookId === hook.id ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Webhook className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Send test webhook
                      </PillButton>
                      <PillButton
                        className="!min-h-8 !px-2.5 text-[12px]"
                        onClick={() => setEditingHook(hook)}
                      >
                        Edit
                      </PillButton>
                      <PillButton
                        className="!min-h-8 !px-2.5 text-red-600"
                        aria-label={`Delete ${hook.name}`}
                        onClick={() => deleteHook(hook.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </PillButton>
                    </div>
                  </div>
                  {testRes && (
                    <div
                      role="status"
                      className={`rounded-[calc(var(--c-r)*0.5)] border p-2.5 text-[12px] ${
                        testRes.ok
                          ? "border-emerald-500/40 bg-emerald-500/10"
                          : "border-red-500/40 bg-red-500/10"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                        <span
                          className={`inline-flex rounded-[var(--c-p)] px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            testRes.ok
                              ? "bg-[var(--c-a)] text-[var(--c-a-ink)]"
                              : "bg-red-500/15 text-red-700 dark:text-red-300"
                          }`}
                        >
                          {testRes.ok ? "ok" : "error"}
                        </span>
                        {testRes.status !== undefined && (
                          <span
                            className={`inline-flex rounded-[var(--c-p)] px-2 py-0.5 font-[ui-monospace,Menlo,monospace] text-[10px] font-semibold tabular-nums ${
                              testRes.status >= 200 && testRes.status < 300
                                ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                                : testRes.status >= 400
                                  ? "bg-red-500/15 text-red-700 dark:text-red-300"
                                  : "bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
                            }`}
                          >
                            HTTP {testRes.status}
                          </span>
                        )}
                        {testRes.latencyMs !== undefined && (
                          <span className="font-normal text-[var(--c-muted)] tabular-nums">
                            {testRes.latencyMs}ms
                          </span>
                        )}
                      </div>
                      {(testRes.responsePreview || testRes.error) && (
                        <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap font-[ui-monospace,Menlo,monospace] text-[11px] text-[var(--c-muted)]">
                          {testRes.responsePreview ?? testRes.error}
                        </pre>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-2 text-[13px] text-[var(--c-muted)]">
            No outbound webhooks configured yet. Add an n8n, Zapier, or Make URL
            to send real-time events.
          </p>
        )}
      </Card>

      {/* Embed Funnel Widget */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold">Embed Funnel Widget</h2>
            <p className="mt-1 text-[13px] text-[var(--c-muted)]">
              Drop the chromeless intake funnel straight into WordPress, Webflow,
              Shopify, or Wix with a single iframe snippet.
            </p>
          </div>
          <a
            href={embedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--c-p)] border border-[var(--c-line)] px-3.5 py-2 text-[12px] font-semibold transition-colors hover:bg-[var(--c-bg)]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Open embed preview
          </a>
        </div>
        <div className="mt-3 space-y-2">
          <pre className="overflow-x-auto rounded-[calc(var(--c-r)*0.5)] bg-[var(--c-bg)] p-3 font-[ui-monospace,Menlo,monospace] text-[12px] leading-relaxed">
            {embedSnippet}
          </pre>
          <div className="flex flex-wrap items-center gap-2">
            <PillButton
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(embedSnippet);
                  setCopiedEmbed(true);
                  window.setTimeout(() => setCopiedEmbed(false), 2000);
                } catch {
                  setCopiedEmbed(false);
                }
              }}
            >
              {copiedEmbed ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copiedEmbed ? "Copied embed code" : "Copy iframe embed code"}
            </PillButton>
            <span className="truncate font-[ui-monospace,Menlo,monospace] text-[12px] text-[var(--c-muted)]">
              {embedUrl}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}

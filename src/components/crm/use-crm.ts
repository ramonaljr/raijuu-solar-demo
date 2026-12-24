"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SANDBOX_CAPABILITIES,
  createStorageAdapter,
  dispatchWebhook,
  fetchCrmCapabilities,
  type CrmBackendMode,
  type CrmCapabilities,
  type CrmStorageAdapter,
} from "./adapters";
import { withDashboard } from "./charts";
import {
  COMPANIES,
  DEFAULT_CONNECTIONS,
  DEFAULT_SETTINGS,
  addCompanies,
  appendRuleLog,
  browserStorage,
  clearSampleData as clearSampleDataState,
  createState,
  ingest,
  linkCompanies,
  readState,
  resumeWaits,
  runDateRules,
  type CrmStorage,
} from "./store";
import type { CrmConfig, CrmState, CurrencyCode, FieldDef } from "./types";

const HISTORY = 30;
const POLL_INTERVAL_MS = 15_000;

/** Returns "PHP" on Raijuu-branded hostnames; otherwise `fallback ?? "USD"`. */
export function defaultCurrencyForHost(fallback?: CurrencyCode): CurrencyCode {
  if (typeof window !== "undefined") {
    const host = (window.location?.hostname ?? "").toLowerCase();
    if (
      host === "raijuu.vercel.app" ||
      host === "raijuu.ai" ||
      host.endsWith(".raijuu.ai") ||
      host === "raijuu.com" ||
      host.endsWith(".raijuu.com")
    ) {
      return "PHP";
    }
  }
  return fallback ?? "USD";
}

/** Re-attaches non-serializable formula evaluators and relation metadata from config by field id. */
function rehydrateFields(fields: FieldDef[], defs: FieldDef[]): FieldDef[] {
  if (!defs.length) return fields;
  const byId = new Map(defs.map((d) => [d.id, d]));
  let changed = false;
  const next = fields.map((f) => {
    const src = byId.get(f.id);
    if (!src) return f;
    const formula = src.formula ?? f.formula;
    const targetObject = src.targetObject ?? f.targetObject;
    const multi = src.multi ?? f.multi;
    if (
      formula === f.formula &&
      targetObject === f.targetObject &&
      multi === f.multi
    ) {
      return f;
    }
    changed = true;
    return {
      ...f,
      ...(formula !== undefined ? { formula } : {}),
      ...(targetObject !== undefined ? { targetObject } : {}),
      ...(multi !== undefined ? { multi } : {}),
    };
  });
  return changed ? next : fields;
}

/** Adds what a new workspace, or one saved before v3 existed, lacks */
const complete = <L extends { id: string }>(
  s: CrmState,
  config: CrmConfig<L>,
): CrmState => {
  const withDefaults: CrmState = {
    ...s,
    version: 3,
    trash: s.trash ?? [],
    events:
      s.events === undefined
        ? (config.events ?? []).map((e, i) => ({ ...e, id: `evt-${i}` }))
        : s.events,
    templates:
      s.templates === undefined
        ? (config.templates ?? []).map((t, i) => ({ ...t, id: `tpl-${i}` }))
        : s.templates,
    ruleLogs: s.ruleLogs ?? [],
    views:
      s.views === undefined
        ? (config.savedViews ?? []).map((v, i) => ({ ...v, id: `view-${i}` }))
        : s.views,
    settings: {
      currency:
        s.settings?.currency ?? defaultCurrencyForHost(config.currency),
      monthlyTarget:
        s.settings?.monthlyTarget ??
        config.monthlyTarget ??
        DEFAULT_SETTINGS.monthlyTarget,
      mode: s.settings?.mode ?? DEFAULT_SETTINGS.mode,
    },
    connections: {
      ...DEFAULT_CONNECTIONS,
      ...(s.connections ?? {}),
      webhooks: s.connections?.webhooks ?? [],
    },
    dateRuleHistory: s.dateRuleHistory ?? {},
    pendingWebhooks: s.pendingWebhooks ?? [],
  };
  const withCompanies = addCompanies(withDefaults, config);
  const configObjById = new Map(config.objects.map((o) => [o.id, o.fields]));
  const rehydratedFields = rehydrateFields(withCompanies.fields, config.fields);
  const rehydratedObjects = withCompanies.objects.map((o) => {
    const defs =
      o.id === COMPANIES ? config.companies.fields : configObjById.get(o.id);
    if (!defs) return o;
    const nextFields = rehydrateFields(o.fields, defs);
    return nextFields === o.fields ? o : { ...o, fields: nextFields };
  });
  const rehydrated: CrmState =
    rehydratedFields === withCompanies.fields &&
    rehydratedObjects.every((o, i) => o === withCompanies.objects[i])
      ? withCompanies
      : {
          ...withCompanies,
          fields: rehydratedFields,
          objects: rehydratedObjects,
        };
  return withDashboard(linkCompanies(rehydrated), config);
};

interface WebhookEventDescriptor {
  event: string;
  targetName: string;
  payload: unknown;
}

function diffWebhookEvents(prev: CrmState, next: CrmState): WebhookEventDescriptor[] {
  const out: WebhookEventDescriptor[] = [];
  const prevDeals = new Map(prev.deals.map((d) => [d.id, d]));
  const wonStageIds = new Set(
    next.stages.filter((s) => s.kind === "won").map((s) => s.id),
  );

  for (const deal of next.deals) {
    const old = prevDeals.get(deal.id);
    if (!old) {
      out.push({
        event: "deal.created",
        targetName: deal.name,
        payload: { event: "deal.created", deal },
      });
    } else if (old.stage !== deal.stage) {
      out.push({
        event: "deal.stage_changed",
        targetName: deal.name,
        payload: {
          event: "deal.stage_changed",
          from: old.stage,
          to: deal.stage,
          deal,
        },
      });
      if (wonStageIds.has(deal.stage) && !wonStageIds.has(old.stage)) {
        out.push({
          event: "deal.won",
          targetName: deal.name,
          payload: {
            event: "deal.won",
            from: old.stage,
            to: deal.stage,
            deal,
          },
        });
      }
    }
  }

  const prevRecords = new Map(prev.records.map((r) => [r.id, r]));
  for (const rec of next.records) {
    const old = prevRecords.get(rec.id);
    const obj = next.objects.find((o) => o.id === rec.object);
    const titleKey = obj?.fields[0]?.id ?? "name";
    const targetName = String(rec.values[titleKey] ?? obj?.single ?? rec.id);
    if (!old) {
      out.push({
        event: "record.created",
        targetName,
        payload: { event: "record.created", object: rec.object, record: rec },
      });
    } else if (
      old !== rec &&
      (old.dealId !== rec.dealId ||
        JSON.stringify(old.values) !== JSON.stringify(rec.values) ||
        JSON.stringify(old.relations ?? null) !==
          JSON.stringify(rec.relations ?? null))
    ) {
      out.push({
        event: "record.updated",
        targetName,
        payload: { event: "record.updated", object: rec.object, record: rec },
      });
    }
  }

  return out;
}

function safeAdapter(
  key: string,
  basePath: string | undefined,
  mode: CrmBackendMode,
): CrmStorage {
  try {
    return createStorageAdapter(key, basePath, mode);
  } catch {
    return browserStorage(key);
  }
}

/** Loads, saves and changes the CRM. `state` is null until the saved copy is read. */
export function useCrm<L extends { id: string }>(
  config: CrmConfig<L>,
  leads: L[],
  onSaveError: () => void,
  /** Told who a waiting automation just carried on for */
  onResume: (names: string[]) => void,
  /** Told how many new remote leads arrived during background polling */
  onNewRemoteLeads?: (count: number) => void,
) {
  const storageKey = `crm:${config.brand}`;
  const [mode, setMode] = useState<CrmBackendMode>("sandbox");
  const [capabilities, setCapabilities] =
    useState<CrmCapabilities>(SANDBOX_CAPABILITIES);
  const [reloadTick, setReloadTick] = useState(0);

  const storageRef = useRef<CrmStorage | null>(null);
  const storage = useMemo<CrmStorage>(() => {
    const adapter = safeAdapter(storageKey, config.basePath, mode);
    storageRef.current = adapter;
    return adapter;
  }, [storageKey, config.basePath, mode]);

  const [state, setState] = useState<CrmState | null>(null);
  // Timers and quick clicks need the newest state, not the last rendered one
  const latest = useRef<CrmState | null>(null);
  const past = useRef<CrmState[]>([]);
  const failed = useRef(onSaveError);
  failed.current = onSaveError;
  const resumed = useRef(onResume);
  resumed.current = onResume;
  const newRemoteLeads = useRef(onNewRemoteLeads);
  newRemoteLeads.current = onNewRemoteLeads;

  const activeModeRef = useRef<CrmBackendMode>(mode);
  activeModeRef.current = mode;
  const loadedModeRef = useRef<CrmBackendMode | null>(null);
  const capsResolvedRef = useRef(false);
  const remoteStateRef = useRef<CrmState | null | undefined>(undefined);
  const dateRulesRanRef = useRef<CrmBackendMode | null>(null);

  const canSaveToCurrentStorage = useCallback(() => {
    const active = activeModeRef.current;
    if (active === "sandbox") return true;
    return capsResolvedRef.current && loadedModeRef.current === active;
  }, []);

  const persistSilently = useCallback(
    (next: CrmState) => {
      latest.current = next;
      setState(next);
      if (canSaveToCurrentStorage()) {
        const target = storageRef.current ?? storage;
        target.save(next).catch(() => failed.current());
      }
    },
    [storage, canSaveToCurrentStorage],
  );

  const updateRuleLogStatus = useCallback(
    (logId: string, status: "ok" | "error", summary: string) => {
      const cur = latest.current;
      if (!cur) return;
      persistSilently({
        ...cur,
        ruleLogs: cur.ruleLogs.map((l) =>
          l.id === logId ? { ...l, status, summary } : l,
        ),
      });
    },
    [persistSilently],
  );

  const appendWebhookLog = useCallback(
    (targetName: string, status: "ok" | "error", summary: string) => {
      const cur = latest.current;
      if (!cur) return;
      persistSilently(
        appendRuleLog(cur, {
          ruleId: "webhook",
          targetName,
          summary,
          status,
        }),
      );
    },
    [persistSilently],
  );

  const put = useCallback(
    (
      incoming: CrmState,
      save = true,
      opts?: { skipWebhooks?: boolean },
    ) => {
      const prev = latest.current;
      const queued = incoming.pendingWebhooks ?? [];
      const next: CrmState = queued.length
        ? { ...incoming, pendingWebhooks: [] }
        : incoming;
      latest.current = next;
      setState(next);
      if (save && canSaveToCurrentStorage()) {
        const target = storageRef.current ?? storage;
        target.save(next).catch(() => failed.current());
      }

      // Flush rule-queued outbound webhooks
      for (const pw of queued) {
        dispatchWebhook(pw.url, pw.event, pw.payload, config.basePath)
          .then((res) => {
            const statusCode = res.status ? ` (HTTP ${res.status})` : "";
            if (res.ok) {
              updateRuleLogStatus(
                pw.logId,
                "ok",
                `Delivered webhook "${pw.event}" -> ${pw.url}${statusCode}`,
              );
            } else {
              updateRuleLogStatus(
                pw.logId,
                "error",
                `Webhook "${pw.event}" failed -> ${pw.url}${statusCode}${res.error ? `: ${res.error}` : ""}`,
              );
            }
          })
          .catch((err) => {
            updateRuleLogStatus(
              pw.logId,
              "error",
              `Webhook "${pw.event}" failed -> ${pw.url}: ${err instanceof Error ? err.message : "Network error"}`,
            );
          });
      }

      // Automatically dispatch matching configured webhooks on real mutations
      if (prev !== null && !opts?.skipWebhooks) {
        const endpoints = (next.connections?.webhooks ?? []).filter(
          (w) => w.enabled && w.url,
        );
        if (endpoints.length > 0) {
          const events = diffWebhookEvents(prev, next);
          for (const ev of events) {
            for (const ep of endpoints) {
              if (!ep.events.includes("*") && !ep.events.includes(ev.event)) {
                continue;
              }
              dispatchWebhook(ep.url, ev.event, ev.payload, config.basePath)
                .then((res) => {
                  const statusCode = res.status ? ` (HTTP ${res.status})` : "";
                  if (res.ok) {
                    appendWebhookLog(
                      ev.targetName,
                      "ok",
                      `Webhook "${ev.event}" -> ${ep.name || ep.url}${statusCode}`,
                    );
                  } else {
                    appendWebhookLog(
                      ev.targetName,
                      "error",
                      `Webhook "${ev.event}" failed -> ${ep.name || ep.url}${statusCode}${res.error ? `: ${res.error}` : ""}`,
                    );
                  }
                })
                .catch((err) => {
                  appendWebhookLog(
                    ev.targetName,
                    "error",
                    `Webhook "${ev.event}" failed -> ${ep.name || ep.url}: ${err instanceof Error ? err.message : "Network error"}`,
                  );
                });
            }
          }
        }
      }
    },
    [
      storage,
      config.basePath,
      canSaveToCurrentStorage,
      updateRuleLogStatus,
      appendWebhookLog,
    ],
  );

  // Discover optional server-backed storage once per basePath (or on manual reload after login)
  useEffect(() => {
    let cancelled = false;
    capsResolvedRef.current = false;
    fetchCrmCapabilities(config.basePath)
      .then((res) => {
        if (cancelled) return;
        capsResolvedRef.current = true;
        setCapabilities(res.capabilities);
        if (res.mode !== "sandbox") {
          remoteStateRef.current = res.state ?? null;
          if (reloadTick > 0) loadedModeRef.current = null;
          setMode(res.mode);
        }
      })
      .catch(() => {
        if (cancelled) return;
        capsResolvedRef.current = true;
        // Always remain gracefully in sandbox mode
      });
    return () => {
      cancelled = true;
    };
  }, [config.basePath, reloadTick]);

  useEffect(() => {
    let left = false;
    const incoming = leads.map(config.toDeal);
    const needsLoad = loadedModeRef.current !== mode;
    const prefetched =
      needsLoad && mode !== "sandbox" ? remoteStateRef.current : undefined;
    let loadFailed = false;
    const ready: Promise<CrmState | null> =
      !needsLoad && latest.current
        ? Promise.resolve(latest.current)
        : prefetched !== undefined
          ? Promise.resolve(prefetched)
          : storage.load().catch(() => {
              if (mode !== "sandbox") {
                loadFailed = true;
                failed.current();
              }
              return browserStorage(storageKey).load();
            });
    ready.then((saved) => {
      if (left) return;
      if (needsLoad && mode !== "sandbox") {
        remoteStateRef.current = undefined;
      }
      if (!loadFailed) {
        loadedModeRef.current = mode;
      }
      const base =
        !needsLoad && latest.current
          ? latest.current
          : complete(saved ?? createState(config, incoming), config);
      let next = linkCompanies(ingest(base, incoming, config, leads));
      if (dateRulesRanRef.current !== mode) {
        dateRulesRanRef.current = mode;
        next = runDateRules(next);
      }
      if (needsLoad) {
        storage.files
          .tidy(new Set(next.files.map((f) => f.id)))
          // Leftover files only take up space. The next visit tries again.
          .catch(() => {});
      }
      // An untouched sample workspace is not worth saving; never overwrite remote on load failure
      const shouldSave = next !== base && !loadFailed;
      put(next, shouldSave, { skipWebhooks: needsLoad });
    });
    return () => {
      left = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, config, storage, mode, reloadTick]);

  // Background live polling every 15s when connected to Supabase or Twenty
  useEffect(() => {
    if (mode === "sandbox") return;
    let cancelled = false;
    let inFlight = false;

    const poll = async () => {
      if (cancelled || inFlight) return;
      if (
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }
      if (!latest.current || !capsResolvedRef.current || loadedModeRef.current !== mode) {
        return;
      }
      inFlight = true;
      try {
        const res = await fetchCrmCapabilities(config.basePath);
        if (cancelled || !res.state || res.mode === "sandbox") return;
        const current = latest.current;
        if (!current) return;
        const existingIds = new Set(current.deals.map((d) => d.id));
        const remoteDeals = res.state.deals ?? [];
        const newCount = remoteDeals.filter((d) => !existingIds.has(d.id)).length;
        if (newCount > 0) {
          put(complete(res.state, config), false, { skipWebhooks: true });
          newRemoteLeads.current?.(newCount);
        }
      } catch {
        // Silent retry on next poll interval
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [mode, config, put]);

  const waiting = Boolean(state?.waits.length);
  useEffect(() => {
    if (!waiting) return;
    // A check each second also catches up after the computer was asleep
    const t = window.setInterval(() => {
      const now = latest.current;
      if (!now) return;
      const next = resumeWaits(now);
      if (next === now) return;
      const due = now.waits.filter((w) => !next.waits.includes(w));
      put(linkCompanies(next));
      resumed.current([
        ...new Set(
          due.flatMap(
            (w) => now.deals.find((d) => d.id === w.dealId)?.name ?? [],
          ),
        ),
      ]);
    }, 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

  return {
    state,
    files: storage.files,
    mode,
    capabilities,
    /** Re-fetches capabilities and remote CRM state (e.g. right after login). */
    reload() {
      loadedModeRef.current = null;
      setReloadTick((n) => n + 1);
    },
    /** Returns false when nothing changed */
    change(fn: (s: CrmState) => CrmState, { undoable = true } = {}) {
      const now = latest.current;
      if (!now) return false;
      const next = fn(now);
      if (next === now) return false;
      if (undoable) past.current = [...past.current, now].slice(-HISTORY);
      put(linkCompanies(next));
      return true;
    },
    undo() {
      const before = past.current.pop();
      if (before) put(before, true, { skipWebhooks: true });
      return Boolean(before);
    },
    /** Removes sample leads and records while keeping custom schema & live data. */
    clearSampleData() {
      const now = latest.current;
      if (!now) return false;
      past.current = [...past.current, now].slice(-HISTORY);
      const next = clearSampleDataState(now);
      put(next, true, { skipWebhooks: true });
      return true;
    },
    /** Back to the sample workspace. Can be undone. */
    async reset() {
      const now = latest.current;
      if (now) past.current = [...past.current, now].slice(-HISTORY);
      await storage.clear().catch(() => failed.current());
      const fresh = createState(config, leads.map(config.toDeal));
      put(complete(fresh, config), false, { skipWebhooks: true });
    },
    /** Exports the current CRM state as formatted JSON (supports v1/v2/v3 re-import). */
    exportBackupJson(): string {
      const now = latest.current;
      if (!now) return "{}";
      const { pendingWebhooks: _pw, ...clean } = now;
      return JSON.stringify(clean, null, 2);
    },
    /** Restores a backup JSON string (auto-migrating v1/v2 -> v3). */
    importBackupJson(json: string): { ok: boolean; error?: string } {
      const parsed = readState(json);
      if (!parsed) {
        return {
          ok: false,
          error: "Invalid backup file. Expected a Raijuu CRM JSON export.",
        };
      }
      const now = latest.current;
      if (now) past.current = [...past.current, now].slice(-HISTORY);
      put(complete(parsed, config), true, { skipWebhooks: true });
      return { ok: true };
    },
  };
}

export type { CrmStorageAdapter };

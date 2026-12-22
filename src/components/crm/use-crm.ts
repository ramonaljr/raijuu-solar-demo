"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { withDashboard } from "./charts";
import {
  addCompanies,
  browserStorage,
  createState,
  ingest,
  linkCompanies,
  resumeWaits,
  type CrmStorage,
} from "./store";
import type { CrmConfig, CrmState } from "./types";

const HISTORY = 30;

/** Adds what a new workspace, or one saved before these screens existed, lacks */
const complete = <L extends { id: string }>(
  s: CrmState,
  config: CrmConfig<L>,
) => withDashboard(linkCompanies(addCompanies(s, config)), config);

/** Loads, saves and changes the CRM. `state` is null until the saved copy is read. */
export function useCrm<L extends { id: string }>(
  config: CrmConfig<L>,
  leads: L[],
  onSaveError: () => void,
  /** Told who a waiting automation just carried on for */
  onResume: (names: string[]) => void,
) {
  const storage = useMemo<CrmStorage>(
    () => browserStorage(`crm:${config.brand}`),
    [config.brand],
  );
  const [state, setState] = useState<CrmState | null>(null);
  // Timers and quick clicks need the newest state, not the last rendered one
  const latest = useRef<CrmState | null>(null);
  const past = useRef<CrmState[]>([]);
  const failed = useRef(onSaveError);
  failed.current = onSaveError;
  const resumed = useRef(onResume);
  resumed.current = onResume;

  function put(next: CrmState, save = true) {
    latest.current = next;
    setState(next);
    if (save) storage.save(next).catch(() => failed.current());
  }

  useEffect(() => {
    let left = false;
    const incoming = leads.map(config.toDeal);
    const ready = latest.current
      ? Promise.resolve(latest.current)
      : storage.load();
    ready.then((saved) => {
      if (left) return;
      const base =
        latest.current ??
        complete(saved ?? createState(config, incoming), config);
      const next = linkCompanies(ingest(base, incoming));
      if (!latest.current)
        storage.files
          .tidy(new Set(next.files.map((f) => f.id)))
          // Leftover files only take up space. The next visit tries again.
          .catch(() => {});
      // An untouched sample workspace is not worth saving
      put(next, next !== base);
    });
    return () => {
      left = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, config, storage]);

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
      if (before) put(before);
      return Boolean(before);
    },
    /** Back to the sample workspace. Can be undone. */
    async reset() {
      const now = latest.current;
      if (now) past.current = [...past.current, now].slice(-HISTORY);
      await storage.clear().catch(() => failed.current());
      const fresh = createState(config, leads.map(config.toDeal));
      put(complete(fresh, config), false);
    },
  };
}

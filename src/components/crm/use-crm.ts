"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { browserStorage, createState, ingest, type CrmStorage } from "./store";
import type { CrmConfig, CrmState } from "./types";

const HISTORY = 30;

/** Loads, saves and changes the CRM. `state` is null until the saved copy is read. */
export function useCrm<L extends { id: string }>(
  config: CrmConfig<L>,
  leads: L[],
  onSaveError: () => void,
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
      const base = latest.current ?? saved ?? createState(config, incoming);
      const next = ingest(base, incoming);
      // An untouched sample workspace is not worth saving
      put(next, next !== base);
    });
    return () => {
      left = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, config, storage]);

  return {
    state,
    /** Returns false when nothing changed */
    change(fn: (s: CrmState) => CrmState, { undoable = true } = {}) {
      const now = latest.current;
      if (!now) return false;
      const next = fn(now);
      if (next === now) return false;
      if (undoable) past.current = [...past.current, now].slice(-HISTORY);
      put(next);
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
      put(createState(config, leads.map(config.toDeal)), false);
    },
  };
}

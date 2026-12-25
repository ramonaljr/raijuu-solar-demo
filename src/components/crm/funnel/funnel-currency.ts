"use client";

import { useCallback, useEffect, useState } from "react";
import { formatMoney as formatCrmMoney, formatMoneyShort } from "../types";
import type { CrmState, CurrencyCode } from "../types";
import { defaultCurrencyForHost } from "../use-crm";

const VALID_CURRENCIES: readonly CurrencyCode[] = ["USD", "PHP", "EUR", "GBP"];

function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && (VALID_CURRENCIES as readonly string[]).includes(value);
}

function readStoredCurrency(storageKey: string): CurrencyCode | null {
  if (typeof window === "undefined" || !storageKey) return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CrmState>;
    const cur = parsed.settings?.currency;
    return isCurrencyCode(cur) ? cur : null;
  } catch {
    return null;
  }
}

/**
 * Hydration-safe currency hook for funnels. Renders `fallback ?? "USD"` on SSR
 * and initial hydration, then syncs with the CRM's saved `settings.currency`
 * or `defaultCurrencyForHost()` (`PHP` on Raijuu hosts, `USD` on Ramon AI).
 */
export function useFunnelCurrency(
  storageKey: string,
  fallback: CurrencyCode = "USD",
) {
  const [currency, setCurrency] = useState<CurrencyCode>(fallback);

  useEffect(() => {
    const sync = () => {
      const saved = readStoredCurrency(storageKey);
      setCurrency(saved ?? defaultCurrencyForHost(fallback));
    };
    const onLocalSave = (evt: Event) => {
      const detail = (evt as CustomEvent<{ key?: string }>).detail;
      if (!detail?.key || detail.key === storageKey) sync();
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("raijuu:crm-saved", onLocalSave);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("raijuu:crm-saved", onLocalSave);
    };
  }, [storageKey, fallback]);

  const formatMoney = useCallback(
    (amount: number) => formatCrmMoney(amount, currency),
    [currency],
  );

  const formatCompact = useCallback(
    (amount: number) => formatMoneyShort(amount, currency),
    [currency],
  );

  return { currency, formatMoney, formatCompact };
}

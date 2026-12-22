"use client";

import { useEffect, useState } from "react";

export interface HostBrand {
  label: string;
  homeUrl: string;
  bookingUrl: string;
}

const DEFAULT_BRAND: HostBrand = {
  label: "Raijuu AI",
  homeUrl: "https://raijuu.vercel.app/demos",
  bookingUrl: "https://raijuu.vercel.app/book",
};

const PORTFOLIO_BRAND: HostBrand = {
  label: "Ramon Vallejera Jr.",
  homeUrl: "https://ramonvallejera.com/demos",
  bookingUrl: "https://ramonvallejera.com/contact",
};

/**
 * Returns host-aware credit and booking links without hydration drift.
 * SSR always renders the Raijuu default; client switches when served under
 * ramonvallejera.com or ramons-ai-automation-portfolio.
 */
export function useHostBrand(): HostBrand {
  const [brand, setBrand] = useState<HostBrand>(DEFAULT_BRAND);

  useEffect(() => {
    const host = window.location.hostname.toLowerCase();
    if (
      host.includes("ramonvallejera") ||
      host.includes("ramons-ai-automation-portfolio")
    ) {
      setBrand(PORTFOLIO_BRAND);
    }
  }, []);

  return brand;
}

"use client";

import { useEffect, useState } from "react";

/**
 * Returns true when `?embed=1` or `?embed=true` is present in the URL.
 * Reads `window.location.search` after mount so it stays SSR/hydration-safe
 * and keeps every `funnel/page.tsx` statically prerenderable in Next.js 15.
 */
export function useEmbedMode(): boolean {
  const [embed, setEmbed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("embed");
    setEmbed(raw === "1" || raw === "true");
  }, []);

  return embed;
}

/**
 * Client bridge placed inside `<FunnelWorkspace>`.
 * Hides `[data-funnel-chrome]` header/hero/footer when `?embed=1` is active while
 * keeping every `funnel/page.tsx` statically prerenderable.
 */
export function EmbedModeBridge() {
  const embed = useEmbedMode();

  useEffect(() => {
    if (!embed || typeof document === "undefined") return;
    document.documentElement.dataset.funnelEmbed = "1";
    return () => {
      delete document.documentElement.dataset.funnelEmbed;
    };
  }, [embed]);

  if (!embed) return null;

  return (
    <style>{`
      [data-funnel-chrome],
      [data-demo-chatbot],
      nav[aria-label="Demo variant switcher"],
      [aria-label="Demo variant switcher"] { display: none !important; }
      [data-funnel-embed-shell] {
        padding-top: 1rem !important;
        padding-bottom: 1.5rem !important;
        max-width: 100% !important;
      }
      [data-funnel-embed-shell] > .mt-10 {
        margin-top: 0 !important;
      }
    `}</style>
  );
}

/** Builds a copy-pasteable responsive `<iframe>` embed snippet for a funnel. */
export function buildEmbedSnippet(
  origin: string,
  basePath = "",
  title = "Lead Intake Funnel",
): string {
  const cleanOrigin = origin.replace(/\/$/, "");
  const cleanBase = basePath && !basePath.startsWith("/") ? `/${basePath}` : basePath;
  const src = `${cleanOrigin}${cleanBase}/funnel?embed=1`;
  return `<iframe src="${src}" title="${title}" style="width:100%;min-height:760px;border:0;border-radius:16px;overflow:hidden" loading="lazy" allow="clipboard-write"></iframe>`;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, ArrowUpRight, RotateCcw, X } from "lucide-react";
import { resolveApiUrl } from "../api-url";
import { resolveDemoReply } from "./matcher";
import type { DemoChatAction, DemoChatbotConfig } from "./types";

type ChatMessage = {
  id: number;
  role: "user" | "bot";
  text: string;
  followUps?: string[];
  action?: DemoChatAction;
};

const THINK_DELAY_MS = 550;

function BotMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M7 18.5L14 7.5L21 18.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 18.5H18.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="14" cy="7.5" r="2.75" fill="currentColor" />
      <circle cx="7" cy="18.5" r="2.6" fill="currentColor" />
      <circle cx="21" cy="18.5" r="2.6" fill="currentColor" />
    </svg>
  );
}

const CHATBOT_CSS = `
.rchat-root {
  --rchat-paper: #fafaf9;
  --rchat-ink: #111318;
  --rchat-ink-2: #2e333d;
  --rchat-ink-3: #5b6270;
  --rchat-ink-4: #878e9c;
  --rchat-rule: rgba(17, 19, 24, 0.08);
  --rchat-rule-strong: rgba(17, 19, 24, 0.14);
}
@keyframes rchat-light-turn {
  from { transform: rotate(40deg); }
  to { transform: rotate(400deg); }
}
@keyframes rchat-panel-in {
  from { opacity: 0; transform: translateY(10px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes rchat-turn-in {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes rchat-node-1 {
  6%, 82% { background: var(--rchat-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--rchat-accent) 18%, transparent); }
}
@keyframes rchat-link-1 {
  0%, 6% { transform: scaleX(0); }
  26%, 82% { transform: scaleX(1); opacity: 1; }
  100% { transform: scaleX(1); opacity: 0; }
}
@keyframes rchat-node-2 {
  0%, 26% { background: var(--rchat-paper); box-shadow: 0 0 0 0 transparent; }
  32%, 82% { background: var(--rchat-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--rchat-accent) 18%, transparent); }
}
@keyframes rchat-link-2 {
  0%, 32% { transform: scaleX(0); }
  52%, 82% { transform: scaleX(1); opacity: 1; }
  100% { transform: scaleX(1); opacity: 0; }
}
@keyframes rchat-node-3 {
  0%, 52% { background: var(--rchat-paper); box-shadow: 0 0 0 0 transparent; }
  58%, 82% { background: var(--rchat-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--rchat-accent) 18%, transparent); }
}
.rchat-launcher {
  box-shadow: 0 16px 36px -12px rgba(20, 28, 45, 0.5);
  color: #fafaf9;
}
.rchat-fill,
.rchat-light,
.rchat-light i {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}
.rchat-fill {
  background: var(--rchat-launcher-bg, #111318);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
}
.rchat-light i {
  overflow: hidden;
  padding: 2px;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
.rchat-light i::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 16rem;
  height: 16rem;
  margin: -8rem 0 0 -8rem;
  transform: rotate(40deg);
  animation: rchat-light-turn 5s linear infinite;
  background:
    conic-gradient(
      from 0deg,
      transparent 0deg,
      #ff3d9a 40deg,
      #ff8a3d 72deg,
      #ffd84a 98deg,
      #3de3ff 124deg,
      #4f7bff 146deg,
      #fff 166deg,
      #fff 178deg,
      transparent 205deg
    ),
    conic-gradient(
      from 180deg,
      rgba(167, 141, 226, 0.45),
      rgba(61, 227, 255, 0.35),
      rgba(255, 138, 61, 0.4),
      rgba(167, 141, 226, 0.45)
    );
}
.rchat-light[data-layer="wide"] { inset: -2px; filter: blur(14px); translate: 0 -3px; }
.rchat-light[data-layer="mid"] { filter: blur(5px); }
.rchat-light[data-layer="near"] { filter: blur(1px); }
.rchat-light[data-layer="core"] { opacity: 0.45; }
.rchat-label {
  max-width: 13rem;
  overflow: hidden;
  padding: 0 13px 0 9px;
  white-space: nowrap;
  transition: max-width 0.45s cubic-bezier(0.22, 1, 0.36, 1), padding 0.45s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease;
}
.rchat-launcher[data-compact] .rchat-label {
  max-width: 0;
  padding: 0;
  opacity: 0;
}
.rchat-launcher[data-compact]:is(:hover, :focus-visible) .rchat-label {
  max-width: 13rem;
  padding: 0 13px 0 9px;
  opacity: 1;
}
.rchat-panel {
  background: var(--rchat-paper);
  color: var(--rchat-ink);
  box-shadow: 0 0 0 1px var(--rchat-rule-strong), 0 40px 90px -30px rgba(20, 28, 45, 0.42);
  transform-origin: bottom right;
  animation: rchat-panel-in 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.rchat-scroll {
  mask-image: linear-gradient(to bottom, transparent, #000 14px, #000 calc(100% - 14px), transparent);
}
.rchat-turn {
  animation: rchat-turn-in 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.rchat-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.7rem;
  border-top: 1px solid var(--rchat-rule);
  padding: 0.78rem 0.75rem;
  text-align: left;
  font-size: 13.75px;
  line-height: 1.35;
  color: var(--rchat-ink);
  background: transparent;
  cursor: pointer;
  transition: background-color 0.16s ease;
}
.rchat-row:hover {
  background: rgba(17, 19, 24, 0.03);
}
.rchat-row-arrow {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--rchat-ink-4);
  transition: color 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.rchat-row:hover .rchat-row-arrow {
  color: var(--rchat-ink);
  transform: translate(2px, -2px);
}
.rchat-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border: 1px solid var(--rchat-rule-strong);
  border-radius: 999px;
  padding: 0.35rem 0.72rem;
  font-size: 12px;
  font-weight: 500;
  color: var(--rchat-ink);
  background: #ffffff;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}
.rchat-chip:hover {
  background: rgba(17, 19, 24, 0.04);
  border-color: rgba(17, 19, 24, 0.26);
}
.rchat-cta {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border-radius: 999px;
  padding: 0.38rem 0.8rem;
  font-size: 12px;
  font-weight: 600;
  color: #fafaf9;
  background: var(--rchat-ink);
  transition: opacity 0.16s ease;
}
.rchat-cta:hover {
  opacity: 0.88;
}
.rchat-composer {
  box-shadow: 0 0 0 1px var(--rchat-rule-strong);
  transition: box-shadow 0.2s ease;
}
.rchat-composer:focus-within {
  box-shadow:
    0 0 0 1px rgba(17, 19, 24, 0.42),
    0 0 0 4px color-mix(in srgb, var(--rchat-accent) 18%, transparent);
}
.rchat-run {
  display: inline-flex;
  align-items: center;
}
.rchat-run i {
  width: 9px;
  height: 9px;
  border: 1.5px solid var(--rchat-accent);
  border-radius: 50%;
  background: var(--rchat-paper);
}
.rchat-run b {
  position: relative;
  width: 20px;
  height: 1.5px;
  overflow: hidden;
  background: color-mix(in srgb, var(--rchat-accent) 24%, transparent);
}
.rchat-run b::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--rchat-accent);
  transform: scaleX(0);
  transform-origin: left;
}
.rchat-run i:nth-of-type(1) { animation: rchat-node-1 1.8s linear infinite; }
.rchat-run b:nth-of-type(1)::after { animation: rchat-link-1 1.8s linear infinite; }
.rchat-run i:nth-of-type(2) { animation: rchat-node-2 1.8s linear infinite; }
.rchat-run b:nth-of-type(2)::after { animation: rchat-link-2 1.8s linear infinite; }
.rchat-run i:nth-of-type(3) { animation: rchat-node-3 1.8s linear infinite; }
@media (prefers-reduced-motion: reduce) {
  .rchat-light i::before,
  .rchat-run i,
  .rchat-run b::after,
  .rchat-panel,
  .rchat-turn {
    animation: none !important;
  }
  .rchat-label {
    transition: none;
  }
  .rchat-run i:nth-of-type(1) {
    background: var(--rchat-accent);
  }
}
`;

export function DemoChatbot({
  config,
  pathname,
}: {
  config: DemoChatbotConfig;
  /** Pass `usePathname()` from Next.js so SPA transitions hide/show the widget immediately. */
  pathname?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [routePath, setRoutePath] = useState<string>("");
  const [hidden, setHidden] = useState(true);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [scrolling, setScrolling] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | null>(null);
  const nextId = useRef(1);

  const effectivePath = pathname ?? routePath;

  useEffect(() => {
    setMounted(true);
    setRoutePath(window.location.pathname);
    const onPopState = () => setRoutePath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const params = new URLSearchParams(window.location.search);
    const embed =
      params.get("embed") === "1" ||
      params.get("embed") === "true" ||
      document.documentElement.dataset.funnelEmbed === "1";
    const currentPath = effectivePath || window.location.pathname;
    const onBasic =
      config.hideOnBasic !== false &&
      (currentPath.endsWith("/basic") || currentPath.includes("/basic/"));
    setHidden(embed || onBasic);
    // Close any open panel cleanly when navigating between pages
    setOpen(false);
  }, [mounted, effectivePath, config.hideOnBasic]);

  useEffect(() => {
    if (!mounted || hidden) return;
    let scrollTimer = 0;
    const onScroll = () => {
      setAtTop(window.scrollY < window.innerHeight * 0.5);
      setScrolling(true);
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => setScrolling(false), 650);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(scrollTimer);
    };
  }, [mounted, hidden]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      requestAnimationFrame(() => launcherRef.current?.focus());
    };
    document.addEventListener("keydown", onKey);
    requestAnimationFrame(() => inputRef.current?.focus());
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, pending]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function resolveHref(href: string): string {
    if (/^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")) {
      return href;
    }
    return resolveApiUrl(href, config.basePath);
  }

  function handleCtaClick(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (/^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("tel:")) {
      return;
    }
    const target = resolveHref(href).split("?")[0].split("#")[0].replace(/\/$/, "");
    const current = (effectivePath || window.location.pathname)
      .split("?")[0]
      .split("#")[0]
      .replace(/\/$/, "");
    if (target && target === current) {
      e.preventDefault();
      setOpen(false);
      const anchor = document.querySelector("[data-funnel-embed-shell]") ?? document.querySelector("main");
      if (anchor && "scrollIntoView" in anchor) {
        anchor.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }

  function submit(text: string) {
    const value = text.trim();
    if (!value || pending) return;
    const userMsg: ChatMessage = {
      id: nextId.current++,
      role: "user",
      text: value,
    };
    setMessages((prev) => [...prev, userMsg]);
    setDraft("");
    setPending(true);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const reply = resolveDemoReply(value, config);
      setMessages((prev) => [
        ...prev,
        {
          id: nextId.current++,
          role: "bot",
          text: reply.text,
          followUps: reply.followUps,
          action: reply.action,
        },
      ]);
      setPending(false);
    }, THINK_DELAY_MS);
  }

  function resetChat() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPending(false);
    setMessages([]);
    setDraft("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  if (!mounted || hidden) return null;

  const fresh = messages.length === 0;
  const roleLabel = config.roleLabel ?? "AI";

  return (
    <div
      data-demo-chatbot
      className="rchat-root"
      style={
        {
          "--rchat-accent": config.accent,
          "--rchat-launcher-bg": config.launcherBg ?? "#111318",
        } as React.CSSProperties
      }
    >
      <style>{CHATBOT_CSS}</style>

      {/* Signature glowing launcher pill */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="rchat-panel"
        aria-label={open ? `Close ${config.brand} chat` : config.launcherLabel}
        data-compact={(!open && !atTop) || undefined}
        className={`rchat-launcher fixed right-4 z-[110] flex h-12 items-center rounded-full p-1.5 transition-[transform,opacity] duration-300 hover:-translate-y-0.5 active:scale-95 max-sm:bottom-20 sm:right-5 sm:bottom-5 sm:h-14 sm:p-[7px] ${
          open ? "max-sm:hidden" : ""
        } ${
          scrolling && !open
            ? "max-sm:pointer-events-none max-sm:translate-y-16 max-sm:opacity-0"
            : ""
        }`}
      >
        <span className="rchat-light" data-layer="wide" aria-hidden="true">
          <i />
        </span>
        <span className="rchat-light" data-layer="mid" aria-hidden="true">
          <i />
        </span>
        <span className="rchat-fill" aria-hidden="true" />
        <span className="rchat-light" data-layer="near" aria-hidden="true">
          <i />
        </span>
        <span className="rchat-light" data-layer="core" aria-hidden="true">
          <i />
        </span>

        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] sm:h-[42px] sm:w-[42px]">
          {open ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <BotMark className="h-[22px] w-[22px] text-[var(--rchat-accent)] sm:h-[25px] sm:w-[25px]" />
          )}
        </span>
        {!open && (
          <span className="rchat-label relative hidden text-[14px] font-medium sm:inline-block">
            {config.launcherLabel}
          </span>
        )}
      </button>

      {/* Editorial floating chat panel */}
      <div
        id="rchat-panel"
        role="dialog"
        aria-label={`Chat with ${config.assistantName}, ${config.brand} ${roleLabel}`}
        hidden={!open}
        className="rchat-panel fixed z-[110] flex flex-col overflow-hidden rounded-[22px] max-sm:inset-x-2 max-sm:top-20 max-sm:bottom-2 sm:right-5 sm:bottom-24 sm:h-[min(600px,calc(100dvh-8rem))] sm:w-[404px]"
      >
        {/* Header */}
        <div className="flex items-center gap-3 py-3.5 pr-3 pl-5">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
            style={{
              background: "color-mix(in srgb, var(--rchat-accent) 14%, transparent)",
              color: "var(--rchat-accent)",
            }}
          >
            <BotMark className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--rchat-ink)]">
              {config.assistantName} · {config.brand}{" "}
              <span className="ml-0.5 text-[11px] font-medium text-[var(--rchat-ink-4)]">
                {roleLabel}
              </span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[var(--rchat-ink-3)]">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              Interactive demo · Instant replies
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            {!fresh && (
              <button
                type="button"
                onClick={resetChat}
                aria-label="Reset conversation"
                title="Reset conversation"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--rchat-ink-3)] transition-colors hover:bg-black/5 hover:text-[var(--rchat-ink)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                requestAnimationFrame(() => launcherRef.current?.focus());
              }}
              aria-label="Close chat"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--rchat-ink-3)] transition-colors hover:bg-black/5 hover:text-[var(--rchat-ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Thread */}
        <div
          ref={listRef}
          role="log"
          aria-label="Conversation"
          className="rchat-scroll flex-1 overflow-y-auto"
        >
          {fresh ? (
            <div className="px-6 pt-4 pb-4">
              <h2 className="text-[25px] leading-[1.1] font-semibold tracking-[-0.025em] text-[var(--rchat-ink)]">
                {config.headline}
              </h2>
              <p className="mt-3 text-[13.75px] leading-relaxed text-[var(--rchat-ink-3)]">
                {config.greeting}
              </p>
            </div>
          ) : (
            <ol className="space-y-5 px-6 pt-3 pb-5">
              {messages.map((m) => (
                <li key={m.id} className="rchat-turn">
                  <p className="mb-1 text-[11.5px] font-medium text-[var(--rchat-ink-4)]">
                    {m.role === "user" ? "You" : config.assistantName}
                  </p>
                  <p
                    className={`whitespace-pre-line text-[14px] leading-[1.58] ${
                      m.role === "user"
                        ? "font-medium text-[var(--rchat-ink)]"
                        : "text-[var(--rchat-ink-2)]"
                    }`}
                  >
                    {m.text}
                  </p>
                  {m.role === "bot" && (m.action || (m.followUps && m.followUps.length > 0)) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.action && (
                        <a
                          href={resolveHref(m.action.href)}
                          onClick={(e) => handleCtaClick(e, m.action!.href)}
                          className="rchat-cta"
                        >
                          {m.action.label}
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                      {m.followUps?.map((fu) => (
                        <button
                          key={fu}
                          type="button"
                          onClick={() => submit(fu)}
                          className="rchat-chip"
                        >
                          {fu}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              ))}

              {pending && (
                <li className="rchat-turn">
                  <p className="mb-2 text-[11.5px] font-medium text-[var(--rchat-ink-4)]">
                    {config.assistantName}
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="rchat-run" aria-hidden="true">
                      <i />
                      <b />
                      <i />
                      <b />
                      <i />
                    </span>
                    <span className="text-[12.5px] text-[var(--rchat-ink-3)]">
                      Thinking
                    </span>
                  </div>
                </li>
              )}
            </ol>
          )}
        </div>

        {/* Starter suggestions (only before first message) */}
        {fresh && (
          <div className="px-3 pb-1">
            {config.suggestions.map((s) => (
              <button
                key={s.prompt}
                type="button"
                onClick={() => submit(s.prompt)}
                className="rchat-row group"
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: "var(--rchat-accent)" }}
                  aria-hidden="true"
                />
                <span>{s.prompt}</span>
                <ArrowUpRight
                  className="rchat-row-arrow h-4 w-4"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(draft);
          }}
          className="px-3 pt-1.5 pb-2.5"
        >
          <div className="rchat-composer flex items-center gap-2 rounded-2xl bg-white py-[7px] pr-[7px] pl-4">
            <label htmlFor="rchat-input" className="sr-only">
              Message
            </label>
            <input
              id="rchat-input"
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={config.placeholder ?? "Ask a question…"}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base text-[var(--rchat-ink)] placeholder:text-[var(--rchat-ink-4)] focus:outline-none sm:text-[14px]"
            />
            <button
              type="submit"
              disabled={!draft.trim() || pending}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--rchat-ink)] text-[#fafaf9] transition-opacity hover:opacity-90 disabled:opacity-25"
            >
              <ArrowUp className="h-[17px] w-[17px]" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-[var(--rchat-ink-4)]">
            Simulated AI demo · No data leaves your browser
          </p>
        </form>
      </div>
    </div>
  );
}

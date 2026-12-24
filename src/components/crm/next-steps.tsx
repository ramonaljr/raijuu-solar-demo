"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  CalendarPlus,
  Check,
  Copy,
  Download,
  Loader2,
  Printer,
  RotateCcw,
  Send,
} from "lucide-react";
import { fetchCrmCapabilities, sendGhlMessage } from "./adapters";
import {
  buildGoogleCalendarUrl,
  downloadIcs,
  type CalendarInviteInput,
} from "./funnel/calendar-invite";
import { PillButton } from "./ui";
import { themeVars, type CrmTheme } from "./types";

export interface NextStepsReceipt {
  title: string;
  referenceId?: string;
  summaryLines: { label: string; value: string }[];
  footer?: string;
}

/** Shown after the form is sent: the same steps the CRM's Automations screen lists. */
export function NextSteps({
  steps,
  theme,
  name,
  message,
  basePath,
  recipientEmail,
  recipientPhone,
  calendarInvite,
  receipt,
}: {
  steps: { title: string; detail: string }[];
  theme: CrmTheme;
  name: string;
  message: string;
  basePath?: string;
  recipientEmail?: string;
  recipientPhone?: string;
  calendarInvite?: CalendarInviteInput | null;
  receipt?: NextStepsReceipt | null;
}) {
  const reduced = useReducedMotion();
  const [done, setDone] = useState(0);
  const shown = reduced ? steps.length : done;

  const [messagingReady, setMessagingReady] = useState<{
    sms: boolean;
    email: boolean;
  }>({ sms: false, email: false });
  const [sending, setSending] = useState(false);
  const [sendStatus, setSendStatus] = useState<string | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  useEffect(() => {
    if (reduced || done >= steps.length) return;
    const t = window.setTimeout(() => setDone((n) => n + 1), 700);
    return () => window.clearTimeout(t);
  }, [done, reduced, steps.length]);

  useEffect(() => {
    let active = true;
    void fetchCrmCapabilities(basePath).then((res) => {
      if (!active) return;
      setMessagingReady({
        sms: Boolean(res.capabilities.sms),
        email: Boolean(res.capabilities.email),
      });
    });
    return () => {
      active = false;
    };
  }, [basePath]);

  const canSendLive =
    (messagingReady.sms && Boolean(recipientPhone?.trim())) ||
    (messagingReady.email && Boolean(recipientEmail?.trim()));

  async function handleSendLive() {
    if (sending) return;
    setSending(true);
    setSendStatus(null);
    const channel =
      messagingReady.sms && recipientPhone?.trim() ? "sms" : "email";
    const to = channel === "sms" ? recipientPhone?.trim() : recipientEmail?.trim();
    const res = await sendGhlMessage(
      {
        channel,
        to,
        subject: receipt?.title ?? "Confirmation",
        message,
      },
      basePath,
    );
    setSending(false);
    if (res.delivered) {
      setSendStatus(
        `Sent via ${res.provider || channel.toUpperCase()} to ${to || name}.`,
      );
    } else if (res.simulated) {
      setSendStatus("Sandbox mode — message previewed only.");
    } else {
      setSendStatus(res.error || "Could not send live message.");
    }
  }

  function buildReceiptText(): string {
    if (!receipt) return message;
    const lines = [
      receipt.title,
      receipt.referenceId ? `Reference: ${receipt.referenceId}` : "",
      "",
      ...receipt.summaryLines.map((l) => `${l.label}: ${l.value}`),
      calendarInvite
        ? `\nAppointment: ${calendarInvite.title} (${new Date(calendarInvite.start).toLocaleString("en-US")})`
        : "",
      receipt.footer ? `\n${receipt.footer}` : "",
    ];
    return lines.filter((l, i, arr) => l !== "" || arr[i - 1] !== "").join("\n").trim();
  }

  async function handleCopyReceipt() {
    try {
      await navigator.clipboard.writeText(buildReceiptText());
      setCopiedReceipt(true);
      window.setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      setCopiedReceipt(false);
    }
  }

  function handlePrintReceipt() {
    if (typeof window === "undefined") return;
    const win = window.open("", "_blank", "width=720,height=820");
    if (!win) {
      window.print();
      return;
    }
    const esc = (s: string) =>
      s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const rows = (receipt?.summaryLines ?? [])
      .map(
        (l) =>
          `<tr><th style="text-align:left;padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#4b5563;font-weight:500;">${esc(l.label)}</th><td style="text-align:right;padding:8px 12px;border-bottom:1px solid #e5e7eb;font-weight:600;">${esc(l.value)}</td></tr>`,
      )
      .join("");
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(receipt?.title || "Confirmation Receipt")}</title></head><body style="font-family:system-ui,-apple-system,sans-serif;max-width:620px;margin:40px auto;padding:24px;color:#111827;"><h1 style="margin:0 0 6px;font-size:22px;">${esc(receipt?.title || "Confirmation Receipt")}</h1>${receipt?.referenceId ? `<p style="margin:0 0 20px;color:#6b7280;font-size:13px;">Reference: ${esc(receipt.referenceId)}</p>` : ""}${rows ? `<table style="width:100%;border-collapse:collapse;margin-top:12px;">${rows}</table>` : ""}<div style="margin-top:20px;padding:14px;background:#f3f4f6;border-radius:10px;white-space:pre-line;font-size:14px;line-height:1.5;">${esc(message)}</div>${receipt?.footer ? `<p style="margin-top:18px;font-size:12px;color:#6b7280;">${esc(receipt.footer)}</p>` : ""}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <section
      style={themeVars(theme)}
      className="rounded-[calc(var(--c-r)*1.25)] bg-[var(--c-bg)] p-3 text-left text-[var(--c-ink)] sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-3">
        <h2 className="text-[17px] font-semibold">What happens next</h2>
        <div className="flex flex-wrap items-center gap-2">
          {receipt && (
            <>
              <PillButton onClick={handleCopyReceipt}>
                {copiedReceipt ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copiedReceipt ? "Copied" : "Copy summary"}
              </PillButton>
              <PillButton onClick={handlePrintReceipt}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print receipt
              </PillButton>
            </>
          )}
          <PillButton
            onClick={() => setDone(0)}
            disabled={shown < steps.length || Boolean(reduced)}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Play again
          </PillButton>
        </div>
      </div>

      {calendarInvite && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--c-r)] bg-[var(--c-card)] px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold">Add to your calendar</p>
            <p className="truncate text-[12px] text-[var(--c-muted)]">
              {calendarInvite.title}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PillButton onClick={() => downloadIcs(calendarInvite)}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download .ics
            </PillButton>
            <a
              href={buildGoogleCalendarUrl(calendarInvite)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-2 rounded-[var(--c-p)] bg-[var(--c-dark)] px-3.5 py-2 text-[13px] font-semibold text-[var(--c-dark-ink)] transition-opacity hover:opacity-90"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              Google Calendar
            </a>
          </div>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <ol className="space-y-4 rounded-[var(--c-r)] bg-[var(--c-card)] p-4 sm:p-5">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-colors duration-300 ${i < shown ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)]" : "bg-[var(--c-bg)]"}`}
              >
                {i < shown ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  i + 1
                )}
              </span>
              <div>
                <h3 className="pt-1 text-[14px] font-semibold">{s.title}</h3>
                <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--c-muted)]">
                  {s.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-col rounded-[var(--c-r)] bg-[var(--c-card)] p-4 sm:p-5">
          <h3 className="text-[14px] font-semibold">
            The text {name || "they"} would get
          </h3>
          <motion.p
            initial={false}
            animate={{
              opacity: shown >= 4 ? 1 : 0.35,
              y: shown >= 4 || reduced ? 0 : 8,
            }}
            className="mt-4 whitespace-pre-line break-words rounded-[calc(var(--c-r)*0.8)] bg-[var(--c-a)] p-4 text-[14px] leading-relaxed text-[var(--c-a-ink)]"
          >
            {message}
          </motion.p>
          <div className="mt-auto flex flex-col gap-2 pt-4">
            {canSendLive && (
              <div className="flex flex-wrap items-center gap-2">
                <PillButton onClick={() => void handleSendLive()} disabled={sending}>
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden="true" />
                  )}
                  Send confirmation now
                </PillButton>
                {sendStatus && (
                  <span className="text-[12px] text-[var(--c-muted)]">
                    {sendStatus}
                  </span>
                )}
              </div>
            )}
            <p className="text-[13px] text-[var(--c-muted)]">
              {canSendLive
                ? "Live messaging is connected — send immediately or review in CRM Inbox."
                : "Sandbox preview — connect Resend, Twilio, or GoHighLevel in CRM Connections to send live."}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

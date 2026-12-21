"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, RotateCcw } from "lucide-react";
import { PillButton } from "./ui";
import { themeVars, type CrmTheme } from "./types";

/** Shown after the form is sent: the same steps the CRM's Automations screen lists. */
export function NextSteps({
  steps,
  theme,
  name,
  message,
}: {
  steps: { title: string; detail: string }[];
  theme: CrmTheme;
  name: string;
  message: string;
}) {
  const reduced = useReducedMotion();
  const [done, setDone] = useState(0);
  const shown = reduced ? steps.length : done;

  useEffect(() => {
    if (reduced || done >= steps.length) return;
    const t = window.setTimeout(() => setDone((n) => n + 1), 700);
    return () => window.clearTimeout(t);
  }, [done, reduced, steps.length]);

  return (
    <section
      style={themeVars(theme)}
      className="rounded-[calc(var(--c-r)*1.25)] bg-[var(--c-bg)] p-3 text-left text-[var(--c-ink)] sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-3">
        <h2 className="text-[17px] font-semibold">What happens next</h2>
        <PillButton
          onClick={() => setDone(0)}
          disabled={shown < steps.length || Boolean(reduced)}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Play again
        </PillButton>
      </div>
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
          <p className="mt-auto pt-4 text-[13px] text-[var(--c-muted)]">
            This is a demo, so nothing is really sent.
          </p>
        </div>
      </div>
    </section>
  );
}

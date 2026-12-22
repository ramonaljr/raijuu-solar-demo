"use client";

import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import type { CrmDeal } from "./types";

export const inputClass =
  "min-h-10 w-full rounded-[var(--c-p)] border border-[var(--c-line)] bg-[var(--c-card)] text-[14px] text-[var(--c-ink)] placeholder:text-[var(--c-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--c-ink)] max-sm:text-[16px]";

export function Card({
  title,
  note,
  action,
  className = "",
  children,
}: {
  title?: string;
  note?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      data-crm-card=""
      className={`min-w-0 rounded-[var(--c-r)] bg-[var(--c-card)] p-4 sm:p-5 ${className}`}
    >
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold">
            {title}
            {note && (
              <span className="ml-2 text-[13px] font-normal text-[var(--c-muted)]">
                {note}
              </span>
            )}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PillButton({
  solid,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { solid?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--c-p)] px-4 text-[13px] font-semibold transition-[background-color,color,transform] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c-ink)] disabled:opacity-40 ${
        solid
          ? "bg-[var(--c-dark)] text-[var(--c-dark-ink)] hover:opacity-90"
          : "border border-[var(--c-line)] bg-[var(--c-card)] text-[var(--c-ink)] hover:border-[var(--c-ink)]"
      } ${className}`}
    />
  );
}

const TONES = [
  "bg-[var(--c-a)] text-[var(--c-a-ink)]",
  "bg-[var(--c-dark)] text-[var(--c-dark-ink)]",
  "bg-[var(--c-hi)] text-[var(--c-hi-ink)]",
  "bg-[var(--c-b)] text-[var(--c-b-ink)]",
];

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const tone = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % 4;
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.max(12, size * 0.36) }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${TONES[tone]}`}
    >
      {initials}
    </span>
  );
}

export function CountUp({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const reduced = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (n) => format(n));
  useEffect(() => {
    if (reduced) {
      mv.set(value);
      return;
    }
    const run = animate(mv, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1] });
    return () => run.stop();
  }, [value, reduced, mv]);
  return (
    <>
      <span className="sr-only">{format(value)}</span>
      <motion.span aria-hidden="true">{text}</motion.span>
    </>
  );
}

export function Score({ score }: { score: number }) {
  return (
    <span
      className={`inline-flex items-center rounded-[var(--c-p)] px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
        score >= 85
          ? "bg-[var(--c-a)] text-[var(--c-a-ink)]"
          : "bg-[var(--c-hi)] text-[var(--c-hi-ink)]"
      }`}
    >
      <span className="sr-only">Lead score </span>
      {score}
    </span>
  );
}

export function lastMessage(deal: CrmDeal) {
  return deal.messages[deal.messages.length - 1];
}

/** Waiting on the team when the customer spoke last */
export function needsReply(deal: CrmDeal) {
  return lastMessage(deal)?.role === "in";
}

"use client";

import { motion } from "motion/react";
import { Compass, ShieldCheck, TrendingUp } from "lucide-react";
import { WHY_CHOOSE_CARDS } from "@/lib/solvale-data";

const ICONS = [Compass, TrendingUp, ShieldCheck] as const;

export function WhyChoose() {
  return (
    <section
      id="why"
      aria-labelledby="why-heading"
      className="mt-6 bg-obsidian py-20 text-white sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"
        >
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-white/75">
              <span
                className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                aria-hidden="true"
              />
              Why Solvale
            </div>
            <h2
              id="why-heading"
              className="mt-4 text-[clamp(2.2rem,4.2vw,3.45rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-white"
            >
              Why choose Solvale?
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-white/65">
            Transparent engineering, honest payback models, and zero outsourced
            installation crews.
          </p>
        </motion.div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {WHY_CHOOSE_CARDS.map((card, idx) => {
            const Icon = ICONS[idx] ?? ShieldCheck;
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.14 }}
                transition={{
                  type: "spring",
                  stiffness: 240,
                  damping: 26,
                  delay: idx * 0.08,
                }}
                className="group flex flex-col justify-between rounded-2xl bg-white p-8 text-obsidian transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_56px_-24px_rgba(1,240,145,0.28)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-mint text-obsidian">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-medium text-muted-ink tabular-nums">
                      {card.number}
                    </span>
                  </div>
                  <h3 className="mt-8 text-2xl font-semibold tracking-[-0.025em] text-obsidian">
                    {card.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted-ink">
                    {card.description}
                  </p>
                </div>
                <div className="mt-8 h-px w-full bg-line transition-colors group-hover:bg-mint" />
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

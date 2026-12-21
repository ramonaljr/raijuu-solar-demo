"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ShieldCheck, Zap } from "lucide-react";
import { ScrollcraftSpotlightCard } from "@/components/premium/scrollcraft-primitives";

const EASE = [0.22, 1, 0.36, 1] as const;

const WARRANTY_MATRIX = [
  { label: "Tier-1 Panels", term: "25 yrs", detail: "Output & glass" },
  { label: "Microinverters", term: "25 yrs", detail: "Module-level" },
  { label: "Roof Penetrations", term: "25 yrs", detail: "Leak-free seal" },
  { label: "Basalt LFP Battery", term: "15 yrs", detail: "6,000+ cycles" },
] as const;

export function WhyChoose() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <section
      id="why"
      aria-labelledby="why-heading"
      className="mt-6 bg-obsidian py-20 text-white sm:py-28"
    >
      <style>{`
        @keyframes solvale-wave-flow {
          from { stroke-dashoffset: 60; }
          to { stroke-dashoffset: 0; }
        }
        @media (prefers-reduced-motion: no-preference) {
          .solvale-wave-live {
            animation: solvale-wave-flow 2.2s linear infinite;
          }
        }
      `}</style>
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, ease: EASE }}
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
              Engineered to outlast the grid.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-white/65">
            Four structural advantages separating architectural solar builds
            from commission-driven broker quotes.
          </p>
        </motion.div>

        {/* Asymmetric 12-Column Architectural Bento Grid */}
        <div className="mt-14 grid gap-6 lg:grid-cols-12">
          {/* Card 1 (7 cols) — Sub-20ms Blackout Transfer Waveform */}
          <motion.div
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }
            }
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="lg:col-span-7"
          >
            <ScrollcraftSpotlightCard
              spotlightColor="rgba(1, 240, 145, 0.14)"
              maxTilt={3.5}
              className="group flex h-full flex-col justify-between rounded-2xl border border-white/12 bg-obsidian-elevated p-7 transition-colors hover:border-mint/45 sm:p-9"
            >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-md">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.15em] text-mint">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  Automatic Islanding
                </span>
                <h3 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-[1.75rem]">
                  Sub-20ms seamless blackout transfer
                </h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-white/70">
                  Solid-state switching detects utility faults instantaneously
                  and shifts your home to battery reserve before lights or Wi-Fi
                  even flicker.
                </p>
              </div>
              <div className="rounded-xl border border-mint/25 bg-mint/10 px-4 py-3 text-right">
                <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-white/65">
                  Cutover
                </span>
                <span className="font-mono text-3xl font-semibold tracking-[-0.03em] text-mint tabular-nums">
                  &lt;20<span className="text-base font-medium">ms</span>
                </span>
              </div>
            </div>

            {/* Bespoke Inline SVG Grid-to-Battery Waveform */}
            <div className="mt-8 rounded-xl border border-white/10 bg-obsidian p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                <span className="text-white/50">Utility Grid Drop</span>
                <span className="text-mint">&lt; 20 ms Solid-State Cutover</span>
                <span className="text-white/80">Continuous Home Power</span>
              </div>
              <svg
                viewBox="0 0 640 120"
                className="h-28 w-full"
                role="img"
                aria-label="Waveform showing utility grid dropping to flatline while solid-state transfer switch maintains continuous home power in under 20 milliseconds"
              >
                {/* Reference grid lines */}
                <line x1="0" y1="60" x2="640" y2="60" stroke="rgba(255,255,255,0.08)" strokeDasharray="4 4" />
                <line x1="250" y1="8" x2="250" y2="112" stroke="rgba(1,240,145,0.35)" strokeDasharray="3 4" />
                <line x1="274" y1="8" x2="274" y2="112" stroke="rgba(1,240,145,0.35)" strokeDasharray="3 4" />

                {/* Cutover window highlight */}
                <rect x="250" y="10" width="24" height="100" fill="rgba(1,240,145,0.12)" />

                {/* Grid waveform drops to flatline */}
                <path
                  d="M0 60 Q20 18 40 60 T80 60 T120 60 T160 60 T200 60 T240 60 L250 60 L640 60"
                  fill="none"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="2"
                />

                {/* Continuous Solvale backup waveform */}
                <path
                  d="M0 60 Q20 18 40 60 T80 60 T120 60 T160 60 T200 60 T240 60 T280 60 T320 60 T360 60 T400 60 T440 60 T480 60 T520 60 T560 60 T600 60 T640 60"
                  fill="none"
                  stroke="rgba(1,240,145,0.3)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M0 60 Q20 18 40 60 T80 60 T120 60 T160 60 T200 60 T240 60 T280 60 T320 60 T360 60 T400 60 T440 60 T480 60 T520 60 T560 60 T600 60 T640 60"
                  fill="none"
                  stroke="#01F091"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray="24 36"
                  className="solvale-wave-live"
                />

                {/* Pulse marker at cutover */}
                <circle
                  cx="262"
                  cy="60"
                  r="5"
                  fill="#01F091"
                  className="motion-safe:animate-pulse"
                />
                <text
                  x="262"
                  y="112"
                  textAnchor="middle"
                  fill="#01F091"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  14ms
                </text>
              </svg>
            </div>
            </ScrollcraftSpotlightCard>
          </motion.div>

          {/* Card 2 (5 cols) — Zero Subcontractors / 2-Day Flush Install */}
          <motion.div
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }
            }
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
            className="lg:col-span-5"
          >
            <ScrollcraftSpotlightCard
              spotlightColor="rgba(1, 240, 145, 0.16)"
              maxTilt={4}
              className="flex h-full flex-col justify-between rounded-2xl border border-white/15 bg-forest p-7 text-white transition-colors hover:border-mint/50 sm:p-9"
            >
            <div>
              <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.15em] text-mint">
                In-House NABCEP Crews
              </span>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-white">
                Zero subcontractors.
                <br />
                2-day flush install.
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                Every roof penetration, concealed attic conduit run, and battery
                mount is performed by salaried Solvale technicians.
              </p>
            </div>

            <div className="mt-8 space-y-3">
              <div className="rounded-xl border border-white/15 bg-obsidian/45 p-4">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-mint">
                  Day 01 · On-Site
                </span>
                <p className="mt-1 text-sm font-medium text-white">
                  Concealed conduit &amp; flush matte array
                </p>
                <p className="mt-0.5 text-xs text-white/60">
                  Flashed stainless rafters + attic wiring with zero exterior pipe
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-obsidian/45 p-4">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-mint">
                  Day 02 · Handover
                </span>
                <p className="mt-1 text-sm font-medium text-white">
                  LFP storage &amp; grid commissioning
                </p>
                <p className="mt-0.5 text-xs text-white/60">
                  Live transfer test, app telemetry pairing &amp; full site sweep
                </p>
              </div>
            </div>
            </ScrollcraftSpotlightCard>
          </motion.div>

          {/* Card 3 (5 cols) — Zero Dealer Fees Bar Comparison */}
          <motion.div
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }
            }
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, delay: 0.12, ease: EASE }}
            className="lg:col-span-5"
          >
            <ScrollcraftSpotlightCard
              spotlightColor="rgba(0, 135, 81, 0.11)"
              maxTilt={4}
              className="flex h-full flex-col justify-between rounded-2xl bg-white p-7 text-obsidian sm:p-9"
            >
            <div>
              <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.15em] text-mint-deep">
                Direct Pricing
              </span>
              <h3 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-obsidian">
                Zero dealer fees. Transparent ROI.
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-ink">
                No hidden loan markups or surprise annual escalators baked into
                your quote—just direct hardware and labor pricing.
              </p>
            </div>

            <div className="mt-8 space-y-5">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-muted-ink">
                  <span>Typical Solar Broker</span>
                  <span className="font-mono font-semibold text-obsidian tabular-nums">
                    28% hidden fee
                  </span>
                </div>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-surface">
                  <motion.div
                    initial={prefersReducedMotion ? { width: "78%" } : { width: "0%" }}
                    whileInView={{ width: "78%" }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.75, ease: EASE }}
                    className="h-full rounded-full bg-neutral-400"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-obsidian">
                  <span>Solvale Direct</span>
                  <span className="font-mono font-semibold text-mint-deep tabular-nums">
                    0% dealer markup
                  </span>
                </div>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-surface">
                  <motion.div
                    initial={prefersReducedMotion ? { width: "12%" } : { width: "0%" }}
                    whileInView={{ width: "12%" }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.75, delay: 0.12, ease: EASE }}
                    className="h-full rounded-full bg-mint"
                  />
                </div>
              </div>
            </div>
            </ScrollcraftSpotlightCard>
          </motion.div>

          {/* Card 4 (7 cols) — 25-Year Bumper-to-Bumper Matrix */}
          <motion.div
            initial={
              prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24 }
            }
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, delay: 0.16, ease: EASE }}
            className="lg:col-span-7"
          >
            <ScrollcraftSpotlightCard
              spotlightColor="rgba(0, 135, 81, 0.11)"
              maxTilt={3.5}
              className="flex h-full flex-col justify-between rounded-2xl bg-white p-7 text-obsidian sm:p-9"
            >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.15em] text-mint-deep">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Single-Point Accountability
                </span>
                <h3 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-obsidian">
                  25-year bumper-to-bumper coverage
                </h3>
              </div>
              <span className="rounded-full bg-obsidian px-3.5 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-mint">
                Transferable to New Owner
              </span>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {WARRANTY_MATRIX.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl border border-line bg-canvas px-4 py-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mint text-obsidian">
                      <Check
                        className="h-4 w-4"
                        strokeWidth={2.6}
                        aria-hidden="true"
                      />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-obsidian">
                        {item.label}
                      </p>
                      <p className="text-xs text-muted-ink">{item.detail}</p>
                    </div>
                  </div>
                  <span className="font-mono text-base font-semibold text-mint-deep tabular-nums">
                    {item.term}
                  </span>
                </div>
              ))}
            </div>
            </ScrollcraftSpotlightCard>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

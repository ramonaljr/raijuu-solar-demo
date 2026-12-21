"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { HARDWARE_SPECS, MEDIA } from "@/lib/solvale-data";

export function HardwareShowcase() {
  const [activeId, setActiveId] = useState<string>(HARDWARE_SPECS[1].id);

  return (
    <section
      id="hardware"
      aria-labelledby="hardware-heading"
      className="relative bg-limestone py-20 text-ink sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-14">
          {/* Left: Monolithic Basalt Battery Visual */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <div className="group relative overflow-hidden rounded-[28px] border border-stone-border bg-[#202427] shadow-[0_28px_70px_-34px_rgba(18,22,25,0.4)]">
              <img
                src={MEDIA.BATTERY_IMAGE}
                alt="Solvale basalt-finished wall-mounted LFP home battery unit with warm amber status indicator against architectural concrete"
                className="aspect-[4/3] w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03] lg:aspect-[5/4]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-basalt/80 via-basalt/30 to-transparent"
              />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 text-limestone">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-solar-amber-soft">
                    Wall Architecture
                  </span>
                  <p className="mt-1 text-sm font-medium">
                    Solvale Basalt Reserve · 15 kWh Stackable
                  </p>
                </div>
                <span className="rounded-full border border-white/20 bg-basalt/65 px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] backdrop-blur-md tabular-nums">
                  IP65 · Silent
                </span>
              </div>
            </div>
          </motion.div>

          {/* Right: Editorial Spec Ledger */}
          <div className="lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-4 inline-flex items-center gap-3">
                <span className="h-px w-8 bg-solar-amber-deep" aria-hidden="true" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-solar-amber-deep">
                  Hardware Craft
                </span>
              </div>
              <h2
                id="hardware-heading"
                className="font-serif text-[clamp(2.35rem,4.3vw,3.65rem)] font-normal leading-[1.03] tracking-[-0.025em] text-basalt"
              >
                Engineered like{" "}
                <em className="italic text-solar-amber-deep">architectural</em>{" "}
                millwork.
              </h2>
              <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-muted-ink">
                No exposed conduit sweeps, silver panel frames, or humming
                utility boxes. Every component is finished in matte basalt,
                concealed aluminum, and low-glare glass.
              </p>
            </motion.div>

            <div className="mt-9 divide-y divide-stone-border border-y border-stone-border">
              {HARDWARE_SPECS.map((spec, idx) => {
                const isActive = activeId === spec.id;
                return (
                  <motion.button
                    key={spec.id}
                    type="button"
                    onClick={() => setActiveId(spec.id)}
                    onMouseEnter={() => setActiveId(spec.id)}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{
                      duration: 0.5,
                      delay: idx * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`group flex w-full flex-col gap-2 rounded-xl px-4 py-5 text-left transition-colors ${
                      isActive ? "bg-warm-stone/75" : "hover:bg-warm-stone/40"
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-solar-amber-deep">
                          {spec.label}
                        </span>
                        <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-basalt">
                          {spec.title}
                        </h3>
                      </div>
                      <span className="font-mono text-xs font-medium text-basalt tabular-nums">
                        {spec.value}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-muted-ink">
                      {spec.detail}
                    </p>

                    <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-ink/80">
                      Coverage: {spec.warranty}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

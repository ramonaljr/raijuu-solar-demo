"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { SERVICES_SOLVANCE } from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

export function ServicesForest() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="mx-3 overflow-hidden rounded-2xl bg-forest py-20 text-white sm:mx-5 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-6 sm:px-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.14 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"
        >
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">
              <span
                className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                aria-hidden="true"
              />
              Our Services
            </div>
            <h2
              id="services-heading"
              className="mt-4 text-[clamp(2.2rem,4.2vw,3.45rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-white"
            >
              We bring renewable energy to every space
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-white/70">
            End-to-end solar generation, basalt LFP battery storage, and
            solar-aware EV charging delivered by one in-house team.
          </p>
        </motion.div>

        <div className="mt-16 space-y-20 sm:mt-20 sm:space-y-24">
          {SERVICES_SOLVANCE.map((service, index) => {
            const imageFirst = index % 2 === 0;
            return (
              <div
                key={service.id}
                className="grid items-center gap-10 border-t border-white/12 pt-12 lg:grid-cols-12 lg:gap-14"
              >
                {/* Media Column with Scroll-Triggered Clip-Path Wipe */}
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : {
                          opacity: 0.2,
                          clipPath: "inset(6% 0% 6% 0% round 16px)",
                        }
                  }
                  whileInView={{
                    opacity: 1,
                    clipPath: "inset(0% 0% 0% 0% round 16px)",
                  }}
                  viewport={{ once: true, amount: 0.14 }}
                  transition={{ duration: 0.78, ease: EASE }}
                  className={`overflow-hidden rounded-2xl border border-white/12 bg-obsidian lg:col-span-6 ${
                    imageFirst ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <motion.img
                    src={service.image}
                    alt={service.imageAlt}
                    initial={
                      prefersReducedMotion ? { scale: 1 } : { scale: 1.07 }
                    }
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true, amount: 0.14 }}
                    transition={{ duration: 0.9, ease: EASE }}
                    className="aspect-[16/11] w-full object-cover"
                  />
                </motion.div>

                {/* Copy Column */}
                <div
                  className={`lg:col-span-6 ${
                    imageFirst ? "lg:order-2 lg:pl-4" : "lg:order-1 lg:pr-4"
                  }`}
                >
                  <span className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-mint">
                    0{index + 1} · Core Capability
                  </span>
                  <h3 className="mt-3 text-[clamp(1.8rem,3vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
                    {service.title}
                  </h3>
                  <p className="mt-4 max-w-lg text-[15.5px] leading-[1.65] text-white/75">
                    {service.description}
                  </p>

                  <ul className="mt-7 space-y-3">
                    {service.bullets.map((bullet, bIdx) => (
                      <motion.li
                        key={bullet}
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, amount: 0.2 }}
                        transition={{
                          duration: 0.45,
                          delay: bIdx * 0.055,
                          ease: EASE,
                        }}
                        className="flex items-start gap-3 text-[15px] text-white/90"
                      >
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-mint"
                          strokeWidth={2.6}
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </motion.li>
                    ))}
                  </ul>

                  <motion.div
                    whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                    className="mt-8 inline-block"
                  >
                    <Link
                      href="/funnel"
                      className="group inline-flex items-center gap-2.5 rounded-[4px] bg-white px-6 py-3.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint"
                    >
                      <span>Start a project</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </motion.div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

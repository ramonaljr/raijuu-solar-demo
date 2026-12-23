"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { PROCESS_STEPS, SERVICES_SOLVANCE } from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

export function ServicesForest() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;

  const panTrackRef = useRef<HTMLDivElement | null>(null);
  const panStageRef = useRef<HTMLDivElement | null>(null);
  const panRailRef = useRef<HTMLDivElement | null>(null);
  const [maxTravel, setMaxTravel] = useState(0);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const enableHorizontalPan = mounted && isDesktop && !prefersReducedMotion;

  // How far the rail has to move for its last card to be fully in view. The rail starts
  // indented from the stage's left edge, so that indent (offsetLeft) is part of the trip.
  useEffect(() => {
    if (!enableHorizontalPan) {
      setMaxTravel(0);
      return;
    }
    const stage = panStageRef.current;
    const rail = panRailRef.current;
    if (!stage || !rail) return;

    const measure = () => {
      const overflow = Math.max(0, rail.offsetLeft + rail.offsetWidth - stage.clientWidth);
      setMaxTravel(overflow);
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    ro.observe(rail);
    return () => ro.disconnect();
  }, [enableHorizontalPan]);

  const { scrollYProgress: panProgress } = useScroll({
    target: panTrackRef,
    offset: ["start start", "end end"],
  });

  // The last card holds still for the final stretch, so there is time to read it.
  const railX = useTransform(panProgress, [0.05, 0.86], [0, -maxTravel]);
  const conduitScaleX = useTransform(panProgress, [0, 0.86], [0.08, 1]);

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="mx-3 rounded-2xl bg-forest py-20 text-white sm:mx-5 sm:py-28"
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
            <div className="inline-flex items-center gap-2.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-white/80">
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
              Three systems. One unified grid.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-white/72">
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
                  className={`relative overflow-hidden rounded-2xl border border-white/15 bg-obsidian lg:col-span-6 ${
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

                  {/* Subtle Obsidian Glass Hardware Spec Overlay */}
                  <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-obsidian/75 px-4 py-3 backdrop-blur-md">
                    <div className="flex items-center gap-2 font-mono text-[12px] font-medium uppercase tracking-[0.12em] text-white/95">
                      <span
                        className="h-2 w-2 rounded-[2px] bg-mint"
                        aria-hidden="true"
                      />
                      {service.specBadge}
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[12px] tabular-nums">
                      <span className="text-white/55">
                        {service.metricLabel}
                      </span>
                      <span className="font-semibold text-mint">
                        {service.metricValue}
                      </span>
                    </div>
                  </div>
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
                      className="group inline-flex items-center gap-3 rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
                    >
                      <span>Start a project</span>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                        <ArrowRight
                          className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </Link>
                  </motion.div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Act 3b: Turnkey Delivery — Scrollcraft Horizontal Pan Rail (Desktop) / Responsive Grid (Mobile & Reduced Motion) */}
      <div
        ref={panTrackRef}
        className={
          enableHorizontalPan
            ? "relative mt-20 h-[240svh] border-t border-white/15 sm:mt-24"
            : "mt-20 border-t border-white/15 pt-16 sm:mt-24"
        }
      >
        <div
          ref={panStageRef}
          className={
            enableHorizontalPan
              ? "sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden"
              : "mx-auto max-w-7xl px-6 sm:px-10"
          }
        >
          <div
            className={
              enableHorizontalPan
                ? "mx-auto w-full max-w-7xl px-6 sm:px-10"
                : ""
            }
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="inline-flex items-center gap-2.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-white/75">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                    aria-hidden="true"
                  />
                  Turnkey Delivery
                </div>
                <h3 className="mt-3 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-white">
                  From roof audit to energized PTO in 4 steps
                </h3>
              </div>
              <span className="font-mono text-xs uppercase tracking-[0.14em] text-mint">
                Typical timeline: 4–6 weeks
              </span>
            </div>

            {/* Mint Progress Conduit */}
            <div className="mt-7 h-px w-full overflow-hidden bg-white/15">
              <motion.div
                style={
                  enableHorizontalPan
                    ? { scaleX: conduitScaleX, transformOrigin: "left" }
                    : { scaleX: 1, transformOrigin: "left" }
                }
                className="h-full bg-mint"
              />
            </div>
          </div>

          {enableHorizontalPan ? (
            <div className="mt-10 pl-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))]">
              <motion.div
                ref={panRailRef}
                data-pan-rail="true"
                style={{ x: railX }}
                className="flex w-max gap-6 pr-16 will-change-transform"
              >
                {PROCESS_STEPS.map((phase) => (
                  <article
                    key={phase.step}
                    className="flex w-[400px] shrink-0 flex-col justify-between rounded-2xl border border-white/15 bg-forest-elevated/80 p-8 backdrop-blur-sm transition-colors hover:border-mint/50 xl:w-[440px]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-mint/45 bg-obsidian font-mono text-xs font-semibold text-mint tabular-nums">
                          {phase.step}
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 font-mono text-[12px] font-medium uppercase tracking-[0.12em] text-white/85">
                          {phase.duration}
                        </span>
                      </div>
                      <h4 className="mt-6 text-2xl font-semibold leading-snug tracking-[-0.02em] text-white">
                        {phase.title}
                      </h4>
                      <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                        {phase.description}
                      </p>
                    </div>

                    <div className="mt-8 border-t border-white/12 pt-4">
                      <span className="block font-mono text-[12px] uppercase tracking-[0.14em] text-white/45">
                        Deliverable
                      </span>
                      <span className="mt-1 block text-sm font-medium text-mint">
                        {phase.deliverable}
                      </span>
                    </div>
                  </article>
                ))}

                {/* 5th Closing Resolution Card Guaranteeing Positive Pan Overflow */}
                <article className="flex w-[360px] shrink-0 flex-col justify-between rounded-2xl border border-mint/45 bg-obsidian p-8 text-white shadow-[0_24px_56px_-22px_rgba(1,240,145,0.28)]">
                  <div>
                    <span className="inline-flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.15em] text-mint">
                      <span
                        className="h-2 w-2 rounded-[2px] bg-mint"
                        aria-hidden="true"
                      />
                      Energized &amp; Protected
                    </span>
                    <h4 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.03em] text-white">
                      Live in 4–6 Weeks.
                    </h4>
                    <p className="mt-3 text-sm leading-relaxed text-white/70">
                      Zero subcontractors, single-point warranty coverage, and
                      real-time mobile telemetry from day one.
                    </p>
                  </div>

                  <Link
                    href="/funnel"
                    className="group mt-8 inline-flex w-full items-center justify-between rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
                  >
                    <span>Launch Funnel + CRM</span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </article>
              </motion.div>
            </div>
          ) : (
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESS_STEPS.map((phase, idx) => (
                <motion.div
                  key={phase.step}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1, y: 0 }
                      : { opacity: 0, y: 20 }
                  }
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.55,
                    delay: idx * 0.08,
                    ease: EASE,
                  }}
                  className="relative flex flex-col justify-between rounded-xl border border-white/15 bg-forest-elevated/70 p-6 backdrop-blur-sm transition-colors hover:border-mint/45"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-mint/40 bg-obsidian font-mono text-xs font-semibold text-mint tabular-nums">
                        {phase.step}
                      </span>
                      <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 font-mono text-[12px] font-medium uppercase tracking-[0.12em] text-white/85">
                        {phase.duration}
                      </span>
                    </div>
                    <h4 className="mt-5 text-lg font-semibold leading-snug tracking-[-0.02em] text-white">
                      {phase.title}
                    </h4>
                    <p className="mt-2.5 text-sm leading-relaxed text-white/70">
                      {phase.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-white/12 pt-4">
                    <span className="block font-mono text-[12px] uppercase tracking-[0.14em] text-white/45">
                      Deliverable
                    </span>
                    <span className="mt-1 block text-xs font-medium text-mint">
                      {phase.deliverable}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

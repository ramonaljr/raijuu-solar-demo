"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowRight } from "lucide-react";
import { MEDIA, PARTNER_LOGOS } from "@/lib/solvale-data";
import {
  ScrollcraftMagnet,
  useScrubVideo,
} from "@/components/premium/scrollcraft-primitives";

const EASE = [0.22, 1, 0.36, 1] as const;

export function HeroScrub() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const heroTrackRef = useRef<HTMLDivElement | null>(null);
  const scrubVideoRef = useRef<HTMLVideoElement | null>(null);
  const progressRef = useRef(0);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const enablePinnedScrub = mounted && isDesktop && !prefersReducedMotion;

  const { scrollYProgress } = useScroll({
    target: heroTrackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    progressRef.current = latest;
  });

  const { hasPaintedFrame } = useScrubVideo(
    scrubVideoRef,
    MEDIA.STOCK_AERIAL_SCRUB_VIDEO,
    progressRef,
    enablePinnedScrub
  );

  // Plane 1: Background Scrub Media push-in
  const mediaScale = useTransform(scrollYProgress, [0, 1], [1, 1.11]);
  const mediaY = useTransform(scrollYProgress, [0, 1], [0, 36]);

  // Plane 2: Atmospheric Emerald Solar Sweep & Architectural Grid
  const sweepX = useTransform(scrollYProgress, [0, 1], [-30, 52]);
  const sweepY = useTransform(scrollYProgress, [0, 1], [20, -40]);
  const sweepOpacity = useTransform(scrollYProgress, [0, 0.5, 1], [0.55, 0.9, 0.7]);

  // Plane 3: Beat 1 (Greet form — 100% opaque at p = 0)
  const beat1Opacity = useTransform(scrollYProgress, [0, 0.36, 0.56], [1, 1, 0]);
  const beat1Y = useTransform(scrollYProgress, [0, 0.36, 0.56], [0, 0, -32]);

  // Plane 3: Beat 2 (Telemetry reveal — desktop pinned only)
  const beat2Opacity = useTransform(
    scrollYProgress,
    [0, 0.5, 0.68, 1],
    [0, 0, 1, 1]
  );
  const beat2Y = useTransform(scrollYProgress, [0, 0.5, 0.68, 1], [28, 28, 0, 0]);

  // Subtle frame-exit settle releasing into partner marquee
  const cardScale = useTransform(scrollYProgress, [0, 0.82, 1], [1, 1, 0.975]);

  return (
    <div className="bg-canvas pt-3 sm:pt-4">
      {/* Act 1: Scrollcraft Pinned Scrub Hero (Desktop) / Single-Screen Hero (Mobile & Reduced Motion) */}
      <div
        ref={heroTrackRef}
        className={enablePinnedScrub ? "relative lg:h-[210svh]" : "relative"}
      >
        <div
          className={
            enablePinnedScrub
              ? "lg:sticky lg:top-0 lg:flex lg:h-[100svh] lg:flex-col lg:justify-center lg:py-4"
              : ""
          }
        >
          <motion.section
            id="top"
            aria-label="Solvale Solar hero"
            style={enablePinnedScrub ? { scale: cardScale } : undefined}
            className="relative mx-3 flex min-h-[84svh] flex-col justify-end overflow-hidden rounded-2xl bg-obsidian text-white sm:mx-5 lg:min-h-[calc(100svh-2rem)]"
          >
            {/* Plane 1: Background Scrub Video (Desktop) / Ambient Video (Mobile) */}
            <motion.div
              aria-hidden="true"
              style={
                enablePinnedScrub
                  ? { scale: mediaScale, y: mediaY }
                  : undefined
              }
              className="pointer-events-none absolute inset-0 origin-center will-change-transform"
            >
              <img
                src={MEDIA.STOCK_AERIAL_POSTER}
                alt=""
                className="h-full w-full object-cover object-center"
                fetchPriority="high"
              />

              {/* Desktop Scrollcraft Dense-GOP Blob Scrub Video */}
              {enablePinnedScrub && (
                <video
                  ref={scrubVideoRef}
                  muted
                  playsInline
                  preload="auto"
                  disablePictureInPicture
                  className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${
                    hasPaintedFrame ? "opacity-100" : "opacity-0"
                  }`}
                />
              )}

              {/* Mobile Non-Reduced-Motion Lightweight Ambient Video */}
              {mounted && !isDesktop && !prefersReducedMotion && (
                <video
                  src={MEDIA.STOCK_AERIAL_VIDEO}
                  poster={MEDIA.STOCK_AERIAL_POSTER}
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  disablePictureInPicture
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
              )}
            </motion.div>

            {/* Strong Solvance Obsidian Readability Scrim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(5,5,5,0.34) 0%, rgba(5,5,5,0.44) 42%, rgba(5,5,5,0.92) 78%, rgba(5,5,5,1) 100%)",
              }}
            />

            {/* Plane 2: Atmospheric Solar Emerald Sweep & Subtle Architectural Grid */}
            <motion.div
              aria-hidden="true"
              style={
                enablePinnedScrub
                  ? { x: sweepX, y: sweepY, opacity: sweepOpacity }
                  : { opacity: 0.6 }
              }
              className="pointer-events-none absolute inset-0"
            >
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(52% 62% at 22% 84%, rgba(1,240,145,0.22) 0%, rgba(5,5,5,0) 70%), radial-gradient(38% 45% at 78% 24%, rgba(1,240,145,0.12) 0%, rgba(5,5,5,0) 72%)",
                }}
              />
              <div
                className="absolute inset-0 opacity-[0.08]"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)",
                  backgroundSize: "96px 96px",
                }}
              />
            </motion.div>

            {/* Subtle Live Status Pill */}
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
              className="absolute right-6 top-24 z-10 hidden items-center gap-2 rounded-full border border-white/15 bg-obsidian/55 px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/90 backdrop-blur-md md:inline-flex"
            >
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-mint opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
              </span>
              Live · 9.4 MW Active
            </motion.div>

            {/* Plane 3, Beat 1: Opening Headline & Magnetic Primary CTA (100% opaque at p = 0) */}
            <motion.div
              style={
                enablePinnedScrub
                  ? { opacity: beat1Opacity, y: beat1Y }
                  : undefined
              }
              className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-16 pt-36 sm:px-10 sm:pb-20 lg:pb-20"
            >
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.05, ease: EASE }}
                className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-white/85"
              >
                <span
                  className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                  aria-hidden="true"
                />
                Empowering Clean Energy Since 2018
              </motion.div>

              <h1 className="mt-5 max-w-4xl text-[clamp(2.75rem,6vw,5.15rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-white">
                <span className="block overflow-hidden pb-1">
                  <motion.span
                    className="block"
                    initial={{ y: "110%" }}
                    animate={{ y: "0%" }}
                    transition={{ duration: 0.78, delay: 0.12, ease: EASE }}
                  >
                    Switch to <span className="text-mint">Solar</span>
                  </motion.span>
                </span>
                <span className="block overflow-hidden pb-1">
                  <motion.span
                    className="block"
                    initial={{ y: "110%" }}
                    animate={{ y: "0%" }}
                    transition={{ duration: 0.8, delay: 0.22, ease: EASE }}
                  >
                    &amp; enjoy energy independence
                  </motion.span>
                </span>
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.34, ease: EASE }}
                className="mt-5 max-w-xl text-[16px] leading-[1.6] text-white/78 sm:text-[18px]"
              >
                Reliable solar arrays, whole-home battery backup, and smart EV
                charging built to cut utility bills and keep your power steady
                year-round.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.44, ease: EASE }}
                className="mt-8 flex flex-wrap items-center gap-3.5"
              >
                <ScrollcraftMagnet>
                  <Link
                    href="/funnel"
                    className="group inline-flex items-center gap-3 rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12.5px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
                  >
                    <span>Start a project</span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </ScrollcraftMagnet>

                <a
                  href="#savings"
                  className="inline-flex h-12 items-center rounded-[4px] bg-white px-6 text-[12.5px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-surface"
                >
                  Estimate savings
                </a>
              </motion.div>

              {/* Avatar Social-Proof Strip */}
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <div className="flex -space-x-2.5">
                  {[
                    { src: MEDIA.AVATAR_1, alt: "Homeowner portrait" },
                    { src: MEDIA.AVATAR_2, alt: "Homeowner portrait" },
                    { src: MEDIA.AVATAR_3, alt: "Homeowner portrait" },
                  ].map((avatar, idx) => (
                    <motion.img
                      key={avatar.src}
                      src={avatar.src}
                      alt={avatar.alt}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 1, scale: 1 }
                          : { opacity: 0, scale: 0.7 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 320,
                        damping: 22,
                        delay: 0.56 + idx * 0.08,
                      }}
                      className="h-9 w-9 rounded-full border-2 border-obsidian object-cover"
                    />
                  ))}
                </div>
                <p className="text-sm font-medium text-white/80">
                  Trusted by{" "}
                  <span className="font-mono text-white tabular-nums">640+</span>{" "}
                  homes &amp; commercial roofs
                </p>
              </div>
            </motion.div>

            {/* Plane 3, Beat 2: Architectural Telemetry Reveal (Desktop Pinned Only) */}
            {enablePinnedScrub && (
              <motion.div
                style={{ opacity: beat2Opacity, y: beat2Y }}
                className="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto hidden w-full max-w-7xl px-10 pb-16 lg:block"
              >
                <div className="pointer-events-auto grid items-end gap-8 rounded-2xl border border-white/15 bg-obsidian/78 p-8 backdrop-blur-xl lg:grid-cols-12">
                  <div className="lg:col-span-6">
                    <div className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-mint">
                      <span
                        className="h-2 w-2 rounded-[2px] bg-mint"
                        aria-hidden="true"
                      />
                      System Architecture
                    </div>
                    <h2 className="mt-3 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-white xl:text-4xl">
                      Built for Austin peaks &amp; midnight outages
                    </h2>
                    <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
                      Every Solvale system integrates flush rooftop generation,
                      silent cobalt-free LFP storage, and automatic grid
                      islanding engineered by one in-house team.
                    </p>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        {
                          label: "Array Spec",
                          value: "9.6 kW",
                          sub: "Flush matte N-type",
                        },
                        {
                          label: "Storage",
                          value: "15 kWh",
                          sub: "Basalt LFP stack",
                        },
                        {
                          label: "Cutover",
                          value: "< 20 ms",
                          sub: "Auto islanding",
                        },
                      ].map((spec) => (
                        <div
                          key={spec.label}
                          className="rounded-xl border border-white/12 bg-white/[0.04] p-4"
                        >
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-white/55">
                            {spec.label}
                          </span>
                          <span className="mt-1.5 block font-mono text-xl font-semibold text-mint tabular-nums">
                            {spec.value}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-white/65">
                            {spec.sub}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 flex justify-end">
                      <a
                        href="#energy-flow"
                        className="inline-flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.1em] text-mint transition-colors hover:text-white"
                      >
                        <span>Explore 24h energy flow</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.section>
        </div>
      </div>

      {/* Partner Logo Marquee Strip */}
      <div className="overflow-hidden border-b border-line bg-canvas py-6">
        <div className="solvance-marquee-track items-center gap-14 whitespace-nowrap text-ink/35">
          {[...PARTNER_LOGOS, ...PARTNER_LOGOS, ...PARTNER_LOGOS].map(
            (logo, idx) => (
              <span
                key={`${logo}-${idx}`}
                className="font-mono text-xs font-semibold tracking-[0.26em] uppercase"
              >
                {logo}
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}

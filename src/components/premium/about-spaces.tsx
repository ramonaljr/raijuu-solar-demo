"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowRight } from "lucide-react";
import { MEDIA, SPACES_TABS } from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

function AnimatedMetric({
  target,
  decimals = 0,
  prefix = "",
  suffix = "",
  reduceMotion,
}: {
  target: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  reduceMotion: boolean;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const startedRef = useRef(false);
  const finalText = `${prefix}${decimals > 0 ? target.toFixed(decimals) : Math.round(target).toLocaleString("en-US")}${suffix}`;
  const [text, setText] = useState(finalText);

  useEffect(() => {
    const node = ref.current;
    if (!node || reduceMotion || startedRef.current) {
      setText(finalText);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || startedRef.current) return;
        startedRef.current = true;
        observer.disconnect();
        const start = performance.now();
        const duration = 900;
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          const current = target * eased;
          const formatted =
            decimals > 0
              ? current.toFixed(decimals)
              : Math.round(current).toLocaleString("en-US");
          setText(`${prefix}${formatted}${suffix}`);
          if (progress < 1) {
            requestAnimationFrame(tick);
          } else {
            setText(finalText);
          }
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.35 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [target, decimals, prefix, suffix, reduceMotion, finalText]);

  return <span ref={ref}>{text}</span>;
}

export function AboutSpaces() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const aboutRef = useRef<HTMLElement | null>(null);
  const spacesMediaRef = useRef<HTMLDivElement | null>(null);
  const [activeSpaceId, setActiveSpaceId] = useState<string>(SPACES_TABS[0].id);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Act 2a: Opposing 3-Plane Scroll Parallax on #about collage
  const { scrollYProgress } = useScroll({
    target: aboutRef,
    offset: ["start end", "end start"],
  });
  const leftColY = useTransform(scrollYProgress, [0, 1], [18, -18]);
  const rightColY = useTransform(scrollYProgress, [0, 1], [-18, 18]);
  const badgeY = useTransform(scrollYProgress, [0, 1], [22, -26]);

  // Act 2b: Continuous Scroll-Linked Clip-Path Reveal Wipe on #spaces showcase frame
  const { scrollYProgress: spacesProgress } = useScroll({
    target: spacesMediaRef,
    offset: ["start end", "center center"],
  });
  const spacesClipPath = useTransform(
    spacesProgress,
    [0, 0.85],
    [
      "inset(6% 3% 6% 3% round 24px)",
      "inset(0% 0% 0% 0% round 16px)",
    ]
  );
  const spacesScale = useTransform(spacesProgress, [0, 0.85], [1.06, 1]);

  const activeSpace =
    SPACES_TABS.find((t) => t.id === activeSpaceId) ?? SPACES_TABS[0];

  return (
    <div className="bg-canvas text-ink">
      {/* 1. #about — Clean Energy for Homes & Businesses */}
      <section
        ref={aboutRef}
        id="about"
        aria-labelledby="about-heading"
        className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28 lg:px-10"
      >
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Staggered 2-Photo Collage with Opposing Scroll Parallax */}
          <div className="relative grid grid-cols-12 gap-4 lg:col-span-6">
            <motion.div
              style={prefersReducedMotion ? undefined : { y: leftColY }}
              className="col-span-7 overflow-hidden rounded-2xl border border-line bg-surface"
            >
              <img
                src={MEDIA.HERO_POSTER}
                alt="Contemporary home with matte-black rooftop solar array"
                className="aspect-[4/5] w-full object-cover object-right"
              />
            </motion.div>
            <motion.div
              style={prefersReducedMotion ? undefined : { y: rightColY }}
              className="col-span-5 mt-12 overflow-hidden rounded-2xl border border-line bg-surface"
            >
              <img
                src={MEDIA.INSTALLER_ROOF}
                alt="Solar technician installing matte-black roof module"
                className="aspect-[4/5] w-full object-cover"
              />
            </motion.div>

            {/* Floating Live Metric Badge */}
            <motion.div
              style={prefersReducedMotion ? undefined : { y: badgeY }}
              className="absolute bottom-6 left-6 rounded-xl border border-white/15 bg-obsidian px-5 py-4 text-white shadow-[0_24px_54px_-20px_rgba(0,0,0,0.48)] sm:left-10"
            >
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.16em] text-white/60">
                <span className="h-2 w-2 rounded-[2px] bg-mint" aria-hidden="true" />
                Avg. Bill Offset
              </div>
              <p className="mt-1 font-mono text-3xl font-semibold tracking-[-0.03em] text-mint tabular-nums">
                <AnimatedMetric target={91} suffix="%" reduceMotion={prefersReducedMotion} />
              </p>
            </motion.div>
          </div>

          {/* Right Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.65, ease: EASE }}
            className="lg:col-span-6 lg:pl-4"
          >
            <div className="inline-flex items-center gap-2.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-ink/75">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-mint" aria-hidden="true" />
              About Solvale
            </div>
            <h2
              id="about-heading"
              className="mt-4 text-[clamp(2.2rem,4.2vw,3.45rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              Clean Energy for Homes &amp; Businesses
            </h2>
            <p className="mt-5 max-w-xl text-[16px] leading-[1.65] text-muted-ink">
              Our mission is simple: help homeowners and commercial operators
              cut energy costs, lock in predictable power rates, and run
              silently through outages with hardware that respects your
              architecture.
            </p>

            <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-line py-6">
              <div>
                <dt className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted-ink">
                  Installed
                </dt>
                <dd className="mt-1 font-mono text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
                  <AnimatedMetric target={640} suffix="+" reduceMotion={prefersReducedMotion} />
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted-ink">
                  Capacity
                </dt>
                <dd className="mt-1 font-mono text-2xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
                  <AnimatedMetric target={9.4} decimals={1} suffix=" MW" reduceMotion={prefersReducedMotion} />
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[12px] uppercase tracking-[0.14em] text-muted-ink">
                  Coverage
                </dt>
                <dd className="mt-1 font-mono text-2xl font-semibold tracking-[-0.02em] text-mint-deep tabular-nums">
                  <AnimatedMetric target={25} suffix=" yrs" reduceMotion={prefersReducedMotion} />
                </dd>
              </div>
            </dl>

            <div className="mt-8">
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
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. #spaces — What We Power Interactive Showcase with Continuous Clip-Path Wipe */}
      <section
        id="spaces"
        aria-labelledby="spaces-heading"
        className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 sm:pb-28 lg:px-10"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-ink/75">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-mint" aria-hidden="true" />
              What We Power
            </div>
            <h2
              id="spaces-heading"
              className="mt-4 text-[clamp(2.2rem,4.2vw,3.45rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              Engineered for every roof &amp; fleet
            </h2>
          </div>

          {/* Spring layoutId Tabs */}
          <div
            role="tablist"
            aria-label="Property types powered by Solvale"
            className="inline-flex self-start rounded-lg border border-line bg-surface p-1 lg:self-auto"
          >
            {SPACES_TABS.map((tab) => {
              const isActive = tab.id === activeSpace.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveSpaceId(tab.id)}
                  className={`relative rounded-[6px] px-4 py-2 text-xs font-semibold tracking-[-0.01em] transition-colors whitespace-nowrap sm:text-sm ${
                    isActive ? "text-obsidian" : "text-muted-ink hover:text-ink"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="spaces-active-tab"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-[6px] bg-mint shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Continuous Scroll-Linked Clip-Path Wipe Wrapper */}
        <motion.div
          ref={spacesMediaRef}
          style={prefersReducedMotion ? undefined : { clipPath: spacesClipPath }}
          className="relative mt-10 overflow-hidden rounded-2xl border border-line bg-obsidian will-change-[clip-path]"
        >
          <motion.div
            style={prefersReducedMotion ? undefined : { scale: spacesScale }}
            className="origin-center will-change-transform"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSpace.id}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.985 }
                }
                animate={{ opacity: 1, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 1.01 }
                }
                transition={{ duration: 0.35, ease: EASE }}
                className="relative flex min-h-[560px] w-full flex-col justify-between overflow-hidden sm:min-h-[420px] md:min-h-[460px] lg:aspect-[21/9] lg:min-h-0"
              >
                {activeSpace.mediaType === "video" && mounted && !prefersReducedMotion ? (
                  <video
                    poster={activeSpace.posterSrc}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="metadata"
                    className="absolute inset-0 h-full w-full object-cover"
                  >
                    {/* Phones get a smaller copy of the same film */}
                    <source
                      src={activeSpace.mediaSrc.replace(".mp4", "-phone.mp4")}
                      type="video/mp4"
                      media="(max-width: 767px)"
                    />
                    <source src={activeSpace.mediaSrc} type="video/mp4" />
                  </video>
                ) : (
                  <img
                    src={
                      activeSpace.mediaType === "video"
                        ? activeSpace.posterSrc ?? activeSpace.mediaSrc
                        : activeSpace.mediaSrc
                    }
                    alt={activeSpace.mediaAlt}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(5,5,5,0.12) 0%, rgba(5,5,5,0.45) 55%, rgba(5,5,5,0.9) 100%)",
                  }}
                />

                {/* Floating Live Telemetry Pill */}
                <div className="relative z-10 mx-5 mt-5 inline-flex self-start items-center gap-2 rounded-full border border-white/15 bg-obsidian/70 px-3.5 py-1.5 font-mono text-[12px] font-medium uppercase tracking-[0.12em] text-white/95 backdrop-blur-md sm:mx-8 sm:mt-8">
                  <span
                    className="h-2 w-2 rounded-full bg-mint motion-safe:animate-pulse"
                    aria-hidden="true"
                  />
                  <span>{activeSpace.telemetryBadge}</span>
                </div>

                <div className="relative z-10 flex flex-col gap-5 p-6 text-white sm:flex-row sm:items-end sm:justify-between sm:p-10">
                  <div className="max-w-xl">
                    <h3 className="text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">
                      {activeSpace.headline}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/80 sm:text-base">
                      {activeSpace.description}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {activeSpace.highlights.map((chip) => (
                        <span
                          key={chip}
                          className="rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-[12px] uppercase tracking-[0.08em] text-white/90 backdrop-blur-sm"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 gap-3">
                    <div className="rounded-lg border border-white/15 bg-obsidian/70 px-4 py-3 backdrop-blur-md">
                      <span className="block font-mono text-[12px] uppercase tracking-[0.14em] text-white/60">
                        {activeSpace.statLabel}
                      </span>
                      <span className="mt-0.5 block font-mono text-xl font-semibold text-mint tabular-nums">
                        {activeSpace.statValue}
                      </span>
                    </div>
                    <div className="rounded-lg border border-white/15 bg-obsidian/70 px-4 py-3 backdrop-blur-md">
                      <span className="block font-mono text-[12px] uppercase tracking-[0.14em] text-white/60">
                        {activeSpace.secondaryLabel}
                      </span>
                      <span className="mt-0.5 block font-mono text-xl font-semibold text-white tabular-nums">
                        {activeSpace.secondaryValue}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </motion.div>
      </section>
    </div>
  );
}

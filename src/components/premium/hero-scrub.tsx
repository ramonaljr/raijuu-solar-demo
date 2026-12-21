"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowRight, Play, Sparkles } from "lucide-react";
import { MEDIA } from "@/lib/solvale-data";

const HERO_STATS = [
  { target: 5, suffix: " sec", label: "response" },
  { target: 2, suffix: " days", label: "on-site install" },
  { target: 25, suffix: " yr", label: "warranty" },
] as const;

function AnimatedStatValue({
  target,
  suffix,
  delayMs,
  reduceMotion,
}: {
  target: number;
  suffix: string;
  delayMs: number;
  reduceMotion: boolean;
}) {
  // Always initialize identically on SSR and client to avoid hydration error #418.
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (reduceMotion) {
      setValue(target);
      return;
    }

    let rafId = 0;
    let startTime = 0;
    const timeoutId = window.setTimeout(() => {
      const duration = 900;
      const tick = (now: number) => {
        if (!startTime) startTime = now;
        const t = Math.min(1, (now - startTime) / duration);
        // Smooth ease-out cubic
        const eased = 1 - Math.pow(1 - t, 3);
        setValue(Math.round(eased * target));
        if (t < 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    }, delayMs);

    return () => {
      window.clearTimeout(timeoutId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, delayMs, reduceMotion]);

  return (
    <span className="font-mono text-xl font-medium tracking-[-0.03em] text-limestone tabular-nums sm:text-2xl">
      {value}
      <span className="text-solar-amber-soft">{suffix}</span>
    </span>
  );
}

function formatScrubTime(progress: number): { label: string; time: string } {
  const clamped = Math.max(0, Math.min(1, progress));
  // Maps 0 -> 13:00 (bright afternoon), 0.5 -> 17:30 (golden hour), 1.0 -> 20:15 (blue hour)
  const totalMinutes = Math.round(13 * 60 + clamped * (7 * 60 + 15));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const formatted = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

  if (clamped < 0.34) return { label: "Daylight Peak", time: formatted };
  if (clamped < 0.72) return { label: "Golden Hour", time: formatted };
  return { label: "Blue Hour Reserve", time: formatted };
}

export function HeroScrub() {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [isDesktop, setIsDesktop] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [scrubHud, setScrubHud] = useState(() => formatScrubTime(0));

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const scrubActive = isDesktop && !prefersReducedMotion;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !scrubActive) return;

    // If cached metadata/frame is already available before React mounts handlers
    if (video.readyState >= 2 && video.duration > 0) {
      setVideoReady(true);
    }
  }, [scrubActive]);

  useEffect(() => {
    if (!scrubActive) return;

    const section = sectionRef.current;
    if (!section) return;

    let rafId = 0;
    let currentProgress = 0;
    let targetProgress = 0;
    let lastHudBucket = -1;

    const measureTarget = () => {
      const rect = section.getBoundingClientRect();
      const maxScroll = Math.max(1, section.offsetHeight - window.innerHeight);
      targetProgress = Math.max(0, Math.min(1, -rect.top / maxScroll));
    };

    const tick = () => {
      const delta = targetProgress - currentProgress;
      if (Math.abs(delta) > 0.0005) {
        currentProgress += delta * 0.14;
      } else {
        currentProgress = targetProgress;
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${currentProgress.toFixed(4)})`;
      }

      const hudBucket = Math.round(currentProgress * 28);
      if (hudBucket !== lastHudBucket) {
        lastHudBucket = hudBucket;
        setScrubHud(formatScrubTime(currentProgress));
      }

      const video = videoRef.current;
      if (
        video &&
        !videoFailed &&
        video.readyState >= 2 &&
        Number.isFinite(video.duration) &&
        video.duration > 0 &&
        !video.seeking
      ) {
        const desiredTime = currentProgress * Math.max(0, video.duration - 0.04);
        if (Math.abs(video.currentTime - desiredTime) > 0.018) {
          video.currentTime = desiredTime;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    measureTarget();
    window.addEventListener("scroll", measureTarget, { passive: true });
    window.addEventListener("resize", measureTarget, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", measureTarget);
      window.removeEventListener("resize", measureTarget);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [scrubActive, videoFailed]);

  const revealEase = [0.22, 1, 0.36, 1] as const;

  return (
    <section
      ref={sectionRef}
      id="top"
      aria-label="Solvale Solar hero"
      className={`relative bg-basalt ${
        scrubActive ? "h-[220vh]" : "min-h-[92svh]"
      }`}
    >
      <div
        className={`${
          scrubActive
            ? "sticky top-0 h-[100svh] min-h-[680px]"
            : "relative min-h-[92svh]"
        } flex w-full flex-col justify-between overflow-hidden`}
      >
        {/* Layer 0: Immediate crisp poster fallback (zero black/blank frame) */}
        <img
          src={MEDIA.HERO_POSTER}
          alt="Modern limestone home fitted with a flush matte-black Solvale rooftop solar array"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-[74%_50%] md:object-[72%_52%]"
          fetchPriority="high"
        />

        {/* Layer 1: Scroll-scrubbed golden-hour video on desktop when motion is enabled */}
        {scrubActive && !videoFailed && (
          <video
            ref={videoRef}
            src={MEDIA.HERO_VIDEO}
            poster={MEDIA.HERO_POSTER}
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            aria-hidden="true"
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => setVideoReady(true)}
            onError={() => {
              setVideoFailed(true);
              setVideoReady(false);
            }}
            className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-[72%_52%] transition-opacity duration-500 ${
              videoReady ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        {/* Layer 2: Precision architectural readability scrims */}
        {/* Extra mobile veil so right-edge body copy stays crisp over bright limestone */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-basalt/55 md:hidden"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(94deg, rgba(14, 18, 21, 0.86) 0%, rgba(14, 18, 21, 0.68) 38%, rgba(14, 18, 21, 0.24) 64%, rgba(14, 18, 21, 0.06) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(14, 18, 21, 0.42) 0%, rgba(14, 18, 21, 0.0) 24%, rgba(14, 18, 21, 0.0) 64%, rgba(14, 18, 21, 0.82) 100%)",
          }}
        />
        {/* Subtle warm solar rim glow in lower left */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full opacity-35 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(232, 155, 45, 0.48) 0%, rgba(232, 155, 45, 0) 72%)",
          }}
        />

        {/* Top spacing under fixed nav */}
        <div className="h-[72px] shrink-0" aria-hidden="true" />

        {/* Main Hero Content */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 py-12 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: revealEase }}
              className="mb-6 inline-flex items-center gap-3"
            >
              <span className="h-px w-8 bg-solar-amber" aria-hidden="true" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-solar-amber-soft">
                Architectural Solar &amp; Storage
              </span>
            </motion.div>

            <h1 className="font-serif text-[clamp(3.1rem,7.2vw,5.85rem)] font-normal leading-[0.96] tracking-[-0.025em] text-limestone">
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="block"
                  initial={{ y: "108%" }}
                  animate={{ y: "0%" }}
                  transition={{ duration: 0.8, delay: 0.08, ease: revealEase }}
                >
                  Quiet power,
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-1">
                <motion.span
                  className="block"
                  initial={{ y: "108%" }}
                  animate={{ y: "0%" }}
                  transition={{ duration: 0.82, delay: 0.18, ease: revealEase }}
                >
                  <em className="italic text-solar-amber-soft">built into</em>{" "}
                  the roof.
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.32, ease: revealEase }}
              className="mt-6 max-w-lg text-[16px] leading-[1.6] text-limestone/82 sm:text-[17.5px]"
            >
              Flush matte-black arrays and silent basalt battery storage
              engineered to erase utility spikes and hold your home steady
              through every grid outage.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.44, ease: revealEase }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <a
                href="#savings"
                className="group inline-flex items-center gap-2 rounded-full bg-solar-amber px-6 py-3.5 text-sm font-semibold tracking-[-0.01em] text-basalt shadow-[0_14px_38px_-14px_rgba(232,155,45,0.65)] transition-all hover:bg-solar-amber-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-solar-amber focus-visible:ring-offset-2 focus-visible:ring-offset-basalt"
              >
                Estimate your savings
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>

              <Link
                href="/funnel"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-basalt/35 px-6 py-3.5 text-sm font-medium tracking-[-0.01em] text-limestone backdrop-blur-md transition-all hover:border-white/50 hover:bg-white/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limestone/60"
              >
                <Sparkles className="h-3.5 w-3.5 text-solar-amber-soft" aria-hidden="true" />
                See live ad funnel
              </Link>
            </motion.div>
          </div>
        </div>

        {/* Bottom Architectural Stat Strip + Scrub Progress */}
        <div className="relative z-10 border-t border-white/12 bg-basalt/45 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-5 pb-20 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
            <div className="grid grid-cols-3 gap-6 sm:flex sm:items-center sm:gap-10">
              {HERO_STATS.map((stat, idx) => (
                <div
                  key={stat.label}
                  className={`flex flex-col ${
                    idx > 0 ? "sm:border-l sm:border-white/14 sm:pl-10" : ""
                  }`}
                >
                  <AnimatedStatValue
                    target={stat.target}
                    suffix={stat.suffix}
                    delayMs={380 + idx * 120}
                    reduceMotion={prefersReducedMotion}
                  />
                  <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-limestone/60">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>

            {scrubActive ? (
              <div className="hidden items-center gap-4 md:flex">
                <div className="text-right">
                  <div className="flex items-center justify-end gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-limestone/85 tabular-nums">
                    <Play
                      className="h-2.5 w-2.5 fill-solar-amber text-solar-amber"
                      aria-hidden="true"
                    />
                    <span>{scrubHud.time}</span>
                    <span className="text-limestone/40">·</span>
                    <span className="text-solar-amber-soft">{scrubHud.label}</span>
                  </div>
                  <div className="mt-1.5 h-[2px] w-44 overflow-hidden rounded-full bg-white/15">
                    <div
                      ref={progressBarRef}
                      className="h-full w-full origin-left rounded-full bg-solar-amber"
                      style={{ transform: "scaleX(0)" }}
                    />
                  </div>
                </div>
                <a
                  href="#energy-flow"
                  aria-label="Scroll to 24-hour energy simulator"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-limestone/80 transition-colors hover:border-solar-amber hover:text-solar-amber"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            ) : (
              <a
                href="#energy-flow"
                className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-limestone/70 transition-colors hover:text-solar-amber md:hidden"
              >
                Explore 24h flow
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

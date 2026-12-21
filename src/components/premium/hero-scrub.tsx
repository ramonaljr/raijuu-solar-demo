"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowRight } from "lucide-react";
import { MEDIA, PARTNER_LOGOS } from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

export function HeroScrub() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const mediaScale = useTransform(scrollYProgress, [0, 1], [1, 1.09]);
  const mediaY = useTransform(scrollYProgress, [0, 1], [0, 72]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -28]);

  return (
    <div className="bg-canvas pt-3 sm:pt-4">
      {/* Solvance Rounded Full-Bleed Dark Hero Card */}
      <section
        ref={heroRef}
        id="top"
        aria-label="Solvale Solar hero"
        className="relative mx-3 flex min-h-[86svh] flex-col justify-end overflow-hidden rounded-2xl bg-obsidian text-white sm:mx-5"
      >
        {/* Background Media Layer with Scroll-Linked Parallax */}
        <motion.div
          aria-hidden="true"
          style={
            prefersReducedMotion ? undefined : { scale: mediaScale, y: mediaY }
          }
          className="pointer-events-none absolute inset-0 origin-center will-change-transform"
        >
          <img
            src={MEDIA.STOCK_AERIAL_POSTER}
            alt=""
            className="h-full w-full object-cover object-center"
            fetchPriority="high"
          />
          {mounted && !prefersReducedMotion && (
            <video
              src={MEDIA.STOCK_AERIAL_VIDEO}
              poster={MEDIA.STOCK_AERIAL_POSTER}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
          )}
        </motion.div>

        {/* Strong Solvance Obsidian Bottom & Left Readability Gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(5,5,5,0.34) 0%, rgba(5,5,5,0.42) 42%, rgba(5,5,5,0.92) 78%, rgba(5,5,5,1) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 60% at 18% 85%, rgba(1,240,145,0.12) 0%, rgba(5,5,5,0) 72%)",
          }}
        />

        {/* Subtle Live Status Pill (top right under floating nav) */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
          className="absolute right-6 top-24 z-10 hidden items-center gap-2 rounded-full border border-white/15 bg-obsidian/55 px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/90 backdrop-blur-md md:inline-flex"
        >
          <span className="relative flex h-2 w-2" aria-hidden="true">
            {!prefersReducedMotion && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-75" />
            )}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
          </span>
          Live · 9.4 MW Active
        </motion.div>

        {/* Main Copy Content */}
        <motion.div
          style={prefersReducedMotion ? undefined : { y: copyY }}
          className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-16 pt-36 sm:px-10 sm:pb-20 lg:pb-24"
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
            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            >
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
            </motion.div>

            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            >
              <a
                href="#savings"
                className="inline-flex h-12 items-center rounded-[4px] bg-white px-6 text-[12.5px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-surface"
              >
                Estimate savings
              </a>
            </motion.div>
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
      </section>

      {/* Solvance Partner & Hardware Logo Marquee */}
      <div
        aria-label="Certified hardware partners"
        className="overflow-hidden border-b border-line bg-canvas py-9"
      >
        <div className="solvance-marquee-track items-center gap-14 px-8 sm:gap-20">
          {[...PARTNER_LOGOS, ...PARTNER_LOGOS, ...PARTNER_LOGOS].map(
            (name, idx) => (
              <span
                key={`${name}-${idx}`}
                className="select-none font-mono text-sm font-semibold tracking-[0.2em] text-ink/35 transition-colors hover:text-ink/70 sm:text-base"
              >
                {name}
              </span>
            )
          )}
        </div>
      </div>
    </div>
  );
}

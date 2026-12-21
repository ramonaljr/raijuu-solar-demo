"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll } from "motion/react";
import {
  BatteryCharging,
  Home,
  Pause,
  Play,
  Sun,
  UtilityPole,
} from "lucide-react";
import { ENERGY_PROFILE, type EnergyPhase } from "@/lib/solvale-data";

const PRESETS = [
  { label: "Morning 08:00", hour: 8 },
  { label: "Peak Sun 13:00", hour: 13 },
  { label: "Sunset 18:30", hour: 18.5 },
  { label: "Night Backup 22:30", hour: 22.5 },
] as const;

interface InterpolatedEnergyPoint {
  hour: number;
  timeFormatted: string;
  solarKw: number;
  homeKw: number;
  batteryPct: number;
  batteryFlowKw: number;
  gridKw: number;
  phase: EnergyPhase;
  caption: string;
  /** 0 = full night, 1 = full bright day */
  daylightFactor: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function formatHourDisplay(hourFloat: number): string {
  const normalized = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function formatHour24(hourFloat: number): string {
  const normalized = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.round((normalized - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function interpolateEnergy(hourFloat: number): InterpolatedEnergyPoint {
  const clamped = Math.max(0, Math.min(23, hourFloat));
  const idxLow = Math.floor(clamped);
  const idxHigh = Math.min(23, idxLow + 1);
  const frac = clamped - idxLow;

  const low = ENERGY_PROFILE[idxLow];
  const high = ENERGY_PROFILE[idxHigh];

  const solarKw = Number(lerp(low.solarKw, high.solarKw, frac).toFixed(1));
  const homeKw = Number(lerp(low.homeKw, high.homeKw, frac).toFixed(1));
  const batteryPct = Math.round(lerp(low.batteryPct, high.batteryPct, frac));
  const batteryFlowKw = Number(lerp(low.batteryFlowKw, high.batteryFlowKw, frac).toFixed(1));
  const gridKw = Number(lerp(low.gridKw, high.gridKw, frac).toFixed(1));

  // Daylight ambient factor driven by solar curve + gentle civil twilight
  const daylightRaw = Math.min(1, solarKw / 5.5);
  const phase = frac >= 0.5 ? high.phase : low.phase;
  const caption = frac >= 0.5 ? high.caption : low.caption;

  return {
    hour: clamped,
    timeFormatted: formatHourDisplay(clamped),
    solarKw,
    homeKw,
    batteryPct,
    batteryFlowKw,
    gridKw,
    phase,
    caption,
    daylightFactor: daylightRaw,
  };
}

function buildSparklinePath(
  values: number[],
  maxVal: number,
  width: number,
  height: number,
  padY = 6
): string {
  const usableH = height - padY * 2;
  return values
    .map((val, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const y = height - padY - (val / maxVal) * usableH;
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function pulseDurationSec(kwAbs: number): number {
  if (kwAbs < 0.1) return 6;
  return Math.max(0.85, Math.min(3.4, 3.4 - kwAbs * 0.36));
}

export function EnergySimulator() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const [hour, setHour] = useState<number>(13);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [scrollSync, setScrollSync] = useState<boolean>(true);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const enableScrollClock = mounted && isDesktop && !prefersReducedMotion;

  const { scrollYProgress: clockProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  // Bespoke Signature Move: Scroll-Linked 24h Solar Clock (6.5 -> 22.5)
  useEffect(() => {
    if (!enableScrollClock || !scrollSync) return;
    const unsubscribe = clockProgress.on("change", (p) => {
      const target = 6.5 + p * 16;
      const quantized = Math.round(target * 5) / 5;
      setHour((prev) => (Math.abs(prev - quantized) >= 0.2 ? quantized : prev));
    });
    return unsubscribe;
  }, [clockProgress, enableScrollClock, scrollSync]);

  const point = useMemo(() => interpolateEnergy(hour), [hour]);

  // Smooth theme switching: day/high-sunlight stays crisp warm limestone;
  // dawn/dusk/night shifts cleanly into deep architectural basalt with amber glow.
  const isLightMode = point.daylightFactor >= 0.52;

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setHour((prev) => {
        const next = prev + 0.5;
        return next > 23 ? 0 : Number(next.toFixed(1));
      });
    }, 520);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const solarSparkPath = useMemo(
    () =>
      buildSparklinePath(
        ENERGY_PROFILE.map((p) => p.solarKw),
        9.2,
        360,
        74
      ),
    []
  );
  const solarAreaPath = `${solarSparkPath} L 360 74 L 0 74 Z`;
  const homeSparkPath = useMemo(
    () =>
      buildSparklinePath(
        ENERGY_PROFILE.map((p) => p.homeKw),
        9.2,
        360,
        74
      ),
    []
  );

  const cursorX = (hour / 23) * 360;

  // Derived SVG flow states
  const solarActive = point.solarKw > 0.1;
  const homeActive = point.homeKw > 0.1;
  const batteryCharging = point.batteryFlowKw > 0.1;
  const batteryDischarging = point.batteryFlowKw < -0.1;
  const gridExporting = point.gridKw > 0.1;
  const gridImporting = point.gridKw < -0.1;

  const phaseMeta: Record<EnergyPhase, { label: string; dot: string }> = {
    dawn: { label: "Dawn", dot: "bg-emerald-300" },
    day: { label: "Daylight", dot: "bg-mint" },
    dusk: { label: "Dusk Peak", dot: "bg-mint-hover" },
    night: { label: "Night Reserve", dot: "bg-sky-300" },
  };

  // Surface color palette transitioning smoothly with time of day (Solvance theme)
  const surfaceClass = isLightMode
    ? "bg-canvas text-ink border-line"
    : point.phase === "dusk" || point.phase === "dawn"
      ? "bg-forest text-white border-forest-border"
      : "bg-obsidian text-white border-obsidian-border";

  const panelClass = isLightMode
    ? "bg-white border-line shadow-[0_12px_36px_-24px_rgba(0,0,0,0.12)]"
    : "bg-obsidian-elevated/90 border-white/12";

  const mutedText = isLightMode ? "text-muted-ink" : "text-muted-inverse";
  const subtleTrack = isLightMode ? "rgba(5,5,5,0.12)" : "rgba(255,255,255,0.14)";
  const nodeFill = isLightMode ? "#FFFFFF" : "#151515";
  const nodeStroke = isLightMode ? "rgba(5,5,5,0.14)" : "rgba(255,255,255,0.15)";
  const nodeTitle = isLightMode ? "#050505" : "#FFFFFF";
  const nodeSub = isLightMode ? "#525B56" : "#A7B5AE";

  const activeAmbientGradient = isLightMode
    ? "radial-gradient(58% 48% at 50% 8%, rgba(1,240,145,0.12) 0%, rgba(251,251,251,0) 74%)"
    : point.phase === "dusk" || point.phase === "dawn"
      ? "radial-gradient(62% 52% at 50% 10%, rgba(1,240,145,0.18) 0%, rgba(20,58,43,0) 74%)"
      : "radial-gradient(58% 50% at 50% 12%, rgba(1,240,145,0.12) 0%, rgba(5,5,5,0) 74%)";

  const handleSparkClick = (event: React.MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const snapped = Math.round(ratio * 46) / 2;
    setScrollSync(false);
    setIsPlaying(false);
    setHour(snapped);
  };

  return (
    <div
      ref={trackRef}
      className={enableScrollClock ? "relative lg:h-[215svh]" : "relative"}
    >
      <div
        className={
          enableScrollClock
            ? "lg:sticky lg:top-0 lg:min-h-[100svh] lg:flex lg:flex-col lg:justify-center"
            : ""
        }
      >
    <section
      id="energy-flow"
      aria-labelledby="energy-flow-heading"
      className={`relative overflow-hidden border-y py-16 transition-colors duration-700 ease-out sm:py-20 ${
        enableScrollClock ? "lg:min-h-[100svh] lg:flex lg:flex-col lg:justify-center lg:pt-24 lg:pb-12" : ""
      } ${surfaceClass}`}
    >
      {/* Smooth ambient daylight-to-night gradient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{ background: activeAmbientGradient }}
      />

      {/* Local keyframes for SVG dash pulses */}
      <style>{`
        @keyframes solvale-flow-forward {
          from { stroke-dashoffset: 32; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes solvale-flow-reverse {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: 32; }
        }
        .solvale-slider {
          -webkit-appearance: none;
          appearance: none;
          background: transparent;
        }
        .solvale-slider::-webkit-slider-runnable-track {
          height: 4px;
          border-radius: 9999px;
        }
        .solvale-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: #01F091;
          border: 3px solid #050505;
          margin-top: -9px;
          cursor: grab;
          box-shadow: 0 0 0 4px rgba(1, 240, 145, 0.24), 0 6px 18px rgba(0, 0, 0, 0.35);
          transition: transform 150ms ease;
        }
        .solvale-slider::-webkit-slider-thumb:active {
          cursor: grabbing;
          transform: scale(1.1);
        }
        .solvale-slider::-moz-range-thumb {
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: #01F091;
          border: 3px solid #050505;
          cursor: grab;
          box-shadow: 0 0 0 4px rgba(1, 240, 145, 0.24);
        }
      `}</style>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-mint" aria-hidden="true" />
              <span className={`font-mono text-[11px] font-medium uppercase tracking-[0.16em] ${isLightMode ? "text-ink/75" : "text-white/75"}`}>
                24-Hour Energy Flow
              </span>
            </div>
            <h2
              id="energy-flow-heading"
              className="text-[clamp(2.2rem,4.2vw,3.45rem)] font-semibold leading-[1.06] tracking-[-0.035em]"
            >
              Watch daylight become{" "}
              <span className={isLightMode ? "text-mint-deep" : "text-mint"}>
                round-the-clock
              </span>{" "}
              independence.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {enableScrollClock &&
              (scrollSync ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-mint/40 bg-mint/12 px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-mint-deep">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-mint motion-safe:animate-pulse"
                    aria-hidden="true"
                  />
                  Scroll-Synced Solar Clock
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setScrollSync(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-current/20 px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] opacity-80 transition-opacity hover:opacity-100"
                >
                  Manual Mode · Resume scroll sync
                </button>
              ))}

            <div
              className={`inline-flex items-center gap-3 rounded-full border px-4 py-2 font-mono text-xs tabular-nums transition-colors duration-500 ${
                isLightMode
                  ? "border-stone-border bg-white/75 text-ink"
                  : "border-white/15 bg-white/[0.06] text-limestone"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${phaseMeta[point.phase].dot}`}
                aria-hidden="true"
              />
              <span className="font-semibold">{formatHour24(point.hour)}</span>
              <span className={mutedText}>·</span>
              <span className={mutedText}>{phaseMeta[point.phase].label}</span>
            </div>
          </div>
        </motion.div>

        {/* Main Interactive Grid */}
        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Custom Animated SVG Diagram */}
          <div
            className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border p-6 transition-colors duration-700 sm:p-8 lg:col-span-7 ${panelClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className={`font-mono text-[11px] uppercase tracking-[0.16em] ${mutedText}`}>
                9.6 kW Array + 15 kWh Basalt LFP
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10.5px] uppercase tracking-[0.14em] tabular-nums ${
                  gridExporting
                    ? "bg-emerald-500/15 text-emerald-500"
                    : gridImporting
                      ? "bg-amber-500/15 text-solar-amber"
                      : isLightMode
                        ? "bg-ink/8 text-ink/75"
                        : "bg-white/10 text-limestone/80"
                }`}
              >
                {gridExporting
                  ? `Exporting ${point.gridKw.toFixed(1)} kW`
                  : gridImporting
                    ? `Importing ${Math.abs(point.gridKw).toFixed(1)} kW`
                    : "Grid Zero · Self-Powered"}
              </span>
            </div>

            {/* Responsive Architectural SVG Schematic */}
            <div className="my-4 flex flex-1 items-center justify-center">
              <svg
                viewBox="0 0 640 420"
                role="img"
                aria-label={`Live energy flow at ${point.timeFormatted}: Solar producing ${point.solarKw} kW, home using ${point.homeKw} kW, battery at ${point.batteryPct} percent`}
                className="h-auto w-full max-w-[600px]"
              >
                <defs>
                  <filter id="solvale-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <radialGradient id="hub-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#01F091" stopOpacity={isLightMode ? "0.24" : "0.35"} />
                    <stop offset="100%" stopColor="#01F091" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Subtle architectural coordinate rings */}
                <circle
                  cx="320"
                  cy="210"
                  r="138"
                  fill="none"
                  stroke={subtleTrack}
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <circle cx="320" cy="210" r="88" fill="url(#hub-glow)" />

                {/* Base Hairline Conduits */}
                {/* Top: Roof Array -> Hub */}
                <path d="M 320 96 L 320 170" stroke={subtleTrack} strokeWidth="2.5" strokeLinecap="round" />
                {/* Left: Hub -> Home Load */}
                <path d="M 280 210 L 146 210" stroke={subtleTrack} strokeWidth="2.5" strokeLinecap="round" />
                {/* Bottom: Hub <-> Battery */}
                <path d="M 320 250 L 320 324" stroke={subtleTrack} strokeWidth="2.5" strokeLinecap="round" />
                {/* Right: Hub <-> Utility Grid */}
                <path d="M 360 210 L 494 210" stroke={subtleTrack} strokeWidth="2.5" strokeLinecap="round" />

                {/* Animated Live Pulses */}
                {/* 1. Solar -> Hub */}
                {solarActive && (
                  <path
                    d="M 320 96 L 320 170"
                    stroke="#01F091"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray="10 22"
                    filter="url(#solvale-glow)"
                    style={
                      prefersReducedMotion
                        ? undefined
                        : {
                            animation: `solvale-flow-forward ${pulseDurationSec(point.solarKw)}s linear infinite`,
                          }
                    }
                  />
                )}

                {/* 2. Hub -> Home */}
                {homeActive && (
                  <path
                    d="M 280 210 L 146 210"
                    stroke={isLightMode ? "#161B1F" : "#F6F4EF"}
                    strokeOpacity={isLightMode ? "0.78" : "0.9"}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="10 22"
                    style={
                      prefersReducedMotion
                        ? undefined
                        : {
                            animation: `solvale-flow-forward ${pulseDurationSec(point.homeKw)}s linear infinite`,
                          }
                    }
                  />
                )}

                {/* 3. Hub <-> Battery */}
                {(batteryCharging || batteryDischarging) && (
                  <path
                    d="M 320 250 L 320 324"
                    stroke={batteryCharging ? "#01F091" : "#5EF8B8"}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeDasharray="10 22"
                    filter="url(#solvale-glow)"
                    style={
                      prefersReducedMotion
                        ? undefined
                        : {
                            animation: `${
                              batteryCharging ? "solvale-flow-forward" : "solvale-flow-reverse"
                            } ${pulseDurationSec(Math.abs(point.batteryFlowKw))}s linear infinite`,
                          }
                    }
                  />
                )}

                {/* 4. Hub <-> Grid */}
                {(gridExporting || gridImporting) && (
                  <path
                    d="M 360 210 L 494 210"
                    stroke={gridExporting ? "#10B981" : "#F59E0B"}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray="10 22"
                    style={
                      prefersReducedMotion
                        ? undefined
                        : {
                            animation: `${
                              gridExporting ? "solvale-flow-forward" : "solvale-flow-reverse"
                            } ${pulseDurationSec(Math.abs(point.gridKw))}s linear infinite`,
                          }
                    }
                  />
                )}

                {/* Central Hub: Solid-State Inverter */}
                <g transform="translate(320, 210)">
                  <rect
                    x="-42"
                    y="-42"
                    width="84"
                    height="84"
                    rx="20"
                    fill={isLightMode ? "#050505" : "#FFFFFF"}
                    stroke="#01F091"
                    strokeWidth={solarActive || batteryDischarging ? "2" : "1"}
                  />
                  <text
                    y="-5"
                    textAnchor="middle"
                    fill={isLightMode ? "#FFFFFF" : "#050505"}
                    style={{
                      fontFamily: "var(--font-sans)",
                      fontSize: "11px",
                      fontWeight: 600,
                      letterSpacing: "0.02em",
                    }}
                  >
                    SOLVALE
                  </text>
                  <text
                    y="12"
                    textAnchor="middle"
                    fill={isLightMode ? "#01F091" : "#008751"}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "9.5px",
                      letterSpacing: "0.14em",
                    }}
                  >
                    HUB · AUTO
                  </text>
                </g>

                {/* Node 1: Roof Array (Top) */}
                <g transform="translate(320, 56)">
                  <rect
                    x="-92"
                    y="-38"
                    width="184"
                    height="76"
                    rx="16"
                    fill={nodeFill}
                    stroke={solarActive ? "#01F091" : nodeStroke}
                    strokeWidth={solarActive ? "1.6" : "1"}
                  />
                  <text
                    y="-12"
                    textAnchor="middle"
                    fill={nodeSub}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "9.5px",
                      letterSpacing: "0.16em",
                    }}
                  >
                    ROOF ARRAY
                  </text>
                  <text
                    y="16"
                    textAnchor="middle"
                    fill={solarActive ? (isLightMode ? "#008751" : "#01F091") : nodeTitle}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "21px",
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {point.solarKw.toFixed(1)} kW
                  </text>
                </g>

                {/* Node 2: Home Load (Left) */}
                <g transform="translate(76, 210)">
                  <rect
                    x="-70"
                    y="-40"
                    width="140"
                    height="80"
                    rx="16"
                    fill={nodeFill}
                    stroke={nodeStroke}
                    strokeWidth="1"
                  />
                  <text
                    y="-13"
                    textAnchor="middle"
                    fill={nodeSub}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "9.5px",
                      letterSpacing: "0.15em",
                    }}
                  >
                    HOME LOAD
                  </text>
                  <text
                    y="15"
                    textAnchor="middle"
                    fill={nodeTitle}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "20px",
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {point.homeKw.toFixed(1)} kW
                  </text>
                </g>

                {/* Node 3: Solvale Battery (Bottom) */}
                <g transform="translate(320, 364)">
                  <rect
                    x="-98"
                    y="-40"
                    width="196"
                    height="80"
                    rx="16"
                    fill={nodeFill}
                    stroke={batteryCharging || batteryDischarging ? "#01F091" : nodeStroke}
                    strokeWidth={batteryCharging || batteryDischarging ? "1.6" : "1"}
                  />
                  <text
                    y="-14"
                    textAnchor="middle"
                    fill={nodeSub}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "9.5px",
                      letterSpacing: "0.15em",
                    }}
                  >
                    SOLVALE BATTERY
                  </text>
                  <text
                    y="11"
                    textAnchor="middle"
                    fill={nodeTitle}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "19px",
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {point.batteryPct}%
                    <tspan
                      dx="8"
                      fill={
                        batteryCharging
                          ? "#10B981"
                          : batteryDischarging
                            ? "#01F091"
                            : nodeSub
                      }
                      style={{ fontSize: "12px", fontWeight: 500 }}
                    >
                      {batteryCharging
                        ? `+${point.batteryFlowKw.toFixed(1)} kW`
                        : batteryDischarging
                          ? `${point.batteryFlowKw.toFixed(1)} kW`
                          : "HOLD"}
                    </tspan>
                  </text>
                  {/* Mini battery charge bar */}
                  <rect
                    x="-68"
                    y="22"
                    width="136"
                    height="5"
                    rx="2.5"
                    fill={subtleTrack}
                  />
                  <rect
                    x="-68"
                    y="22"
                    width={(136 * point.batteryPct) / 100}
                    height="5"
                    rx="2.5"
                    fill="#01F091"
                  />
                </g>

                {/* Node 4: Utility Grid (Right) */}
                <g transform="translate(564, 210)">
                  <rect
                    x="-70"
                    y="-40"
                    width="140"
                    height="80"
                    rx="16"
                    fill={nodeFill}
                    stroke={
                      gridExporting
                        ? "#10B981"
                        : gridImporting
                          ? "#F59E0B"
                          : nodeStroke
                    }
                    strokeWidth={gridExporting || gridImporting ? "1.5" : "1"}
                  />
                  <text
                    y="-13"
                    textAnchor="middle"
                    fill={nodeSub}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "9.5px",
                      letterSpacing: "0.15em",
                    }}
                  >
                    UTILITY GRID
                  </text>
                  <text
                    y="15"
                    textAnchor="middle"
                    fill={
                      gridExporting
                        ? "#10B981"
                        : gridImporting
                          ? "#E89B2D"
                          : nodeTitle
                    }
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "19px",
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {gridExporting
                      ? `+${point.gridKw.toFixed(1)}`
                      : gridImporting
                        ? point.gridKw.toFixed(1)
                        : "0.0"}{" "}
                    kW
                  </text>
                </g>
              </svg>
            </div>

            <p className={`text-sm leading-relaxed ${mutedText}`}>
              {point.caption}
            </p>
          </div>

          {/* Right: Scrubber, Play/Pause, Presets, 24h Curve & Metric Readouts */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            {/* Control Deck */}
            <div className={`rounded-3xl border p-6 transition-colors duration-700 ${panelClass}`}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <span className={`font-mono text-[10.5px] uppercase tracking-[0.16em] ${mutedText}`}>
                    Active Hour
                  </span>
                  <div className="mt-1 font-mono text-3xl font-semibold tracking-[-0.03em] tabular-nums">
                    {point.timeFormatted}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setScrollSync(false);
                    setIsPlaying((prev) => !prev);
                  }}
                  aria-pressed={isPlaying}
                  className="inline-flex items-center gap-2 rounded-full bg-solar-amber px-4 py-2.5 text-xs font-semibold tracking-[-0.01em] text-basalt transition-colors hover:bg-solar-amber-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-solar-amber"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      Play 24h
                    </>
                  )}
                </button>
              </div>

              {/* 24h Mini Curve (Clickable) */}
              <div className="mt-6">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
                  <span className="inline-flex items-center gap-1.5 text-solar-amber">
                    <span className="h-1.5 w-3 rounded-full bg-solar-amber" aria-hidden="true" />
                    Solar Output
                  </span>
                  <span className={`inline-flex items-center gap-1.5 ${mutedText}`}>
                    <span
                      className={`h-0.5 w-3 ${isLightMode ? "bg-ink/60" : "bg-limestone/60"}`}
                      aria-hidden="true"
                    />
                    Home Load
                  </span>
                </div>
                <svg
                  viewBox="0 0 360 74"
                  onClick={handleSparkClick}
                  className="h-[74px] w-full cursor-pointer overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="solar-spark-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#01F091" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#01F091" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <path d={solarAreaPath} fill="url(#solar-spark-fill)" />
                  <path
                    d={solarSparkPath}
                    fill="none"
                    stroke="#01F091"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d={homeSparkPath}
                    fill="none"
                    stroke={isLightMode ? "#050505" : "#FFFFFF"}
                    strokeOpacity="0.55"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={cursorX}
                    y1="0"
                    x2={cursorX}
                    y2="74"
                    stroke="#01F091"
                    strokeWidth="1.5"
                  />
                  <circle cx={cursorX} cy="6" r="3.5" fill="#01F091" />
                </svg>
              </div>

              {/* Range Slider */}
              <div className="mt-2">
                <label htmlFor="energy-hour-slider" className="sr-only">
                  Select hour of day from midnight to 11:00 PM
                </label>
                <div className="relative flex items-center">
                  <div
                    className="pointer-events-none absolute inset-x-0 h-1 rounded-full"
                    style={{
                      background: `linear-gradient(90deg, #01F091 ${(hour / 23) * 100}%, ${subtleTrack} ${(hour / 23) * 100}%)`,
                    }}
                  />
                  <input
                    id="energy-hour-slider"
                    type="range"
                    min={0}
                    max={23}
                    step={0.5}
                    value={hour}
                    onChange={(event) => {
                      setScrollSync(false);
                      setIsPlaying(false);
                      setHour(parseFloat(event.target.value));
                    }}
                    className="solvale-slider relative z-10 h-6 w-full cursor-pointer"
                  />
                </div>
                <div className={`mt-1 flex justify-between font-mono text-[10px] tabular-nums ${mutedText}`}>
                  <span>00:00</span>
                  <span>06:00</span>
                  <span>12:00</span>
                  <span>18:00</span>
                  <span>23:00</span>
                </div>
              </div>

              {/* Preset Pills */}
              <div className="mt-5 grid grid-cols-2 gap-2">
                {PRESETS.map((preset) => {
                  const isActive = Math.abs(hour - preset.hour) < 0.26;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setScrollSync(false);
                        setIsPlaying(false);
                        setHour(preset.hour);
                      }}
                      className={`rounded-xl border px-3 py-2 text-left font-mono text-[11px] font-medium transition-all tabular-nums ${
                        isActive
                          ? "border-solar-amber bg-solar-amber/15 text-solar-amber"
                          : isLightMode
                            ? "border-stone-border bg-white/60 text-ink/80 hover:border-ink/30"
                            : "border-white/10 bg-white/[0.04] text-limestone/80 hover:border-white/25"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Tabular Live Readout Cards */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className={`rounded-2xl border p-4 transition-colors duration-700 ${panelClass}`}>
                <div className={`flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] ${mutedText}`}>
                  <Sun className="h-3.5 w-3.5 text-solar-amber" aria-hidden="true" />
                  Solar Output
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tracking-[-0.02em] tabular-nums">
                  {point.solarKw.toFixed(1)}
                  <span className={`ml-1 text-xs font-normal ${mutedText}`}>kW</span>
                </div>
              </div>

              <div className={`rounded-2xl border p-4 transition-colors duration-700 ${panelClass}`}>
                <div className={`flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] ${mutedText}`}>
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  Home Demand
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tracking-[-0.02em] tabular-nums">
                  {point.homeKw.toFixed(1)}
                  <span className={`ml-1 text-xs font-normal ${mutedText}`}>kW</span>
                </div>
              </div>

              <div className={`rounded-2xl border p-4 transition-colors duration-700 ${panelClass}`}>
                <div className={`flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] ${mutedText}`}>
                  <BatteryCharging className="h-3.5 w-3.5 text-solar-amber" aria-hidden="true" />
                  Battery SOC
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tracking-[-0.02em] tabular-nums">
                  {point.batteryPct}
                  <span className={`ml-0.5 text-xs font-normal ${mutedText}`}>%</span>
                </div>
              </div>

              <div className={`rounded-2xl border p-4 transition-colors duration-700 ${panelClass}`}>
                <div className={`flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] ${mutedText}`}>
                  <UtilityPole className="h-3.5 w-3.5" aria-hidden="true" />
                  {gridExporting ? "Grid Export" : gridImporting ? "Grid Import" : "Grid Standby"}
                </div>
                <div
                  className={`mt-2 font-mono text-2xl font-semibold tracking-[-0.02em] tabular-nums ${
                    gridExporting ? "text-emerald-500" : gridImporting ? "text-solar-amber" : ""
                  }`}
                >
                  {Math.abs(point.gridKw).toFixed(1)}
                  <span className={`ml-1 text-xs font-normal ${mutedText}`}>kW</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useSpring } from "motion/react";
import { ArrowRight, Battery, ShieldCheck, SunMedium, Zap } from "lucide-react";
import { ScrollcraftMagnet } from "@/components/premium/scrollcraft-primitives";
import {
  SOLAR_CALCULATOR_CONFIG,
  estimateSolarSystem,
  type PropertyType,
  type RoofShade,
} from "@/lib/solvale-data";

const CURRENCY_FMT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function SpringNumber({
  value,
  format,
  reduceMotion,
  className = "",
}: {
  value: number;
  format: (v: number) => string;
  reduceMotion: boolean;
  className?: string;
}) {
  const spring = useSpring(value, {
    stiffness: 140,
    damping: 22,
    mass: 0.7,
  });
  const [display, setDisplay] = useState<string>(() => format(value));

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(format(value));
      return;
    }
    spring.set(value);
  }, [value, reduceMotion, spring, format]);

  useEffect(() => {
    if (reduceMotion) return;
    const unsubscribe = spring.on("change", (latest) => {
      setDisplay(format(latest));
    });
    return unsubscribe;
  }, [spring, format, reduceMotion]);

  return <span className={className}>{display}</span>;
}

const formatUsd = (v: number) => CURRENCY_FMT.format(Math.round(v));
const formatKw = (v: number) => `${v.toFixed(1)} kW`;
const formatYears = (v: number) => `${v.toFixed(1)} yrs`;

export function SavingsCalculator() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const [monthlyBill, setMonthlyBill] = useState<number>(340);
  const [propertyType, setPropertyType] = useState<PropertyType>("residential");
  const [roofShade, setRoofShade] = useState<RoofShade>("full-sun");
  const [includeBattery, setIncludeBattery] = useState<boolean>(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const estimate = useMemo(
    () =>
      estimateSolarSystem({
        monthlyBillUsd: monthlyBill,
        propertyType,
        roofShade,
        includeBattery,
      }),
    [monthlyBill, propertyType, roofShade, includeBattery]
  );

  // Payback bar fill: 4.5 yrs (best) -> 92% width, 14.5 yrs (slowest) -> 22% width
  const paybackRatio = Math.max(
    0.2,
    Math.min(0.95, 1 - (estimate.paybackYears - 4.5) / 12.5)
  );
  const sliderPct = ((monthlyBill - 120) / (850 - 120)) * 100;

  return (
    <section
      id="savings"
      aria-labelledby="savings-heading"
      className="relative overflow-hidden bg-warm-stone py-20 text-ink sm:py-28"
    >
      <style>{`
        .solvale-calc-slider {
          -webkit-appearance: none;
          appearance: none;
          background: transparent;
        }
        .solvale-calc-slider::-webkit-slider-runnable-track {
          height: 6px;
          border-radius: 9999px;
        }
        .solvale-calc-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 24px;
          height: 24px;
          border-radius: 9999px;
          background: #01F091;
          border: 3px solid #050505;
          margin-top: -9px;
          cursor: grab;
          box-shadow: 0 0 0 4px rgba(1, 240, 145, 0.22), 0 6px 18px rgba(5, 5, 5, 0.28);
          transition: transform 150ms ease;
        }
        .solvale-calc-slider::-webkit-slider-thumb:active {
          cursor: grabbing;
          transform: scale(1.08);
        }
        .solvale-calc-slider::-moz-range-thumb {
          width: 24px;
          height: 24px;
          border-radius: 9999px;
          background: #01F091;
          border: 3px solid #050505;
          cursor: grab;
          box-shadow: 0 0 0 4px rgba(1, 240, 145, 0.22);
        }
      `}</style>
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-2xl"
        >
          <div className="mb-4 inline-flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-mint" aria-hidden="true" />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink/75">
              Savings &amp; Payback Calculator
            </span>
          </div>
          <h2
            id="savings-heading"
            className="text-[clamp(2.2rem,4.2vw,3.45rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-ink"
          >
            Run the numbers on your{" "}
            <span className="text-mint-deep">actual</span> utility bill.
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-muted-ink">
            Model rooftop sizing, storage capacity, 30% federal tax credit, and
            25-year utility offset with live spring-tuned projections.
          </p>
        </motion.div>

        {/* Calculator Surface */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 grid overflow-hidden rounded-[28px] border border-stone-border bg-limestone shadow-[0_24px_60px_-30px_rgba(18,22,25,0.16)] lg:grid-cols-12"
        >
          {/* Left Controls */}
          <div className="flex flex-col justify-between p-6 sm:p-9 lg:col-span-5 lg:border-r lg:border-stone-border">
            <div className="space-y-8">
              {/* Monthly Bill Slider */}
              <div>
                <div className="flex items-end justify-between gap-4">
                  <label
                    htmlFor="monthly-bill-slider"
                    className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-ink"
                  >
                    Avg. Monthly Electric Bill
                  </label>
                  <span className="font-mono text-3xl font-semibold tracking-[-0.03em] text-basalt tabular-nums">
                    ${monthlyBill}
                    <span className="ml-1 text-xs font-normal text-muted-ink">
                      /mo
                    </span>
                  </span>
                </div>

                <div className="relative mt-5 flex items-center">
                  <div
                    className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full"
                    style={{
                      background: `linear-gradient(90deg, #01F091 ${sliderPct}%, rgba(5,5,5,0.12) ${sliderPct}%)`,
                    }}
                  />
                  <input
                    id="monthly-bill-slider"
                    type="range"
                    min={120}
                    max={850}
                    step={10}
                    value={monthlyBill}
                    onChange={(event) =>
                      setMonthlyBill(parseInt(event.target.value, 10))
                    }
                    className="solvale-calc-slider relative z-10 h-6 w-full cursor-pointer"
                  />
                </div>

                <div className="mt-2 flex justify-between font-mono text-[10.5px] text-muted-ink tabular-nums">
                  <span>$120</span>
                  <span>$350</span>
                  <span>$600</span>
                  <span>$850</span>
                </div>
              </div>

              {/* Residential | Commercial Segmented Toggle */}
              <div>
                <span className="mb-2.5 block font-mono text-[11px] uppercase tracking-[0.16em] text-muted-ink">
                  Property Type
                </span>
                <div
                  role="group"
                  aria-label="Property type"
                  className="grid grid-cols-2 rounded-full border border-stone-border bg-warm-stone p-1"
                >
                  {(
                    [
                      { value: "residential", label: "Residential" },
                      { value: "commercial", label: "Commercial" },
                    ] as const
                  ).map((option) => {
                    const active = propertyType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPropertyType(option.value)}
                        className={`relative rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                          active
                            ? "text-limestone"
                            : "text-ink/75 hover:text-basalt"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="calc-property-pill"
                            transition={{
                              type: "spring",
                              stiffness: 380,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-full bg-basalt"
                          />
                        )}
                        <span className="relative z-10">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Full Sun | Mixed Shade Segmented Toggle */}
              <div>
                <span className="mb-2.5 block font-mono text-[11px] uppercase tracking-[0.16em] text-muted-ink">
                  Roof Sun Exposure
                </span>
                <div
                  role="group"
                  aria-label="Roof sun exposure"
                  className="grid grid-cols-2 rounded-full border border-stone-border bg-warm-stone p-1"
                >
                  {(
                    [
                      { value: "full-sun", label: "Full Sun" },
                      { value: "partial-shade", label: "Mixed Shade" },
                    ] as const
                  ).map((option) => {
                    const active = roofShade === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRoofShade(option.value)}
                        className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                          active
                            ? "text-basalt"
                            : "text-ink/75 hover:text-basalt"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="calc-shade-pill"
                            transition={{
                              type: "spring",
                              stiffness: 380,
                              damping: 32,
                            }}
                            className="absolute inset-0 rounded-full bg-white shadow-sm ring-1 ring-stone-border"
                          />
                        )}
                        <SunMedium
                          className="relative z-10 h-3.5 w-3.5 text-solar-amber-deep"
                          aria-hidden="true"
                        />
                        <span className="relative z-10">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Battery Storage Inclusion Toggle */}
              <button
                type="button"
                aria-pressed={includeBattery}
                onClick={() => setIncludeBattery((prev) => !prev)}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all ${
                  includeBattery
                    ? "border-solar-amber/60 bg-solar-amber/10"
                    : "border-stone-border bg-white/50 hover:border-ink/25"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      includeBattery
                        ? "bg-basalt text-solar-amber"
                        : "bg-warm-stone text-muted-ink"
                    }`}
                  >
                    <Battery className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-basalt">
                      Pair Basalt LFP Battery
                    </span>
                    <span className="block text-xs text-muted-ink">
                      Blackout backup + evening peak arbitrage
                    </span>
                  </span>
                </span>
                <span
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    includeBattery ? "bg-solar-amber" : "bg-ink/20"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      includeBattery ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>
            </div>

            <p className="mt-8 border-t border-stone-border pt-5 text-[11.5px] leading-relaxed text-muted-ink">
              {SOLAR_CALCULATOR_CONFIG.disclaimer}
            </p>
          </div>

          {/* Right Live Output Panel (Solvance Forest/Obsidian contrast) */}
          <div className="relative flex flex-col justify-between bg-forest p-6 text-white sm:p-9 lg:col-span-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(65% 55% at 88% 0%, rgba(1,240,145,0.18) 0%, rgba(20,58,43,0) 70%)",
              }}
            />

            <div className="relative">
              {/* Hero Readout: Annual Savings */}
              <div className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-8">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-solar-amber-soft">
                    Estimated Annual Savings
                  </span>
                  <div className="mt-2 font-sans text-[clamp(3.1rem,5.8vw,4.6rem)] font-semibold leading-none tracking-[-0.04em] text-white tabular-nums">
                    <SpringNumber
                      value={estimate.estimatedAnnualSavingsUsd}
                      format={formatUsd}
                      reduceMotion={prefersReducedMotion}
                    />
                  </div>
                  <p className="mt-2 font-mono text-xs text-muted-inverse tabular-nums">
                    ~
                    <SpringNumber
                      value={estimate.estimatedMonthlySavingsUsd}
                      format={formatUsd}
                      reduceMotion={prefersReducedMotion}
                    />{" "}
                    saved monthly · {estimate.offsetPct}% utility offset
                  </p>
                </div>

                <div className="rounded-2xl border border-white/12 bg-white/[0.04] px-5 py-3.5 text-right">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-inverse">
                    Recommended Size
                  </span>
                  <span className="mt-1 block font-mono text-2xl font-semibold text-limestone tabular-nums">
                    <SpringNumber
                      value={estimate.systemKw}
                      format={formatKw}
                      reduceMotion={prefersReducedMotion}
                    />
                  </span>
                  <span className="block font-mono text-[10.5px] text-solar-amber-soft tabular-nums">
                    {estimate.panelCount} panels
                    {estimate.batteryKwh > 0
                      ? ` · ${estimate.batteryKwh} kWh LFP`
                      : " · Battery-ready"}
                  </span>
                </div>
              </div>

              {/* Secondary KPI Pair */}
              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-basalt-elevated/80 p-5">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-inverse">
                    <Zap className="h-3.5 w-3.5 text-solar-amber" aria-hidden="true" />
                    25-Year Net Value
                  </div>
                  <div className="mt-2.5 font-mono text-3xl font-semibold tracking-[-0.025em] text-limestone tabular-nums">
                    <SpringNumber
                      value={estimate.twentyFiveYearSavingsUsd}
                      format={formatUsd}
                      reduceMotion={prefersReducedMotion}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted-inverse">
                    After net system cost &amp; 3.5%/yr utility escalation
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-basalt-elevated/80 p-5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-inverse">
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-solar-amber"
                        aria-hidden="true"
                      />
                      Est. Payback
                    </span>
                    <span className="text-solar-amber-soft tabular-nums">
                      <SpringNumber
                        value={estimate.paybackYears}
                        format={formatYears}
                        reduceMotion={prefersReducedMotion}
                      />
                    </span>
                  </div>

                  {/* Animated Payback Progress Bar */}
                  <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={false}
                      animate={{ scaleX: paybackRatio }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 150, damping: 24 }
                      }
                      style={{ transformOrigin: "left" }}
                      className="h-full w-full rounded-full bg-gradient-to-r from-solar-amber-deep via-solar-amber to-solar-amber-soft"
                    />
                  </div>
                  <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-inverse tabular-nums">
                    <span>Faster ROI (4.5 yr)</span>
                    <span>14.5 yr</span>
                  </div>
                </div>
              </div>

              {/* Compact Cost Ledger */}
              <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-5 sm:grid-cols-4">
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                    Gross Cost
                  </span>
                  <span className="mt-1 block font-mono text-sm font-medium text-limestone tabular-nums">
                    {formatUsd(estimate.estimatedGrossCostUsd)}
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                    Est. 30% Credit
                  </span>
                  <span className="mt-1 block font-mono text-sm font-medium text-emerald-400 tabular-nums">
                    −{formatUsd(estimate.estimatedIncentiveUsd)}
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                    Net Cost
                  </span>
                  <span className="mt-1 block font-mono text-sm font-medium text-limestone tabular-nums">
                    {formatUsd(estimate.estimatedNetCostUsd)}
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-inverse">
                    CO₂ Offset
                  </span>
                  <span className="mt-1 block font-mono text-sm font-medium text-limestone tabular-nums">
                    {estimate.co2OffsetTonsPerYear} t/yr
                  </span>
                </div>
              </div>
            </div>

            {/* Conversion Footer */}
            <div className="relative mt-8 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-muted-inverse">
                Pre-fills your roof profile and bill tier in the 60-second
                qualification funnel.
              </p>

              <ScrollcraftMagnet>
                <Link
                  href={`/funnel?bill=${monthlyBill}&type=${propertyType}&shade=${roofShade}&battery=${includeBattery ? "1" : "0"}`}
                  className="group inline-flex shrink-0 items-center justify-center gap-3 rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint focus-visible:ring-offset-2 focus-visible:ring-offset-forest"
                >
                  <span>Lock in this estimate</span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </ScrollcraftMagnet>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

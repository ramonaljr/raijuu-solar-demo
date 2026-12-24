"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Pencil, Check } from "lucide-react";
import { liveMonthlyRevenue } from "./store";
import { Card, inputClass } from "./ui";
import {
  formatMoney,
  formatMoneyShort,
  type CrmStageConfig,
  type CrmState,
  type CurrencyCode,
} from "./types";

const W = 640;
const H = 250;
const PAD = { l: 58, r: 12, t: 16, b: 28 };

function smooth(points: [number, number][]) {
  return points.reduce((d, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = points[i - 1];
    const mid = (px + x) / 2;
    return `${d} C${mid},${py} ${mid},${y} ${x},${y}`;
  }, "");
}

export function RevenueChart({
  monthly,
  target,
  state,
  config,
  currency,
  onTargetChange,
}: {
  monthly?: number[];
  target?: number;
  state?: CrmState;
  config?: {
    monthly: number[];
    stages?: CrmStageConfig[];
    monthlyTarget?: number;
  };
  currency?: CurrencyCode;
  onTargetChange?: (nextTarget: number) => void;
}) {
  const reduced = useReducedMotion();
  const [range, setRange] = useState<6 | 12>(12);
  const [active, setActive] = useState<number | null>(null);
  const [editingTarget, setEditingTarget] = useState(false);
  const [draftTarget, setDraftTarget] = useState("");

  const cur: CurrencyCode = currency ?? state?.settings?.currency ?? "USD";
  const effectiveTarget =
    target ?? state?.settings?.monthlyTarget ?? config?.monthlyTarget ?? 0;

  const series = useMemo(() => {
    if (state && config) return liveMonthlyRevenue(state, config);
    return monthly ?? config?.monthly ?? [];
  }, [state, config, monthly]);

  const months = useMemo(() => {
    const now = new Date();
    return series.map((value, i) => ({
      value,
      label: new Date(
        now.getFullYear(),
        now.getMonth() - (series.length - 1 - i),
        1,
      ).toLocaleString("en-US", { month: "short" }),
    }));
  }, [series]);

  const data = months.slice(-range);
  const maxVal = Math.max(effectiveTarget, ...data.map((d) => d.value), 1);
  const top = maxVal * 1.15;
  const x = (i: number) =>
    PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
  const points = data.map((d, i): [number, number] => [x(i), y(d.value)]);
  const line = points.length ? smooth(points) : "";
  const hits = data.filter((d) => d.value >= effectiveTarget).length;
  const shown = Math.min(active ?? Math.max(0, data.length - 1), Math.max(0, data.length - 1));
  const point = data[shown] ?? { label: "—", value: 0 };

  function commitTarget() {
    const num = Number(draftTarget.replace(/[\p{Sc},\s]/gu, ""));
    if (Number.isFinite(num) && num >= 0 && onTargetChange) {
      onTargetChange(Math.round(num));
    }
    setEditingTarget(false);
  }

  return (
    <Card
      title="Won against target"
      note={`${hits} of ${data.length} months on target`}
      action={
        <div className="flex rounded-[var(--c-p)] bg-[var(--c-bg)] p-1">
          {([6, 12] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={range === n}
              onClick={() => {
                setRange(n);
                setActive(null);
              }}
              className={`min-h-8 rounded-[var(--c-p)] px-3 text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--c-ink)] ${range === n ? "bg-[var(--c-card)]" : "text-[var(--c-muted)]"}`}
            >
              {n}M
            </button>
          ))}
        </div>
      }
    >
      <div
        className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--c-muted)]"
        aria-live="polite"
      >
        <p>
          {point.label}:{" "}
          <strong className="text-[var(--c-ink)]">
            {formatMoney(point.value, cur)}
          </strong>{" "}
          won, target {formatMoney(effectiveTarget, cur)}
        </p>
        {onTargetChange &&
          (editingTarget ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                commitTarget();
              }}
            >
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                aria-label="Monthly revenue target"
                value={draftTarget}
                onChange={(e) => setDraftTarget(e.target.value)}
                onBlur={commitTarget}
                className={`${inputClass} !min-h-7 w-28 px-2.5 text-[12px]`}
              />
              <button
                type="submit"
                aria-label="Save target"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--c-dark)] text-[var(--c-dark-ink)]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTarget(String(effectiveTarget));
                setEditingTarget(true);
              }}
              className="inline-flex items-center gap-1 rounded-[var(--c-p)] px-2 py-0.5 text-[12px] font-medium hover:bg-[var(--c-bg)] hover:text-[var(--c-ink)]"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              Edit target
            </button>
          ))}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label={`${state ? "Live and sample" : "Sample"} monthly sales. ${data.map((d) => `${d.label} ${formatMoney(d.value, cur)}`).join(", ")}. Target ${formatMoney(effectiveTarget, cur)}.`}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = Math.round(
            ((px - PAD.l) / (W - PAD.l - PAD.r)) * (data.length - 1),
          );
          setActive(Math.max(0, Math.min(data.length - 1, i)));
        }}
        onPointerLeave={() => setActive(null)}
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={y(maxVal * f)}
              y2={y(maxVal * f)}
              stroke="var(--c-line)"
            />
            <text
              x={PAD.l - 8}
              y={y(maxVal * f) + 4}
              textAnchor="end"
              fontSize="12"
              fill="var(--c-muted)"
            >
              {formatMoneyShort(maxVal * f, cur)}
            </text>
          </g>
        ))}
        {points.length > 0 && (
          <>
            <path
              d={`${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`}
              fill="var(--c-chart)"
              opacity={0.12}
            />
            <motion.path
              key={range}
              d={line}
              fill="none"
              stroke="var(--c-chart)"
              strokeWidth={2.5}
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
          </>
        )}
        <line
          x1={PAD.l}
          x2={W - PAD.r}
          y1={y(effectiveTarget)}
          y2={y(effectiveTarget)}
          stroke="var(--c-ink)"
          strokeDasharray="4 5"
          strokeWidth={1.5}
        />
        {points.length > 0 && (
          <circle
            cx={points[shown][0]}
            cy={points[shown][1]}
            r={6}
            fill="var(--c-card)"
            stroke="var(--c-chart)"
            strokeWidth={3}
          />
        )}
        {data.map((d, i) =>
          range === 12 && i % 2 === 1 ? null : (
            <text
              key={`${d.label}-${i}`}
              x={x(i)}
              y={H - 6}
              textAnchor={i === data.length - 1 ? "end" : "middle"}
              fontSize="12"
              fill="var(--c-muted)"
            >
              {d.label}
            </text>
          ),
        )}
      </svg>
    </Card>
  );
}

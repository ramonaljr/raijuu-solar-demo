"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Card } from "./ui";
import { usd, usdShort } from "./types";

const W = 640;
const H = 250;
const PAD = { l: 52, r: 12, t: 16, b: 28 };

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
}: {
  monthly: number[];
  target: number;
}) {
  const reduced = useReducedMotion();
  const [range, setRange] = useState<6 | 12>(12);
  const [active, setActive] = useState<number | null>(null);

  const months = useMemo(() => {
    const now = new Date();
    return monthly.map((value, i) => ({
      value,
      label: new Date(
        now.getFullYear(),
        now.getMonth() - (monthly.length - 1 - i),
        1,
      ).toLocaleString("en-US", { month: "short" }),
    }));
  }, [monthly]);

  const data = months.slice(-range);
  const top = Math.max(target, ...data.map((d) => d.value)) * 1.15;
  const x = (i: number) =>
    PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
  const points = data.map((d, i): [number, number] => [x(i), y(d.value)]);
  const line = smooth(points);
  const hits = data.filter((d) => d.value >= target).length;
  const shown = active ?? data.length - 1;
  const point = data[Math.min(shown, data.length - 1)];

  return (
    <Card
      title="Won against target"
      note={`${hits} of ${range} months on target`}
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
      <p className="mb-1 text-[13px] text-[var(--c-muted)]" aria-live="polite">
        {point.label}:{" "}
        <strong className="text-[var(--c-ink)]">{usd(point.value)}</strong> won,
        target {usd(target)}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label={`Sample monthly sales. ${data.map((d) => `${d.label} ${usd(d.value)}`).join(", ")}. Target ${usd(target)}.`}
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
              y1={y((top / 1.15) * f)}
              y2={y((top / 1.15) * f)}
              stroke="var(--c-line)"
            />
            <text
              x={PAD.l - 8}
              y={y((top / 1.15) * f) + 4}
              textAnchor="end"
              fontSize="13"
              fill="var(--c-muted)"
            >
              {usdShort((top / 1.15) * f)}
            </text>
          </g>
        ))}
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
        <line
          x1={PAD.l}
          x2={W - PAD.r}
          y1={y(target)}
          y2={y(target)}
          stroke="var(--c-ink)"
          strokeDasharray="4 5"
          strokeWidth={1.5}
        />
        <circle
          cx={points[Math.min(shown, points.length - 1)][0]}
          cy={points[Math.min(shown, points.length - 1)][1]}
          r={6}
          fill="var(--c-card)"
          stroke="var(--c-chart)"
          strokeWidth={3}
        />
        {data.map((d, i) =>
          range === 12 && i % 2 === 1 ? null : (
            <text
              key={`${d.label}-${i}`}
              x={x(i)}
              y={H - 6}
              textAnchor={i === data.length - 1 ? "end" : "middle"}
              fontSize="13"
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

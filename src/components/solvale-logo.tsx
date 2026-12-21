import { BRAND } from "@/lib/solvale-data";

interface SolvaleLogoProps {
  className?: string;
  tone?: "dark" | "light" | "auto";
  compact?: boolean;
  wordmarkClassName?: string;
}

/**
 * Clean geometric architectural sun-over-horizon mark paired with the Solvale wordmark.
 */
export function SolvaleLogo({
  className = "",
  tone = "auto",
  compact = false,
  wordmarkClassName = "",
}: SolvaleLogoProps) {
  const textTone =
    tone === "light"
      ? "text-limestone"
      : tone === "dark"
        ? "text-basalt"
        : "text-current";

  const subTone =
    tone === "light"
      ? "text-limestone/60"
      : tone === "dark"
        ? "text-muted-ink"
        : "opacity-60";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${textTone} ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer architectural frame */}
        <rect
          x="1.25"
          y="1.25"
          width="25.5"
          height="25.5"
          rx="6"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
        {/* Rising solar disc */}
        <path
          d="M7.5 16.5C7.5 12.91 10.41 10 14 10C17.59 10 20.5 12.91 20.5 16.5"
          fill="#E89B2D"
          fillOpacity="0.18"
          stroke="#E89B2D"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Horizon / matte roof plane */}
        <line
          x1="5.5"
          y1="16.75"
          x2="22.5"
          y2="16.75"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Subtle angled panel lines */}
        <path
          d="M7.5 20.5L11 16.75M14 20.5V16.75M20.5 20.5L17 16.75"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-sans text-[15px] font-semibold tracking-[-0.03em] ${wordmarkClassName}`}
          >
            {BRAND.shortName}
          </span>
          <span
            className={`mt-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.22em] ${subTone}`}
          >
            Solar
          </span>
        </span>
      )}
    </span>
  );
}

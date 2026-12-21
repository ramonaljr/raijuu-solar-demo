interface SolvaleLogoProps {
  tone?: "dark" | "light";
  accent?: boolean;
  className?: string;
}

export function SolvaleLogo({
  tone = "dark",
  accent = false,
  className = "",
}: SolvaleLogoProps) {
  const isLight = tone === "light";
  const markColor = accent ? "#01F091" : isLight ? "#FFFFFF" : "#050505";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="14" cy="14" r="4.2" fill={markColor} />
        <g stroke={markColor} strokeWidth="2" strokeLinecap="round">
          <line x1="14" y1="3.2" x2="14" y2="6.2" />
          <line x1="14" y1="21.8" x2="14" y2="24.8" />
          <line x1="3.2" y1="14" x2="6.2" y2="14" />
          <line x1="21.8" y1="14" x2="24.8" y2="14" />
          <line x1="6.4" y1="6.4" x2="8.5" y2="8.5" />
          <line x1="19.5" y1="19.5" x2="21.6" y2="21.6" />
          <line x1="21.6" y1="6.4" x2="19.5" y2="8.5" />
          <line x1="8.5" y1="19.5" x2="6.4" y2="21.6" />
        </g>
      </svg>
      <span
        className={`text-[19px] font-semibold tracking-[-0.04em] ${
          isLight ? "text-white" : "text-ink"
        }`}
      >
        Solvale
      </span>
    </span>
  );
}

"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

function canUseFinePointer(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Scrollcraft magnetic wrapper for PRIMARY CTAs only.
 * Smooth rAF-lerped translation clamped to ±10px, strictly gated to fine pointers
 * and automatically disabled under prefers-reduced-motion.
 */
export function ScrollcraftMagnet({
  children,
  strength = 0.22,
  maxOffset = 10,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  maxOffset?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    tx: 0,
    ty: 0,
    cx: 0,
    cy: 0,
    raf: 0,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const tick = () => {
      const s = stateRef.current;
      s.cx += (s.tx - s.cx) * 0.16;
      s.cy += (s.ty - s.cy) * 0.16;
      el.style.transform = `translate3d(${s.cx.toFixed(2)}px, ${s.cy.toFixed(2)}px, 0)`;

      if (Math.abs(s.tx - s.cx) > 0.08 || Math.abs(s.ty - s.cy) > 0.08) {
        s.raf = window.requestAnimationFrame(tick);
      } else {
        s.cx = s.tx;
        s.cy = s.ty;
        el.style.transform =
          s.tx === 0 && s.ty === 0
            ? ""
            : `translate3d(${s.tx.toFixed(2)}px, ${s.ty.toFixed(2)}px, 0)`;
        s.raf = 0;
      }
    };

    const start = () => {
      if (!stateRef.current.raf) {
        stateRef.current.raf = window.requestAnimationFrame(tick);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (!canUseFinePointer()) return;
      const rect = el.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) * strength;
      const dy = (event.clientY - (rect.top + rect.height / 2)) * strength;
      stateRef.current.tx = Math.max(-maxOffset, Math.min(maxOffset, dx));
      stateRef.current.ty = Math.max(-maxOffset, Math.min(maxOffset, dy));
      start();
    };

    const onLeave = () => {
      stateRef.current.tx = 0;
      stateRef.current.ty = 0;
      start();
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (stateRef.current.raf) {
        window.cancelAnimationFrame(stateRef.current.raf);
        stateRef.current.raf = 0;
      }
    };
  }, [strength, maxOffset]);

  return (
    <div ref={ref} className={`inline-block will-change-transform ${className}`}>
      {children}
    </div>
  );
}

/**
 * Scrollcraft spotlight + subtle 3D perspective tilt surface.
 * Tracks pointer smoothly via rAF lerp, sets --sc-mx/--sc-my CSS custom properties,
 * and respects fine-pointer + prefers-reduced-motion gating.
 */
export function ScrollcraftSpotlightCard({
  children,
  className = "",
  tilt = true,
  maxTilt = 4,
  spotlightColor = "rgba(1, 240, 145, 0.14)",
  style,
}: {
  children: ReactNode;
  className?: string;
  tilt?: boolean;
  maxTilt?: number;
  spotlightColor?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    tmx: 0.5,
    tmy: 0.5,
    mx: 0.5,
    my: 0.5,
    trx: 0,
    try: 0,
    rx: 0,
    ry: 0,
    active: 0,
    tActive: 0,
    raf: 0,
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const tick = () => {
      const s = stateRef.current;
      s.mx += (s.tmx - s.mx) * 0.16;
      s.my += (s.tmy - s.my) * 0.16;
      s.rx += (s.trx - s.rx) * 0.14;
      s.ry += (s.try - s.ry) * 0.14;
      s.active += (s.tActive - s.active) * 0.14;

      el.style.setProperty("--sc-mx", `${(s.mx * 100).toFixed(1)}%`);
      el.style.setProperty("--sc-my", `${(s.my * 100).toFixed(1)}%`);
      el.style.setProperty("--sc-spot-opacity", s.active.toFixed(3));

      if (tilt) {
        if (
          Math.abs(s.rx) < 0.02 &&
          Math.abs(s.ry) < 0.02 &&
          s.tActive === 0
        ) {
          el.style.transform = "";
        } else {
          el.style.transform = `perspective(1000px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg)`;
        }
      }

      const settled =
        Math.abs(s.tmx - s.mx) < 0.002 &&
        Math.abs(s.tmy - s.my) < 0.002 &&
        Math.abs(s.trx - s.rx) < 0.02 &&
        Math.abs(s.try - s.ry) < 0.02 &&
        Math.abs(s.tActive - s.active) < 0.01;

      if (!settled) {
        s.raf = window.requestAnimationFrame(tick);
      } else {
        s.raf = 0;
      }
    };

    const start = () => {
      if (!stateRef.current.raf) {
        stateRef.current.raf = window.requestAnimationFrame(tick);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (!canUseFinePointer()) return;
      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
      stateRef.current.tmx = nx;
      stateRef.current.tmy = ny;
      stateRef.current.tActive = 1;
      if (tilt) {
        stateRef.current.trx = (0.5 - ny) * maxTilt * 2;
        stateRef.current.try = (nx - 0.5) * maxTilt * 2;
      }
      start();
    };

    const onLeave = () => {
      stateRef.current.tActive = 0;
      stateRef.current.trx = 0;
      stateRef.current.try = 0;
      start();
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      if (stateRef.current.raf) {
        window.cancelAnimationFrame(stateRef.current.raf);
        stateRef.current.raf = 0;
      }
    };
  }, [tilt, maxTilt]);

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden ${tilt ? "will-change-transform" : ""} ${className}`}
      style={{
        ...style,
        ["--sc-spot-color" as string]: spotlightColor,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
        style={{
          opacity: "var(--sc-spot-opacity, 0)",
          background:
            "radial-gradient(26rem 26rem at var(--sc-mx, 50%) var(--sc-my, 50%), var(--sc-spot-color), transparent 72%)",
        }}
      />
      {children}
    </div>
  );
}

/**
 * Scrollcraft blob-backed scrubbed video hook.
 * Fetches the dense-GOP MP4 as a Blob when enabled, keeps the poster frame visible
 * until a real frame paints, applies dwell remapping (faster edges, settled middle),
 * lerps playhead at 0.18/frame, enforces an 8ms deadband, and coalesces seeks.
 */
export function useScrubVideo(
  videoRef: RefObject<HTMLVideoElement | null>,
  src: string,
  progressRef: RefObject<number>,
  enabled: boolean
): { hasPaintedFrame: boolean } {
  const [hasPaintedFrame, setHasPaintedFrame] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!enabled || !video) {
      setHasPaintedFrame(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    let rafId = 0;
    let smoothTime = 0;
    const dwell = 0.3;

    const markPainted = () => {
      if (!cancelled && video.readyState >= 2) {
        setHasPaintedFrame(true);
      }
    };

    const onLoadedData = () => {
      if (cancelled) return;
      if (video.duration && isFinite(video.duration)) {
        const p = Math.max(0, Math.min(1, progressRef.current ?? 0));
        const remapped = p + (dwell / (2 * Math.PI)) * Math.sin(2 * Math.PI * p);
        smoothTime = remapped * Math.max(0, video.duration - 0.05);
        try {
          video.currentTime = smoothTime;
        } catch {
          // Ignore seek errors prior to full buffer decode
        }
      }
      markPainted();
    };

    const onSeeked = () => {
      markPainted();
    };

    video.addEventListener("loadeddata", onLoadedData);
    video.addEventListener("seeked", onSeeked);

    fetch(src)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        video.src = objectUrl;
        video.load();
      })
      .catch(() => {
        // Fallback: poster image remains gracefully visible
      });

    const loop = () => {
      if (cancelled) return;
      if (video.duration && isFinite(video.duration) && video.readyState >= 2) {
        const p = Math.max(0, Math.min(1, progressRef.current ?? 0));
        const remapped =
          p + (dwell / (2 * Math.PI)) * Math.sin(2 * Math.PI * p);
        const maxTime = Math.max(0, video.duration - 0.05);
        const targetTime = Math.max(0, Math.min(maxTime, remapped * maxTime));
        smoothTime += (targetTime - smoothTime) * 0.18;

        if (!video.seeking && Math.abs(smoothTime - video.currentTime) > 0.008) {
          try {
            video.currentTime = smoothTime;
          } catch {
            // Ignore transient decoder state
          }
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      video.removeEventListener("loadeddata", onLoadedData);
      video.removeEventListener("seeked", onSeeked);
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [videoRef, src, progressRef, enabled]);

  return { hasPaintedFrame };
}

"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

/** The site header is sticky, so a heading above this line counts as hidden. */
const HEADER_PX = 110;

/**
 * Keeps track of which questions the visitor has really answered, so nothing
 * looks chosen before they choose it, and asks for the ones they skipped.
 */
export function useStepGuide() {
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [prompt, setPrompt] = useState("");
  const ready = useRef(false);

  // The first question must not grab focus when the page loads.
  useEffect(() => {
    const t = window.setTimeout(() => {
      ready.current = true;
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const pick = useCallback((...ids: string[]) => {
    setAnswered((prev) => new Set([...prev, ...ids]));
    setPrompt("");
  }, []);

  const picked = (...ids: string[]) => ids.every((id) => answered.has(id));

  /** True when every question is answered. Otherwise shows what is missing. */
  function check(questions: Record<string, string>) {
    const missing = Object.keys(questions).filter((id) => !answered.has(id));
    setPrompt(
      missing.length
        ? `Please choose ${missing.map((id) => questions[id]).join(" and ")} to continue.`
        : "",
    );
    return missing.length === 0;
  }

  const reset = useCallback(() => {
    setAnswered(new Set());
    setPrompt("");
  }, []);

  return { ready, pick, picked, check, prompt, setPrompt, reset };
}

/**
 * A step's heading. When a new step opens it takes focus, so screen readers
 * read the question, and scrolls into view if the old step left it off screen.
 */
export function StepHeading({
  ready,
  className = "",
  children,
}: {
  ready: RefObject<boolean>;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const heading = ref.current;
    if (!heading || !ready.current) return;
    heading.focus({ preventScroll: true });
    const { top } = heading.getBoundingClientRect();
    if (top >= HEADER_PX && top <= window.innerHeight * 0.6) {
      // Stop a scroll that is still running, or it carries the heading away.
      window.scrollTo({ top: window.scrollY, behavior: "instant" });
      return;
    }
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    heading.scrollIntoView({
      block: "start",
      behavior: reduced ? "auto" : "smooth",
    });
  }, [ready]);

  return (
    <h2
      ref={ref}
      tabIndex={-1}
      className={`scroll-mt-44 outline-none ${className}`}
    >
      {children}
    </h2>
  );
}

/** Says which answer is missing. Always in the page so it gets announced. */
export function StepPrompt({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  return (
    <p
      role="alert"
      className={children ? `text-[13px] font-medium ${className}` : "sr-only"}
    >
      {children}
    </p>
  );
}

/** Moves to the first field marked invalid, once React has marked it. */
export function focusFirstInvalid(form: HTMLFormElement) {
  window.requestAnimationFrame(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}

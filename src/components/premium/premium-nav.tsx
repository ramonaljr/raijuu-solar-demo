"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { SolvaleLogo } from "@/components/solvale-logo";

const NAV_LINKS = [
  { href: "#about", label: "About" },
  { href: "#services", label: "Services" },
  { href: "#energy-flow", label: "24h Flow" },
  { href: "#savings", label: "Savings" },
  { href: "#projects", label: "Projects" },
  { href: "#insights", label: "Insights" },
] as const;

export function PremiumNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>("");
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  useEffect(() => {
    const ids = NAV_LINKS.map((link) => link.href.slice(1));
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.1, 0.25, 0.5] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-40 px-4 sm:top-4 sm:px-6">
      <div className="pointer-events-auto relative mx-auto flex h-[64px] max-w-7xl items-center justify-between overflow-hidden rounded-xl border border-line bg-white/95 px-4 shadow-[0_12px_34px_-18px_rgba(0,0,0,0.22)] backdrop-blur-md sm:px-5">
        <Link
          href="/"
          aria-label="Solvale Solar home"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint"
        >
          <SolvaleLogo tone="dark" />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeId === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                className={`relative rounded-md px-3 py-1.5 text-[13.5px] font-medium tracking-[-0.01em] transition-colors ${
                  isActive ? "text-obsidian" : "text-ink/70 hover:text-ink"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-md bg-surface"
                  />
                )}
                <span>{link.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/funnel"
            className="group hidden items-center gap-2 rounded-[4px] bg-mint py-1.5 pl-4 pr-1.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-obsidian transition-colors hover:bg-mint-hover sm:inline-flex"
          >
            <span>Start a project</span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] bg-white text-obsidian">
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>

          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="premium-mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-line text-ink transition-colors hover:bg-surface lg:hidden"
          >
            {menuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* 2px Mint Scroll-Progress Hairline */}
        <motion.div
          aria-hidden="true"
          style={{ scaleX: smoothProgress, transformOrigin: "left" }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-mint"
        />
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="premium-mobile-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="pointer-events-auto mx-auto mt-2 max-w-7xl overflow-hidden rounded-xl border border-line bg-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.3)] lg:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col gap-1 p-3"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink/85 transition-colors hover:bg-surface hover:text-ink"
                >
                  {link.label}
                </a>
              ))}
              <Link
                href="/funnel"
                onClick={() => setMenuOpen(false)}
                className="mt-2 inline-flex items-center justify-between rounded-[4px] bg-mint py-2 pl-4 pr-2 text-xs font-semibold uppercase tracking-[0.04em] text-obsidian"
              >
                <span>Start a project</span>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] bg-white text-obsidian">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

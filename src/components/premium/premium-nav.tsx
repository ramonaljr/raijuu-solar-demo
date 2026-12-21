"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { SolvaleLogo } from "@/components/solvale-logo";

const NAV_LINKS = [
  { href: "#energy-flow", label: "24h Flow" },
  { href: "#savings", label: "Savings" },
  { href: "#hardware", label: "Hardware" },
  { href: "#projects", label: "Projects" },
  { href: "#how-it-works", label: "Process" },
  { href: "#faq", label: "FAQ" },
] as const;

export function PremiumNav() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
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
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        scrolled
          ? "border-b border-stone-border bg-limestone/92 text-basalt shadow-[0_10px_34px_-22px_rgba(18,22,25,0.28)] backdrop-blur-xl"
          : "border-b border-white/10 bg-basalt/20 text-limestone backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
        <Link
          href="/"
          aria-label="Solvale Solar home"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-solar-amber focus-visible:ring-offset-2 focus-visible:ring-offset-transparent rounded-md"
        >
          <SolvaleLogo tone={scrolled ? "dark" : "light"} />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`text-[13.5px] font-medium tracking-[-0.01em] transition-colors ${
                scrolled
                  ? "text-ink/75 hover:text-basalt"
                  : "text-limestone/85 hover:text-white"
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/funnel"
            className="hidden items-center gap-1.5 rounded-full bg-solar-amber px-4 py-2 text-[13px] font-semibold tracking-[-0.01em] text-basalt transition-all hover:bg-solar-amber-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-solar-amber focus-visible:ring-offset-2 sm:inline-flex"
          >
            Get estimate
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="premium-mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors lg:hidden ${
              scrolled
                ? "border-stone-border text-basalt hover:bg-warm-stone"
                : "border-white/20 text-limestone hover:bg-white/10"
            }`}
          >
            {menuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="premium-mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-stone-border bg-limestone text-basalt lg:hidden"
          >
            <nav
              aria-label="Mobile navigation"
              className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-4 sm:px-8"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink/85 transition-colors hover:bg-warm-stone hover:text-basalt"
                >
                  {link.label}
                </a>
              ))}
              <Link
                href="/funnel"
                onClick={() => setMenuOpen(false)}
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-full bg-solar-amber px-4 py-2.5 text-sm font-semibold text-basalt transition-colors hover:bg-solar-amber-soft"
              >
                Get estimate
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

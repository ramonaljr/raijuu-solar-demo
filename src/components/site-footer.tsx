"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SolvaleLogo } from "@/components/solvale-logo";
import { BRAND } from "@/lib/solvale-data";
import { useHostBrand } from "@/lib/use-host-brand";

interface SiteFooterProps {
  tone?: "dark" | "light";
}

export function SiteFooter({ tone = "dark" }: SiteFooterProps) {
  const isDark = tone === "dark";
  const hostBrand = useHostBrand();

  return (
    <footer
      className={`border-t pb-28 pt-16 sm:pt-20 ${
        isDark
          ? "border-basalt-border bg-basalt text-limestone"
          : "border-stone-border bg-warm-stone text-ink"
      }`}
    >
      <div className="mx-auto max-w-7xl px-6 sm:px-10">
        <div className="grid gap-12 pb-12 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-5">
            <SolvaleLogo tone={isDark ? "light" : "dark"} />
            <p
              className={`mt-5 max-w-sm text-sm leading-relaxed ${
                isDark ? "text-muted-inverse" : "text-muted-ink"
              }`}
            >
              {BRAND.subheadline}
            </p>
            <p
              className={`mt-4 font-mono text-[11px] uppercase tracking-[0.14em] ${
                isDark ? "text-limestone/50" : "text-muted-ink/80"
              }`}
            >
              {BRAND.serviceArea}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3
                className={`font-mono text-[11px] uppercase tracking-[0.16em] ${
                  isDark ? "text-limestone/50" : "text-muted-ink"
                }`}
              >
                Demo Views
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <Link
                    href="/basic"
                    className={`transition-colors ${
                      isDark
                        ? "text-limestone/80 hover:text-solar-amber"
                        : "text-ink/80 hover:text-solar-amber-deep"
                    }`}
                  >
                    Basic Website
                  </Link>
                </li>
                <li>
                  <Link
                    href="/"
                    className={`transition-colors ${
                      isDark
                        ? "text-limestone/80 hover:text-solar-amber"
                        : "text-ink/80 hover:text-solar-amber-deep"
                    }`}
                  >
                    Premium Showcase
                  </Link>
                </li>
                <li>
                  <Link
                    href="/funnel"
                    className={`transition-colors ${
                      isDark
                        ? "text-limestone/80 hover:text-solar-amber"
                        : "text-ink/80 hover:text-solar-amber-deep"
                    }`}
                  >
                    Lead Funnel
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3
                className={`font-mono text-[11px] uppercase tracking-[0.16em] ${
                  isDark ? "text-limestone/50" : "text-muted-ink"
                }`}
              >
                Contact (Demo)
              </h3>
              <ul
                className={`mt-4 space-y-2.5 text-sm ${
                  isDark ? "text-limestone/80" : "text-ink/80"
                }`}
              >
                <li>{BRAND.phone}</li>
                <li className="break-all">{BRAND.email}</li>
                <li className={isDark ? "text-muted-inverse" : "text-muted-ink"}>
                  {BRAND.hours}
                </li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3
                className={`font-mono text-[11px] uppercase tracking-[0.16em] ${
                  isDark ? "text-limestone/50" : "text-muted-ink"
                }`}
              >
                Built By
              </h3>
              <p
                className={`mt-4 text-sm leading-relaxed ${
                  isDark ? "text-muted-inverse" : "text-muted-ink"
                }`}
              >
                Want this system customized for your solar or home-service team?
              </p>
              <a
                href={hostBrand.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`mt-3 inline-flex items-center gap-1 text-sm font-medium transition-colors ${
                  isDark
                    ? "text-solar-amber hover:text-solar-amber-soft"
                    : "text-solar-amber-deep hover:text-ink"
                }`}
              >
                Book a build
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div
          className={`flex flex-col gap-3 border-t pt-6 text-xs sm:flex-row sm:items-center sm:justify-between ${
            isDark
              ? "border-basalt-border text-limestone/55"
              : "border-stone-border text-muted-ink"
          }`}
        >
          <p>
            Fictional brand &amp; illustrative metrics · {BRAND.license}
          </p>
          <p>
            Concept Demo by{" "}
            <a
              href={hostBrand.homeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`underline underline-offset-4 transition-colors ${
                isDark
                  ? "text-limestone/85 hover:text-solar-amber"
                  : "text-ink hover:text-solar-amber-deep"
              }`}
            >
              {hostBrand.label}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

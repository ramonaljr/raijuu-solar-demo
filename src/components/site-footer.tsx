"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { SolvaleLogo } from "@/components/solvale-logo";
import { BRAND } from "@/lib/solvale-data";
import { useHostBrand } from "@/lib/use-host-brand";

interface SiteFooterProps {
  tone?: "dark" | "light";
}

export function SiteFooter({ tone = "dark" }: SiteFooterProps) {
  const hostBrand = useHostBrand();
  const isLight = tone === "light";
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  function handleSubscribe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim().includes("@")) return;
    setSubscribed(true);
    setEmail("");
  }

  return (
    <footer
      className={`pb-28 pt-16 sm:pt-20 ${
        isLight
          ? "border-t border-line bg-surface text-ink"
          : "bg-obsidian text-white"
      }`}
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="grid gap-12 pb-14 lg:grid-cols-12 lg:gap-10">
          {/* Left: Brand + Newsletter Card (Solvance signature) */}
          <div className="lg:col-span-5">
            <SolvaleLogo tone={isLight ? "dark" : "light"} accent={!isLight} />
            <p
              className={`mt-5 max-w-sm text-sm leading-relaxed ${
                isLight ? "text-muted-ink" : "text-white/65"
              }`}
            >
              Get practical guides on solar sizing, battery storage, EV charging, and local utility incentives. Zero spam.
            </p>

            {subscribed ? (
              <div
                className={`mt-5 flex max-w-sm items-center gap-2 rounded-[6px] border px-4 py-3 text-xs font-medium ${
                  isLight
                    ? "border-mint-deep/30 bg-white text-mint-deep"
                    : "border-mint/40 bg-mint/10 text-mint"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Subscribed in demo mode — no real emails sent.
              </div>
            ) : (
              <form
                onSubmit={handleSubscribe}
                className="mt-5 flex max-w-sm flex-col gap-2.5"
              >
                <label htmlFor="footer-newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="footer-newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className={`w-full rounded-[6px] border px-4 py-3 text-sm outline-none transition-colors ${
                    isLight
                      ? "border-line bg-white text-ink placeholder:text-muted-ink/60 focus:border-ink"
                      : "border-white/15 bg-white text-obsidian placeholder:text-black/45 focus:border-mint"
                  }`}
                />
                <button
                  type="submit"
                  className="w-full rounded-[6px] bg-mint px-4 py-3 text-sm font-semibold text-obsidian transition-colors hover:bg-mint-hover"
                >
                  Subscribe
                </button>
              </form>
            )}

            <p
              className={`mt-3 text-xs ${
                isLight ? "text-muted-ink" : "text-white/45"
              }`}
            >
              {BRAND.serviceArea} · Simulated demo form
            </p>
          </div>

          {/* Right: 3 Clean Link Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:pl-10">
            <div>
              <h3
                className={`font-mono text-[12px] font-medium uppercase tracking-[0.14em] ${
                  isLight ? "text-muted-ink" : "text-white/45"
                }`}
              >
                Explore
              </h3>
              <ul className="mt-4 space-y-3 text-sm">
                {[
                  { href: "/#about", label: "About" },
                  { href: "/#services", label: "Services" },
                  { href: "/#energy-flow", label: "24h Flow" },
                  { href: "/#savings", label: "Calculator" },
                  { href: "/#projects", label: "Projects" },
                  { href: "/#insights", label: "Insights" },
                ].map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`transition-colors ${
                        isLight
                          ? "text-ink/80 hover:text-mint-deep"
                          : "text-white/75 hover:text-mint"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3
                className={`font-mono text-[12px] font-medium uppercase tracking-[0.14em] ${
                  isLight ? "text-muted-ink" : "text-white/45"
                }`}
              >
                Demo Tiers
              </h3>
              <ul className="mt-4 space-y-3 text-sm">
                <li>
                  <Link
                    href="/basic"
                    className={`transition-colors ${
                      isLight
                        ? "text-ink/80 hover:text-mint-deep"
                        : "text-white/75 hover:text-mint"
                    }`}
                  >
                    Basic Website
                  </Link>
                </li>
                <li>
                  <Link
                    href="/"
                    className={`transition-colors ${
                      isLight
                        ? "text-ink/80 hover:text-mint-deep"
                        : "text-white/75 hover:text-mint"
                    }`}
                  >
                    Premium Showcase
                  </Link>
                </li>
                <li>
                  <Link
                    href="/funnel"
                    className={`transition-colors ${
                      isLight
                        ? "text-ink/80 hover:text-mint-deep"
                        : "text-white/75 hover:text-mint"
                    }`}
                  >
                    Funnel + CRM Demo
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3
                className={`font-mono text-[12px] font-medium uppercase tracking-[0.14em] ${
                  isLight ? "text-muted-ink" : "text-white/45"
                }`}
              >
                Contact (Demo)
              </h3>
              <ul
                className={`mt-4 space-y-3 text-sm ${
                  isLight ? "text-ink/80" : "text-white/75"
                }`}
              >
                <li className="font-mono text-[13px] tabular-nums">
                  {BRAND.phone}
                </li>
                <li className="break-all">{BRAND.email}</li>
                <li className={isLight ? "text-muted-ink" : "text-white/50"}>
                  {BRAND.hours}
                </li>
                <li>
                  <a
                    href={hostBrand.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`font-semibold underline underline-offset-4 transition-colors ${
                      isLight
                        ? "text-mint-deep hover:text-ink"
                        : "text-mint hover:text-white"
                    }`}
                  >
                    Book this build →
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div
          className={`flex flex-col gap-3 border-t pt-6 text-xs sm:flex-row sm:items-center sm:justify-between ${
            isLight
              ? "border-line text-muted-ink"
              : "border-white/10 text-white/50"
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
                isLight
                  ? "text-ink hover:text-mint-deep"
                  : "text-white/85 hover:text-mint"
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

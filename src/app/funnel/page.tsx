import { Suspense } from "react";
import type { Metadata } from "next";
import { Phone, ShieldCheck, Star, Zap } from "lucide-react";
import { FunnelFlow } from "@/components/funnel/funnel-flow";
import { SiteFooter } from "@/components/site-footer";
import { SolvaleLogo } from "@/components/solvale-logo";
import { BRAND } from "@/lib/solvale-data";

export const metadata: Metadata = {
  title: `${BRAND.name} — Free 2-Minute Solar Qualification (Concept Demo)`,
  description: `Interactive ad-conversion lead qualifier and live speed-to-lead automation preview for ${BRAND.name}.`,
};

function FunnelSkeleton() {
  return (
    <div className="rounded-2xl border border-basalt-border bg-basalt-elevated p-8">
      <div className="h-2 w-40 rounded-full bg-white/10" />
      <div className="mt-4 h-1.5 w-full rounded-full bg-white/10" />
      <div className="mt-8 h-8 w-3/4 rounded-lg bg-white/10" />
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="h-28 rounded-xl bg-white/5" />
        <div className="h-28 rounded-xl bg-white/5" />
        <div className="h-28 rounded-xl bg-white/5" />
      </div>
    </div>
  );
}

export default function FunnelPage() {
  return (
    <div className="min-h-screen bg-basalt text-limestone">
      {/* Zero-Navigation Conversion Header */}
      <header className="sticky top-0 z-40 border-b border-basalt-border bg-basalt/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <SolvaleLogo tone="light" />

          <span className="hidden items-center gap-2 rounded-full border border-solar-amber/30 bg-amber-glow px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-solar-amber-soft md:inline-flex">
            <span
              className="h-1.5 w-1.5 rounded-full bg-solar-amber"
              aria-hidden="true"
            />
            Free 2-Minute Solar Qualification
          </span>

          <a
            href={`tel:${BRAND.phone.replace(/\D/g, "")}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-basalt-border bg-basalt-elevated px-3.5 py-1.5 font-mono text-xs tabular-nums text-limestone transition-colors hover:border-solar-amber/50 hover:text-solar-amber"
          >
            <Phone className="h-3.5 w-3.5 text-solar-amber" aria-hidden="true" />
            <span>{BRAND.phone}</span>
          </a>
        </div>
      </header>

      <main className="amber-glow-surface">
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
          {/* Focused Single-Offer Hero */}
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-solar-amber/30 bg-amber-glow px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-solar-amber-soft md:hidden">
              Free 2-Minute Solar Qualification
            </p>

            <h1 className="mt-4 font-serif text-4xl font-normal leading-[1.06] tracking-[-0.02em] text-limestone sm:text-5xl md:mt-0">
              See your solar savings &amp; battery fit in{" "}
              <span className="italic text-solar-amber-soft">60 seconds.</span>
            </h1>

            <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-muted-inverse sm:text-base">
              Answer 4 quick questions for an instant system estimate—then watch the automated lead-scoring, CRM webhook, and SMS follow-up fire live.
            </p>

            {/* Trust Strip */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-limestone/80">
              <span className="inline-flex items-center gap-1.5">
                <Star
                  className="h-3.5 w-3.5 fill-solar-amber text-solar-amber"
                  aria-hidden="true"
                />
                <span className="font-mono tabular-nums">640+</span> installs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-solar-amber" aria-hidden="true" />
                &lt; 60 sec simulated SMS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-solar-amber"
                  aria-hidden="true"
                />
                25-yr warranty · No spam
              </span>
            </div>
          </div>

          {/* Interactive 4-Step Qualifier + Live Automation Preview */}
          <div className="mx-auto mt-9 max-w-5xl">
            <Suspense fallback={<FunnelSkeleton />}>
              <FunnelFlow />
            </Suspense>
          </div>
        </section>
      </main>

      <SiteFooter tone="dark" />
    </div>
  );
}

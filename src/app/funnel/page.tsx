import { Suspense } from "react";
import type { Metadata } from "next";
import { Phone, ShieldCheck, Star, Zap } from "lucide-react";
import { FunnelWorkspace } from "@/components/funnel/funnel-workspace";
import { SiteFooter } from "@/components/site-footer";
import { SolvaleLogo } from "@/components/solvale-logo";
import { BRAND } from "@/lib/solvale-data";

export const metadata: Metadata = {
  title: `${BRAND.name} — Lead Funnel & Interactive GHL CRM Demo`,
  description: `See both sides of a high-converting solar acquisition system: the front-end 60-second qualifier funnel and the back-end GoHighLevel CRM & automation dashboard.`,
};

function WorkspaceSkeleton() {
  return (
    <div className="mx-auto max-w-5xl rounded-2xl border border-white/12 bg-obsidian-elevated p-8">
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
    <div className="min-h-screen bg-obsidian text-white">
      {/* Focused Solvance Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-obsidian/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <SolvaleLogo tone="light" accent />

          <span className="hidden items-center gap-2 rounded-full border border-mint/30 bg-forest/60 px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-mint md:inline-flex">
            <span
              className="h-2 w-2 rounded-[2px] bg-mint"
              aria-hidden="true"
            />
            Funnel + GHL CRM Demo
          </span>

          <a
            href={`tel:${BRAND.phone.replace(/\D/g, "")}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-[4px] border border-white/15 bg-obsidian-elevated px-3.5 py-1.5 font-mono text-xs tabular-nums text-white transition-colors hover:border-mint/60 hover:text-mint"
          >
            <Phone className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
            <span>{BRAND.phone}</span>
          </a>
        </div>
      </header>

      <main className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
          style={{
            background:
              "radial-gradient(55% 65% at 50% 0%, rgba(1,240,145,0.14) 0%, rgba(5,5,5,0) 75%)",
          }}
        />

        <section className="relative mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
          {/* Focused Hero */}
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">
              <span
                className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                aria-hidden="true"
              />
              Website + Funnel + CRM Automation
            </div>

            <h1 className="mt-4 text-[clamp(2.25rem,4.6vw,3.65rem)] font-semibold leading-[1.05] tracking-[-0.035em] text-white">
              One system: <span className="text-mint">Customer Funnel</span> to{" "}
              <span className="text-white">GHL CRM.</span>
            </h1>

            <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
              Submit the 60-second solar qualifier as a homeowner—then toggle
              to the business-owner CRM dashboard to see the deal land, score,
              and fire SMS follow-up live.
            </p>

            {/* Trust Strip */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <Star
                  className="h-3.5 w-3.5 fill-mint text-mint"
                  aria-hidden="true"
                />
                <span className="font-mono tabular-nums">640+</span> installs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                &lt; 60 sec simulated SMS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-mint"
                  aria-hidden="true"
                />
                Simulated GHL + n8n pipeline
              </span>
            </div>
          </div>

          {/* Interactive Customer Funnel + GHL CRM Workspace */}
          <div className="mt-10">
            <Suspense fallback={<WorkspaceSkeleton />}>
              <FunnelWorkspace />
            </Suspense>
          </div>
        </section>
      </main>

      <SiteFooter tone="dark" />
    </div>
  );
}

import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { EnergySimulator } from "@/components/premium/energy-simulator";
import { HardwareShowcase } from "@/components/premium/hardware-showcase";
import { HeroScrub } from "@/components/premium/hero-scrub";
import { Installations } from "@/components/premium/installations";
import { PremiumNav } from "@/components/premium/premium-nav";
import { PremiumShell } from "@/components/premium/premium-shell";
import { ProcessFaq } from "@/components/premium/process-faq";
import { SavingsCalculator } from "@/components/premium/savings-calculator";
import { BRAND } from "@/lib/solvale-data";

export const metadata: Metadata = {
  title: `${BRAND.name} — Flagship Solar & Storage Experience (Concept Demo)`,
  description: BRAND.description,
};

export default function PremiumHomePage() {
  return (
    <PremiumShell>
      <div className="min-h-screen bg-limestone text-ink">
        <PremiumNav />
        <main>
          <HeroScrub />
          <EnergySimulator />
          <SavingsCalculator />
          <HardwareShowcase />
          <Installations />
          <ProcessFaq />
        </main>
        <SiteFooter tone="dark" />
      </div>
    </PremiumShell>
  );
}

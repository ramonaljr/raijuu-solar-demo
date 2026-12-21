import type { Metadata } from "next";
import { PremiumShell } from "@/components/premium/premium-shell";
import { PremiumNav } from "@/components/premium/premium-nav";
import { HeroScrub } from "@/components/premium/hero-scrub";
import { AboutSpaces } from "@/components/premium/about-spaces";
import { ServicesForest } from "@/components/premium/services-forest";
import { WhyChoose } from "@/components/premium/why-choose";
import { EnergySimulator } from "@/components/premium/energy-simulator";
import { SavingsCalculator } from "@/components/premium/savings-calculator";
import { Installations } from "@/components/premium/installations";
import { ProcessFaq } from "@/components/premium/process-faq";
import { SiteFooter } from "@/components/site-footer";
import { BRAND } from "@/lib/solvale-data";

export const metadata: Metadata = {
  title: `${BRAND.name} — Clean Energy, Battery Storage & EV Charging (Premium Demo)`,
  description: BRAND.description,
};

export default function HomePage() {
  return (
    <PremiumShell>
      <div className="min-h-screen bg-canvas text-ink">
        <PremiumNav />
        <main>
          <HeroScrub />
          <AboutSpaces />
          <ServicesForest />
          <WhyChoose />
          <EnergySimulator />
          <SavingsCalculator />
          <Installations />
          <ProcessFaq />
        </main>
        <SiteFooter tone="dark" />
      </div>
    </PremiumShell>
  );
}

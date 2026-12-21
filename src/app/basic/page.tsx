import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BatteryCharging,
  Building2,
  Check,
  Clock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { BasicContactForm } from "@/components/basic/basic-contact-form";
import { SiteFooter } from "@/components/site-footer";
import { SolvaleLogo } from "@/components/solvale-logo";
import {
  BRAND,
  INSTALLATIONS,
  MEDIA,
  PROCESS_STEPS,
  REVIEWS,
} from "@/lib/solvale-data";

export const metadata: Metadata = {
  title: `${BRAND.name} — Basic Website Brochure (Concept Demo)`,
  description: `Restrained single-page brochure website concept for ${BRAND.name}.`,
};

const BASIC_SERVICES = [
  {
    id: "residential",
    icon: Sun,
    title: "Residential Rooftop Solar",
    description:
      "Flush matte-black solar arrays designed around clean rooflines, concealed attic conduit, and 25-year performance warranties.",
    items: [
      "Custom shade & utility offset study",
      "HOA packets & city permits handled",
      "Flashed, leak-free rafter attachments",
    ],
  },
  {
    id: "storage",
    icon: BatteryCharging,
    title: "Whole-Home Battery Backup",
    description:
      "Quiet wall-mounted LFP battery stacks that keep refrigeration, Wi-Fi, lighting, and cooling online during neighborhood outages.",
    items: [
      "15 kWh – 45 kWh modular storage",
      "Automatic sub-second grid transfer",
      "Peak-tariff evening discharge modes",
    ],
  },
  {
    id: "commercial",
    icon: Building2,
    title: "Commercial Roof Arrays",
    description:
      "Ballasted zero-penetration rooftop systems built for offices, studios, and fulfillment facilities looking to trim summer demand fees.",
    items: [
      "Membrane-safe flat-roof engineering",
      "Demand-charge shaving schedules",
      "Depreciation & ROI reporting package",
    ],
  },
] as const;

const PROJECT_IMAGE_OVERRIDES = [
  {
    image: MEDIA.BATTERY_IMAGE,
    alt: "Minimalist matte-basalt wall-mounted home battery unit installed on a smooth concrete garage wall",
  },
  {
    image: MEDIA.COMMERCIAL_IMAGE,
    alt: "Aerial architectural view of commercial rooftop lined with geometric rows of matte-black solar panels",
  },
  {
    image: MEDIA.EVENING_IMAGE,
    alt: "Contemporary glass and limestone home glowing warmly at dusk beneath a subtle roof solar array",
  },
] as const;

export default function BasicPage() {
  const featuredProjects = INSTALLATIONS.slice(0, 3).map((project, index) => ({
    ...project,
    displayImage: PROJECT_IMAGE_OVERRIDES[index]?.image ?? project.image,
    displayAlt: PROJECT_IMAGE_OVERRIDES[index]?.alt ?? project.imageAlt,
  }));

  const featuredReviews = REVIEWS.slice(0, 3);

  return (
    <div className="min-h-screen bg-limestone text-ink">
      {/* Simple Brochure Header */}
      <header className="sticky top-0 z-40 border-b border-stone-border bg-limestone/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <a href="#top" className="shrink-0" aria-label={`${BRAND.name} home`}>
            <SolvaleLogo tone="dark" />
          </a>

          <nav
            aria-label="Page sections"
            className="hidden items-center gap-7 text-sm text-muted-ink md:flex"
          >
            <a href="#services" className="transition-colors hover:text-ink">
              Services
            </a>
            <a href="#projects" className="transition-colors hover:text-ink">
              Projects
            </a>
            <a href="#reviews" className="transition-colors hover:text-ink">
              Reviews
            </a>
            <a href="#contact" className="transition-colors hover:text-ink">
              Contact
            </a>
          </nav>

          <a
            href="#contact"
            className="shrink-0 rounded-lg bg-basalt px-4 py-2 text-xs font-semibold text-limestone transition-colors hover:bg-basalt-elevated sm:text-sm"
          >
            Request quote
          </a>
        </div>
      </header>

      <main id="top">
        {/* Static Architectural Hero */}
        <section className="relative flex min-h-[540px] items-center overflow-hidden border-b border-stone-border bg-basalt sm:min-h-[600px]">
          <img
            src={MEDIA.HERO_POSTER}
            alt="Modern limestone residence with matte-black rooftop solar array in warm golden-hour sunlight"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(18,22,25,0.9) 0%, rgba(18,22,25,0.72) 48%, rgba(18,22,25,0.22) 100%)",
            }}
          />

          <div className="relative z-10 mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
            <div className="max-w-xl text-limestone">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-basalt/55 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-limestone/85">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-solar-amber"
                  aria-hidden="true"
                />
                {BRAND.serviceArea}
              </p>

              <h1 className="mt-5 font-serif text-4xl font-normal leading-[1.06] tracking-[-0.02em] text-limestone sm:text-5xl lg:text-6xl">
                Dependable solar &amp; battery storage for modern homes.
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-limestone/80 sm:text-lg">
                Licensed in-house installation, transparent written proposals, and clean architectural finishes backed by a 25-year warranty.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#contact"
                  className="inline-flex items-center gap-2 rounded-lg bg-solar-amber px-5 py-3 text-sm font-semibold text-basalt transition-colors hover:bg-solar-amber-soft"
                >
                  Request a free quote
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#projects"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-basalt/45 px-5 py-3 text-sm font-medium text-limestone transition-colors hover:bg-white/10"
                >
                  View recent projects
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Credibility / Key Numbers Strip */}
        <section className="border-b border-stone-border bg-warm-stone">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-stone-border px-5 sm:px-8 lg:grid-cols-4 lg:divide-x">
            {BRAND.stats.map((stat) => (
              <div
                key={stat.label}
                className="py-6 pr-4 lg:px-6 lg:first:pl-0 lg:last:pr-0"
              >
                <p className="font-mono text-2xl font-medium tracking-[-0.03em] tabular-nums text-ink sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 text-sm font-medium text-ink">{stat.label}</p>
                <p className="mt-0.5 text-xs text-muted-ink">{stat.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Services */}
        <section id="services" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-solar-amber-deep">
                Services
              </p>
              <h2 className="mt-2 font-serif text-3xl font-normal tracking-[-0.02em] text-ink sm:text-4xl">
                Straightforward engineering from audit to turn-on.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-ink">
                Every residential and commercial install is designed, permitted, and mounted by our own Central Texas crew.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {BASIC_SERVICES.map((service) => {
                const Icon = service.icon;
                return (
                  <article
                    key={service.id}
                    className="flex flex-col rounded-xl border border-stone-border bg-white p-7 transition-colors hover:border-ink/30"
                  >
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-border bg-limestone text-solar-amber-deep">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-serif text-2xl font-normal tracking-[-0.015em] text-ink">
                      {service.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-ink">
                      {service.description}
                    </p>
                    <ul className="mt-5 space-y-2 border-t border-stone-border pt-5 text-sm text-ink/85">
                      {service.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-solar-amber-deep"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Completed Projects */}
        <section
          id="projects"
          className="scroll-mt-20 border-y border-stone-border bg-warm-stone py-20 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-solar-amber-deep">
                  Completed Projects
                </p>
                <h2 className="mt-2 font-serif text-3xl font-normal tracking-[-0.02em] text-ink sm:text-4xl">
                  Recent installations across Central Texas.
                </h2>
              </div>
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-muted-ink">
                Residential &amp; Commercial
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {featuredProjects.map((project) => (
                <article
                  key={project.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-stone-border bg-white transition-colors hover:border-ink/30"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-basalt">
                    <img
                      src={project.displayImage}
                      alt={project.displayAlt}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                    <span className="absolute left-3 top-3 rounded-md bg-basalt/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-limestone backdrop-blur-sm">
                      {project.category}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-ink">
                      <span>{project.location}</span>
                      <span className="font-mono tabular-nums">
                        {project.completedYear}
                      </span>
                    </div>

                    <h3 className="mt-2 font-serif text-2xl font-normal leading-snug tracking-[-0.015em] text-ink">
                      {project.title}
                    </h3>

                    <p className="mt-2.5 text-sm leading-relaxed text-muted-ink">
                      {project.summary}
                    </p>

                    <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-stone-border pt-4 text-xs">
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-ink">
                          System
                        </dt>
                        <dd className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                          {project.systemSize}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-ink">
                          Storage
                        </dt>
                        <dd className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                          {project.storage}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-ink">
                          Est. Savings
                        </dt>
                        <dd className="mt-0.5 font-mono font-medium tabular-nums text-solar-amber-deep">
                          {project.annualSavings}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-ink">
                          Offset
                        </dt>
                        <dd className="mt-0.5 font-mono font-medium tabular-nums text-ink">
                          {project.offset}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Simple 4-Step Overview */}
        <section className="border-b border-stone-border bg-limestone py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-solar-amber-deep">
                How It Works
              </p>
              <h2 className="mt-2 font-serif text-3xl font-normal tracking-[-0.02em] text-ink">
                Four clear steps from quote to utility turn-on.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESS_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="border-t border-stone-border pt-5"
                >
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
                    <span className="text-solar-amber-deep">{item.step}</span>
                    <span className="text-muted-ink">{item.duration}</span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold tracking-[-0.01em] text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Customer Reviews */}
        <section id="reviews" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-solar-amber-deep">
                Reviews
              </p>
              <h2 className="mt-2 font-serif text-3xl font-normal tracking-[-0.02em] text-ink sm:text-4xl">
                Trusted by homeowners and facility leads.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {featuredReviews.map((review) => (
                <figure
                  key={review.id}
                  className="flex flex-col justify-between rounded-xl border border-stone-border bg-white p-7 transition-colors hover:border-ink/30"
                >
                  <div>
                    <span className="inline-block rounded-full border border-stone-border bg-limestone px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.12em] tabular-nums text-solar-amber-deep">
                      {review.metric}
                    </span>
                    <blockquote className="mt-5 font-serif text-xl font-normal leading-snug text-ink">
                      &ldquo;{review.quote}&rdquo;
                    </blockquote>
                  </div>

                  <figcaption className="mt-6 border-t border-stone-border pt-4">
                    <p className="text-sm font-semibold text-ink">
                      {review.author}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-ink">
                      {review.role} · {review.location}
                    </p>
                    <p className="mt-1 font-mono text-[11px] tabular-nums text-muted-ink/90">
                      {review.system}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Contact & Quote Request */}
        <section
          id="contact"
          className="scroll-mt-20 border-t border-stone-border bg-warm-stone py-20 sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-solar-amber-deep">
                Contact
              </p>
              <h2 className="mt-2 font-serif text-3xl font-normal tracking-[-0.02em] text-ink sm:text-4xl">
                Get an honest proposal for your roof.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-muted-ink sm:text-base">
                Share your contact details and rough electric bill range. Our estimating team prepares a clear layout and cost breakdown without door-knocking or high-pressure calls.
              </p>

              <ul className="mt-8 space-y-4 text-sm text-ink">
                <li className="flex items-start gap-3">
                  <Phone
                    className="mt-0.5 h-4 w-4 shrink-0 text-solar-amber-deep"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-mono font-medium tabular-nums">
                      {BRAND.phone}
                    </p>
                    <p className="text-xs text-muted-ink">Demo phone number</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <Mail
                    className="mt-0.5 h-4 w-4 shrink-0 text-solar-amber-deep"
                    aria-hidden="true"
                  />
                  <p className="break-all font-medium">{BRAND.email}</p>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-solar-amber-deep"
                    aria-hidden="true"
                  />
                  <p>{BRAND.serviceArea}</p>
                </li>
                <li className="flex items-start gap-3">
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-solar-amber-deep"
                    aria-hidden="true"
                  />
                  <p>{BRAND.hours}</p>
                </li>
                <li className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-solar-amber-deep"
                    aria-hidden="true"
                  />
                  <p className="text-xs text-muted-ink">{BRAND.license}</p>
                </li>
              </ul>

              <div className="mt-8 rounded-xl border border-stone-border bg-limestone/80 p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-ink">
                  Basic Tier Note
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink/85">
                  This page intentionally keeps motion and tooling restrained. Want to compare our flagship interactive site or automated lead qualifier?
                </p>
                <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1 text-ink underline underline-offset-4 transition-colors hover:text-solar-amber-deep"
                  >
                    Compare Premium Site
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/funnel"
                    className="inline-flex items-center gap-1 text-solar-amber-deep underline underline-offset-4 transition-colors hover:text-ink"
                  >
                    Try Automated Funnel
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <BasicContactForm />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter tone="light" />
    </div>
  );
}

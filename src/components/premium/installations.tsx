"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, MapPin } from "lucide-react";
import Link from "next/link";
import { INSTALLATIONS, type PropertyType } from "@/lib/solvale-data";

type FilterValue = "all" | PropertyType;

export function Installations() {
  const [filter, setFilter] = useState<FilterValue>("all");

  const visible =
    filter === "all"
      ? INSTALLATIONS
      : INSTALLATIONS.filter((item) => item.category === filter);

  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="border-t border-stone-border bg-limestone py-20 text-ink sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        {/* Header + Filter Pills */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.14 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div className="max-w-xl">
            <div className="mb-4 inline-flex items-center gap-3">
              <span className="h-px w-8 bg-solar-amber-deep" aria-hidden="true" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-solar-amber-deep">
                Selected Installations
              </span>
            </div>
            <h2
              id="projects-heading"
              className="font-serif text-[clamp(2.35rem,4.4vw,3.75rem)] font-normal leading-[1.03] tracking-[-0.025em] text-basalt"
            >
              Built across Austin&apos;s limestone ridges and{" "}
              <em className="italic text-solar-amber-deep">flat roofs.</em>
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter installations by type"
            className="inline-flex self-start rounded-full border border-stone-border bg-warm-stone p-1 md:self-auto"
          >
            {(
              [
                { value: "all", label: "All Projects" },
                { value: "residential", label: "Residential" },
                { value: "commercial", label: "Commercial" },
              ] as const
            ).map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(option.value)}
                  className={`relative rounded-full px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    active ? "text-limestone" : "text-ink/75 hover:text-basalt"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="projects-filter-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-basalt"
                    />
                  )}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Project Cards */}
        <div
          className={`mt-12 grid gap-7 ${
            visible.length === 1
              ? "grid-cols-1"
              : "grid-cols-1 lg:grid-cols-2"
          }`}
        >
          {visible.map((project, idx) => {
            const isLead = filter === "all" && idx === 0;
            return (
              <motion.article
                key={project.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{
                  duration: 0.65,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`group flex flex-col overflow-hidden rounded-[26px] border border-stone-border bg-white/80 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_28px_60px_-30px_rgba(18,22,25,0.22)] ${
                  isLead ? "lg:col-span-2 lg:grid lg:grid-cols-12" : ""
                }`}
              >
                <div
                  className={`relative overflow-hidden bg-basalt ${
                    isLead ? "lg:col-span-7" : ""
                  }`}
                >
                  <img
                    src={project.image}
                    alt={project.imageAlt}
                    className={`w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] ${
                      isLead
                        ? "aspect-[16/10] h-full lg:aspect-auto"
                        : "aspect-[16/10]"
                    }`}
                  />
                  <div className="absolute left-4 top-4 flex items-center gap-2">
                    <span className="rounded-full border border-white/20 bg-basalt/70 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-limestone backdrop-blur-md">
                      {project.category}
                    </span>
                    <span className="rounded-full border border-white/20 bg-basalt/70 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-solar-amber-soft backdrop-blur-md tabular-nums">
                      {project.completedYear}
                    </span>
                  </div>
                </div>

                <div
                  className={`flex flex-1 flex-col justify-between p-6 sm:p-8 ${
                    isLead ? "lg:col-span-5" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-ink">
                      <MapPin className="h-3.5 w-3.5 text-solar-amber-deep" aria-hidden="true" />
                      {project.location}
                    </div>
                    <h3 className="mt-2.5 font-serif text-[clamp(1.7rem,2.6vw,2.2rem)] font-normal leading-[1.08] tracking-[-0.02em] text-basalt">
                      {project.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-ink">
                      {project.summary}
                    </p>

                    <ul className="mt-5 space-y-1.5 border-t border-stone-border pt-4 text-xs text-ink/80">
                      {project.highlights.map((item) => (
                        <li key={item} className="flex items-center gap-2">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-solar-amber"
                            aria-hidden="true"
                          />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Specs Strip */}
                  <div className="mt-6 grid grid-cols-3 gap-3 border-t border-stone-border pt-5">
                    <div>
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
                        System
                      </span>
                      <span className="mt-0.5 block font-mono text-sm font-semibold text-basalt tabular-nums">
                        {project.systemSize}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
                        Storage
                      </span>
                      <span className="mt-0.5 block font-mono text-sm font-semibold text-basalt tabular-nums">
                        {project.storage}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
                        Savings
                      </span>
                      <span className="mt-0.5 block font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                        {project.annualSavings}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Quiet inline link to funnel */}
        <div className="mt-10 flex justify-center">
          <Link
            href="/funnel"
            className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.16em] text-basalt underline decoration-solar-amber decoration-2 underline-offset-8 transition-colors hover:text-solar-amber-deep"
          >
            Request a LiDAR layout for your roof
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

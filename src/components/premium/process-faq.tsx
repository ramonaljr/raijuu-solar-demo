"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Plus } from "lucide-react";
import { FAQS, MEDIA, PROCESS_STEPS, REVIEWS } from "@/lib/solvale-data";

export function ProcessFaq() {
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQS[0].id);

  return (
    <>
      {/* 1. Architectural Process Timeline (Dark Basalt Rhythm Shift) */}
      <section
        id="how-it-works"
        aria-labelledby="process-heading"
        className="relative overflow-hidden bg-basalt py-20 text-limestone sm:py-28"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 45% at 15% 0%, rgba(232,155,45,0.12) 0%, rgba(18,22,25,0) 70%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between"
          >
            <div className="max-w-xl">
              <div className="mb-4 inline-flex items-center gap-3">
                <span className="h-px w-8 bg-solar-amber" aria-hidden="true" />
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-solar-amber-soft">
                  How It Works
                </span>
              </div>
              <h2
                id="process-heading"
                className="font-serif text-[clamp(2.35rem,4.4vw,3.75rem)] font-normal leading-[1.03] tracking-[-0.025em]"
              >
                From roof scan to live{" "}
                <em className="italic text-solar-amber-soft">reserve power</em>{" "}
                in four steps.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-inverse">
              In-house engineering, structural permits, and white-glove
              installation with zero subcontractor hand-offs.
            </p>
          </motion.div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((item, idx) => (
              <motion.article
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{
                  duration: 0.6,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex flex-col justify-between rounded-2xl border border-basalt-border bg-basalt-elevated/80 p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-2xl font-medium text-solar-amber tabular-nums">
                      {item.step}
                    </span>
                    <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-limestone/75">
                      {item.duration}
                    </span>
                  </div>
                  <h3 className="mt-6 text-[17px] font-semibold tracking-[-0.015em] text-limestone">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-inverse">
                    {item.description}
                  </p>
                </div>
                <div className="mt-6 border-t border-white/10 pt-4 font-mono text-[10.5px] uppercase tracking-[0.14em] text-solar-amber-soft/90">
                  {item.deliverable}
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Homeowner & Commercial Reviews (Warm Limestone) */}
      <section
        aria-labelledby="reviews-heading"
        className="bg-warm-stone py-20 text-ink sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl"
          >
            <div className="mb-4 inline-flex items-center gap-3">
              <span className="h-px w-8 bg-solar-amber-deep" aria-hidden="true" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-solar-amber-deep">
                Owner Outcomes
              </span>
            </div>
            <h2
              id="reviews-heading"
              className="font-serif text-[clamp(2.3rem,4.2vw,3.6rem)] font-normal leading-[1.03] tracking-[-0.025em] text-basalt"
            >
              Measured in lowered bills and{" "}
              <em className="italic text-solar-amber-deep">quiet blackouts.</em>
            </h2>
          </motion.div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {REVIEWS.map((review, idx) => (
              <motion.figure
                key={review.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{
                  duration: 0.6,
                  delay: idx * 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex flex-col justify-between rounded-[24px] border border-stone-border bg-limestone p-7 sm:p-8"
              >
                <div>
                  <span className="inline-flex rounded-full bg-solar-amber/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-solar-amber-deep tabular-nums">
                    {review.metric}
                  </span>
                  <blockquote className="mt-5 font-serif text-[clamp(1.3rem,2vw,1.62rem)] leading-[1.32] tracking-[-0.015em] text-basalt">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </div>

                <figcaption className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-stone-border pt-5">
                  <div>
                    <div className="text-sm font-semibold text-basalt">
                      {review.author}
                    </div>
                    <div className="text-xs text-muted-ink">
                      {review.role} · {review.location}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-muted-ink tabular-nums">
                    {review.system}
                  </span>
                </figcaption>
              </motion.figure>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Accessible FAQ Accordion (Limestone) */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-stone-border bg-limestone py-20 text-ink sm:py-28"
      >
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="text-center"
          >
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-solar-amber-deep">
              Frequently Asked
            </span>
            <h2
              id="faq-heading"
              className="mt-3 font-serif text-[clamp(2.3rem,4.2vw,3.5rem)] font-normal leading-[1.04] tracking-[-0.025em] text-basalt"
            >
              Clear answers before you{" "}
              <em className="italic text-solar-amber-deep">book a scan.</em>
            </h2>
          </motion.div>

          <div className="mt-12 divide-y divide-stone-border border-y border-stone-border">
            {FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              const panelId = `${faq.id}-panel`;
              const buttonId = `${faq.id}-button`;

              return (
                <div key={faq.id}>
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="flex w-full items-center justify-between gap-6 py-5 text-left transition-colors hover:text-solar-amber-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-solar-amber focus-visible:ring-offset-2 sm:py-6"
                    >
                      <span className="text-[16px] font-semibold tracking-[-0.015em] text-basalt sm:text-[17.5px]">
                        {faq.question}
                      </span>
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-border text-basalt transition-transform duration-300 ${
                          isOpen ? "rotate-45 border-solar-amber bg-solar-amber text-basalt" : ""
                        }`}
                        aria-hidden="true"
                      >
                        <Plus className="h-4 w-4" />
                      </span>
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-6 pr-12 text-[15px] leading-relaxed text-muted-ink">
                          {faq.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Final Architectural Conversion Band */}
      <section
        aria-labelledby="final-cta-heading"
        className="relative overflow-hidden bg-basalt py-24 text-limestone sm:py-32"
      >
        <img
          src={MEDIA.EVENING_IMAGE}
          alt="Contemporary limestone house glowing at blue hour under a flush Solvale rooftop array"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(18,22,25,0.72) 0%, rgba(18,22,25,0.62) 50%, rgba(18,22,25,0.92) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(50% 50% at 50% 50%, rgba(232,155,45,0.16) 0%, rgba(18,22,25,0) 70%)",
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto max-w-3xl px-5 text-center sm:px-8"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-basalt/55 px-4 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-solar-amber-soft backdrop-blur-md">
            60-Second Qualification Demo
          </span>
          <h2
            id="final-cta-heading"
            className="mt-6 font-serif text-[clamp(2.6rem,5.4vw,4.6rem)] font-normal leading-[1.0] tracking-[-0.025em]"
          >
            Own your power{" "}
            <em className="italic text-solar-amber-soft">before the next</em>{" "}
            rate hike.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-limestone/80">
            Step through the live ad-to-booking funnel to see instant lead
            scoring, webhook payload generation, and automated SMS dispatch.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/funnel"
              className="group inline-flex items-center gap-2 rounded-full bg-solar-amber px-7 py-4 text-sm font-semibold tracking-[-0.01em] text-basalt shadow-[0_18px_44px_-14px_rgba(232,155,45,0.65)] transition-all hover:bg-solar-amber-soft"
            >
              Start your solar estimate
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/basic"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-basalt/45 px-7 py-4 text-sm font-medium text-limestone backdrop-blur-md transition-colors hover:border-white/50 hover:bg-white/10"
            >
              Compare basic website
            </Link>
          </div>
        </motion.div>
      </section>
    </>
  );
}

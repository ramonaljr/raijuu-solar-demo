"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowRight, Plus } from "lucide-react";
import { FAQS, INSIGHTS_POSTS, REVIEWS } from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

export function ProcessFaq() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQS[0].id);
  const ctaRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { scrollYProgress } = useScroll({
    target: ctaRef,
    offset: ["start end", "end start"],
  });
  const glowY = useTransform(scrollYProgress, [0, 1], [-24, 24]);

  return (
    <>
      {/* 1. Insights & Updates (Solvance Editorial 3-Col Cards) */}
      <section
        id="insights"
        aria-labelledby="insights-heading"
        className="border-t border-line bg-surface/60 py-20 text-ink sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
          >
            <div>
              <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink/75">
                <span
                  className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                  aria-hidden="true"
                />
                Insights
              </div>
              <h2
                id="insights-heading"
                className="mt-3 text-[clamp(2.1rem,3.8vw,3.1rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-ink"
              >
                Insights &amp; updates
              </h2>
            </div>
            <Link
              href="/funnel"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition-colors hover:text-mint-deep"
            >
              Get a custom roof brief
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </motion.div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {INSIGHTS_POSTS.map((post, idx) => (
              <motion.article
                key={post.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.55, delay: idx * 0.07, ease: EASE }}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition-shadow duration-300 hover:shadow-[0_20px_48px_-26px_rgba(0,0,0,0.2)]"
              >
                <div className="aspect-[16/10] overflow-hidden bg-obsidian">
                  <img
                    src={post.image}
                    alt={post.imageAlt}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-obsidian px-3 py-1 text-[11px] font-medium text-white">
                        {post.category}
                      </span>
                      <span className="text-xs text-muted-ink">
                        {post.readTime}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-semibold leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:text-mint-deep">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                      {post.excerpt}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center gap-3 border-t border-line pt-4">
                    <img
                      src={post.authorAvatar}
                      alt={post.author}
                      className="h-9 w-9 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        {post.author}
                      </p>
                      <p className="text-[11px] text-muted-ink">{post.date}</p>
                    </div>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Reviews from our clients */}
      <section
        id="reviews"
        aria-labelledby="reviews-heading"
        className="border-t border-line bg-canvas py-20 text-ink sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="max-w-xl"
          >
            <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink/75">
              <span
                className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                aria-hidden="true"
              />
              Testimonials
            </div>
            <h2
              id="reviews-heading"
              className="mt-4 text-[clamp(2.2rem,4vw,3.35rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              Reviews from our clients
            </h2>
          </motion.div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {REVIEWS.map((review, idx) => (
              <motion.figure
                key={review.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.55, delay: idx * 0.06, ease: EASE }}
                className="flex flex-col justify-between rounded-2xl border border-line bg-white p-7 sm:p-8"
              >
                <div>
                  <span className="inline-flex rounded-full bg-mint/20 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-mint-deep tabular-nums">
                    {review.metric}
                  </span>
                  <blockquote className="mt-5 text-[18px] font-medium leading-[1.48] tracking-[-0.015em] text-ink sm:text-[20px]">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </div>

                <figcaption className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-5">
                  <div>
                    <div className="text-sm font-semibold text-ink">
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

      {/* 3. Accessible FAQ Accordion */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-line bg-canvas py-20 text-ink sm:py-24"
      >
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.14 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="text-center"
          >
            <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink/75">
              <span
                className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                aria-hidden="true"
              />
              FAQ
            </div>
            <h2
              id="faq-heading"
              className="mt-4 text-[clamp(2.2rem,4vw,3.35rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              Frequently asked questions
            </h2>
          </motion.div>

          <div className="mt-12 divide-y divide-line border-y border-line">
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
                      className="flex w-full items-center justify-between gap-6 py-5 text-left transition-colors hover:text-mint-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint focus-visible:ring-offset-2 sm:py-6"
                    >
                      <span className="text-[16px] font-semibold tracking-[-0.015em] text-ink sm:text-[17.5px]">
                        {faq.question}
                      </span>
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-all duration-300 ${
                          isOpen
                            ? "rotate-45 border-mint bg-mint text-obsidian"
                            : "border-line bg-white text-ink"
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
                        transition={{ duration: 0.28, ease: EASE }}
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

      {/* 4. Solvance Fluted Dark-Emerald CTA Card */}
      <section
        ref={ctaRef}
        aria-labelledby="final-cta-heading"
        className="bg-canvas px-3 pb-12 pt-4 sm:px-5 sm:pb-16"
      >
        <div className="fluted-emerald-cta relative mx-auto max-w-7xl overflow-hidden rounded-2xl px-6 py-20 text-white sm:px-12 sm:py-24">
          <motion.div
            aria-hidden="true"
            style={prefersReducedMotion ? undefined : { y: glowY }}
            className="pointer-events-none absolute -right-20 -top-20 h-96 w-96 rounded-full bg-mint/15 blur-3xl"
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <h2
                id="final-cta-heading"
                className="text-[clamp(2.4rem,4.6vw,3.9rem)] font-semibold leading-[1.03] tracking-[-0.035em] text-white"
              >
                Ready to go solar?
                <br />
                Let&apos;s make it happen.
              </h2>
            </div>

            <div className="lg:col-span-6 lg:pl-8">
              <p className="max-w-md text-[16px] leading-[1.6] text-white/80">
                Run your numbers through our 60-second solar qualifier and watch
                instant AI lead scoring, webhook routing, and SMS follow-up fire
                live.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <motion.div
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                >
                  <Link
                    href="/funnel"
                    className="group inline-flex items-center gap-3 rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
                  >
                    <span>Start a project</span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </motion.div>

                <Link
                  href="/basic"
                  className="inline-flex h-12 items-center rounded-[4px] bg-white px-6 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-surface"
                >
                  Compare basic site
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

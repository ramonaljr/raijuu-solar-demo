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
import { ArrowRight, Clock, Phone, Plus, Star, X, Zap } from "lucide-react";
import {
  ScrollcraftMagnet,
  ScrollcraftSpotlightCard,
} from "@/components/premium/scrollcraft-primitives";
import {
  BRAND,
  FAQS,
  INSIGHTS_POSTS,
  REVIEWS,
  type InsightPost,
} from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

export function ProcessFaq() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQS[0].id);
  const [activePost, setActivePost] = useState<InsightPost | null>(null);
  const ctaRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!activePost) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActivePost(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePost]);

  const { scrollYProgress } = useScroll({
    target: ctaRef,
    offset: ["start end", "end start"],
  });
  const glowY = useTransform(scrollYProgress, [0, 1], [-24, 24]);

  return (
    <>
      {/* 1. Insights & Updates (Interactive Editorial 3-Col Cards + Reader Modal) */}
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
                Insights &amp; field guides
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
              <motion.button
                key={post.id}
                type="button"
                onClick={() => setActivePost(post)}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.55, delay: idx * 0.07, ease: EASE }}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-white text-left transition-all duration-300 hover:-translate-y-1 hover:border-ink/20 hover:shadow-[0_24px_54px_-28px_rgba(0,0,0,0.22)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint focus-visible:ring-offset-2"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-obsidian">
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

                  <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
                    <div className="flex items-center gap-3">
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
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink transition-colors group-hover:text-mint-deep">
                      Read guide
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Insights Reader Modal */}
      <AnimatePresence>
        {activePost && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="insight-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setActivePost(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/75 p-4 backdrop-blur-sm sm:p-6"
          >
            <motion.div
              initial={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 20, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 12, scale: 0.98 }
              }
              transition={{ duration: 0.28, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-white text-ink shadow-[0_32px_90px_-24px_rgba(0,0,0,0.55)]"
            >
              <button
                type="button"
                aria-label="Close article reader"
                onClick={() => setActivePost(null)}
                className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-obsidian/75 text-white backdrop-blur-md transition-colors hover:bg-mint hover:text-obsidian"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="aspect-[16/9] w-full overflow-hidden bg-obsidian">
                <img
                  src={activePost.image}
                  alt={activePost.imageAlt}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-obsidian px-3 py-1 text-[11px] font-medium text-white">
                    {activePost.category}
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-muted-ink">
                    {activePost.readTime} · {activePost.date}
                  </span>
                </div>

                <h3
                  id="insight-modal-title"
                  className="mt-4 text-2xl font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-3xl"
                >
                  {activePost.title}
                </h3>

                <div className="mt-4 flex items-center gap-3">
                  <img
                    src={activePost.authorAvatar}
                    alt={activePost.author}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      {activePost.author}
                    </p>
                    <p className="text-[11px] text-muted-ink">
                      Solvale Solar Engineering Team
                    </p>
                  </div>
                </div>

                {/* Highlighted Key Takeaway */}
                <div className="mt-6 rounded-xl border border-mint/40 bg-forest p-5 text-white">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-mint">
                    Key Takeaway
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/90">
                    {activePost.keyTakeaway}
                  </p>
                </div>

                <div className="mt-6 space-y-4 text-[15px] leading-[1.7] text-ink/85">
                  {activePost.body.map((paragraph) => (
                    <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                  ))}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
                  <Link
                    href="/funnel"
                    onClick={() => setActivePost(null)}
                    className="group inline-flex items-center gap-3 rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
                  >
                    <span>Start 60s qualifier</span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                  <a
                    href="#savings"
                    onClick={() => setActivePost(null)}
                    className="inline-flex h-12 items-center rounded-[4px] border border-line bg-canvas px-5 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-surface"
                  >
                    Model your bill
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Reviews from our clients (Upgraded with 5 Stars, Portraits & Before→After Delta) */}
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
            className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
          >
            <div className="max-w-xl">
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
            </div>

            <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-white px-4 py-2 text-xs font-medium text-ink">
              <div className="flex items-center gap-0.5 text-mint-deep">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className="h-3.5 w-3.5 fill-mint text-mint-deep"
                    aria-hidden="true"
                  />
                ))}
              </div>
              <span className="font-mono font-semibold tabular-nums">4.9 / 5</span>
              <span className="text-muted-ink">· 180+ verified reviews</span>
            </div>
          </motion.div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {REVIEWS.map((review, idx) => (
              <motion.figure
                key={review.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.12 }}
                transition={{ duration: 0.55, delay: idx * 0.06, ease: EASE }}
                className="flex flex-col justify-between rounded-2xl border border-line bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_50px_-28px_rgba(0,0,0,0.2)] sm:p-8"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      className="flex items-center gap-0.5"
                      aria-label="5 out of 5 stars"
                    >
                      {Array.from({ length: 5 }).map((_, starIdx) => (
                        <Star
                          key={starIdx}
                          className="h-4 w-4 fill-mint text-mint-deep"
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex rounded-full bg-obsidian px-3 py-1 font-mono text-[10.5px] font-medium text-mint tabular-nums">
                        {review.billDelta}
                      </span>
                      <span className="inline-flex rounded-full bg-mint/20 px-3 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-mint-deep tabular-nums">
                        {review.metric}
                      </span>
                    </div>
                  </div>
                  <blockquote className="mt-5 text-[18px] font-medium leading-[1.48] tracking-[-0.015em] text-ink sm:text-[19.5px]">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </div>

                <figcaption className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                  <div className="flex items-center gap-3">
                    <img
                      src={review.avatar}
                      alt={review.author}
                      className="h-10 w-10 rounded-full object-cover ring-2 ring-surface"
                    />
                    <div>
                      <div className="text-sm font-semibold text-ink">
                        {review.author}
                      </div>
                      <div className="text-xs text-muted-ink">
                        {review.role} · {review.location}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-md bg-canvas px-2.5 py-1 font-mono text-[11px] font-medium text-ink/75 tabular-nums">
                    {review.system}
                  </span>
                </figcaption>
              </motion.figure>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Balanced 12-Col Sticky FAQ Section */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-line bg-canvas py-20 text-ink sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Left Sticky Heading + Direct Engineering Desk Card */}
            <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
              <div className="inline-flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink/75">
                <span
                  className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                  aria-hidden="true"
                />
                FAQ
              </div>
              <h2
                id="faq-heading"
                className="mt-4 text-[clamp(2.2rem,3.8vw,3.15rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-ink"
              >
                Frequently asked questions
              </h2>
              <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-muted-ink">
                Straight answers on blackout transfer, roof integrity, tax
                credits, and how our engineering team delivers in 4–6 weeks.
              </p>

              <div className="mt-8 rounded-2xl border border-white/10 bg-obsidian p-6 text-white shadow-[0_24px_54px_-22px_rgba(0,0,0,0.45)] sm:p-7">
                <div className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-mint">
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  Direct Engineering Desk
                </div>
                <h3 className="mt-3 text-xl font-semibold tracking-[-0.02em] text-white">
                  Still have roof or rate questions?
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/70">
                  Start our 60-second qualifier to trigger a custom LiDAR check
                  and simulated &lt; 60 sec SMS concierge follow-up.
                </p>

                <div className="mt-5 space-y-2 border-y border-white/12 py-4 font-mono text-xs text-white/80">
                  <div className="flex items-center gap-2.5 tabular-nums">
                    <Phone className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                    <span>{BRAND.phone}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Clock className="h-3.5 w-3.5 text-mint" aria-hidden="true" />
                    <span>{BRAND.hours}</span>
                  </div>
                </div>

                <Link
                  href="/funnel"
                  className="group mt-5 inline-flex w-full items-center justify-between rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
                >
                  <span>Start a project</span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </div>
            </div>

            {/* Right Accordion */}
            <div className="lg:col-span-7">
              <div className="divide-y divide-line border-y border-line">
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
                            <p className="pb-6 pr-10 text-[15px] leading-relaxed text-muted-ink">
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
          </div>
        </div>
      </section>

      {/* 4. Solvance Fluted Dark-Emerald CTA Card */}
      <section
        ref={ctaRef}
        aria-labelledby="final-cta-heading"
        className="bg-canvas px-3 pb-12 pt-4 sm:px-5 sm:pb-16"
      >
        <ScrollcraftSpotlightCard
          tilt={false}
          spotlightColor="rgba(1, 240, 145, 0.18)"
          className="fluted-emerald-cta relative mx-auto max-w-7xl overflow-hidden rounded-2xl px-6 py-20 text-white sm:px-12 sm:py-24"
        >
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
                instant AI lead scoring, CRM routing, and SMS follow-up fire
                inside our live GHL dashboard preview.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <ScrollcraftMagnet>
                  <Link
                    href="/funnel"
                    className="group inline-flex items-center gap-3 rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
                  >
                    <span>Launch Funnel + CRM</span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </ScrollcraftMagnet>

                <Link
                  href="/basic"
                  className="inline-flex h-12 items-center rounded-[4px] bg-white px-6 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-surface"
                >
                  Compare basic site
                </Link>
              </div>
            </div>
          </div>
        </ScrollcraftSpotlightCard>
      </section>
    </>
  );
}

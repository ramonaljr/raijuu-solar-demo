"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import { FAQS, MEDIA } from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

const PHOTOS: Record<string, { src: string; alt: string }> = {
  "faq-outage": {
    src: MEDIA.EVENING_IMAGE,
    alt: "Stone house with its lights on at dusk",
  },
  "faq-roof": { src: MEDIA.ROOF_ROWS, alt: "Close view of solar panels in rows" },
  "faq-credits": {
    src: MEDIA.MODERN_SOLAR_HOME,
    alt: "Family house with solar panels across the roof",
  },
  "faq-battery": {
    src: MEDIA.BATTERY_IMAGE,
    alt: "Slim black home battery on a concrete wall",
  },
  "faq-timeline": {
    src: MEDIA.STOCK_PANELS_POSTER,
    alt: "Two installers carrying a solar panel",
  },
};

/**
 * Questions that open to an answer and a wide photo.
 * Structure after "Media Accordion" on 21st.dev
 * (https://21st.dev/@shadcnspace/components/accordion-05), written here.
 */
export function MediaFaq() {
  const reduced = useReducedMotion() ?? false;
  const [openId, setOpenId] = useState<string | null>(FAQS[0].id);

  return (
    <div className="border-t border-ink/20">
      {FAQS.map((faq) => {
        const open = openId === faq.id;
        const photo = PHOTOS[faq.id];
        return (
          <div key={faq.id} className="border-b border-ink/20">
            <h3>
              <button
                id={`${faq.id}-button`}
                type="button"
                aria-expanded={open}
                aria-controls={`${faq.id}-panel`}
                onClick={() => setOpenId(open ? null : faq.id)}
                className="group flex w-full items-center justify-between gap-6 py-5 text-left text-[clamp(1.15rem,1.7vw,1.45rem)] font-semibold leading-snug tracking-[-0.02em] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-deep sm:py-6"
              >
                {faq.question}
                <span
                  aria-hidden="true"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-[transform,background-color,color] duration-300 ${
                    open
                      ? "rotate-45 bg-mint text-obsidian"
                      : "bg-ink/6 text-ink group-hover:bg-mint group-hover:text-obsidian"
                  }`}
                >
                  <Plus className="h-4 w-4" />
                </span>
              </button>
            </h3>
            <motion.div
              id={`${faq.id}-panel`}
              role="region"
              aria-labelledby={`${faq.id}-button`}
              inert={!open}
              initial={false}
              animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
              transition={{ duration: reduced ? 0 : 0.5, ease: EASE }}
              className="overflow-hidden"
            >
              <p className="max-w-[60ch] text-[15.5px] leading-relaxed text-muted-ink">
                {faq.answer}
              </p>
              {photo && (
                <div className="mt-6 aspect-[16/8] overflow-hidden rounded-2xl">
                  <motion.img
                    src={photo.src}
                    alt={photo.alt}
                    loading="lazy"
                    initial={false}
                    animate={{ scale: open || reduced ? 1 : 1.18 }}
                    transition={{ duration: reduced ? 0 : 0.9, ease: EASE }}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="h-7" />
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

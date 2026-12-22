"use client";

import { motion, useReducedMotion } from "motion/react";
import { MEDIA, REVIEWS } from "@/lib/solvale-data";

const EASE = [0.22, 1, 0.36, 1] as const;

const TILES = [
  {
    image: MEDIA.HERO_POSTER,
    alt: "Limestone home with a black solar roof in evening light",
    tone: "bg-forest text-white",
  },
  {
    image: MEDIA.BATTERY_IMAGE,
    alt: "Slim black home battery on a concrete wall",
    tone: "bg-mint text-obsidian",
  },
  {
    image: MEDIA.COMMERCIAL_IMAGE,
    alt: "Commercial roof covered in rows of solar panels",
    tone: "bg-obsidian text-white",
  },
  {
    image: MEDIA.INSTALLER_ROOF,
    alt: "Installer lifting a solar panel into place on a roof",
    tone: "bg-white text-ink",
  },
] as const;

/**
 * Reviews as a checkerboard: each quote sits beside the kind of job it is
 * about. Structure after "Testimonial Carousel Section" (checker quilt) on
 * 21st.dev (https://21st.dev/@kedhareswer/components/checker-quilt-testimonials),
 * written here.
 */
export function ReviewQuilt() {
  const reduced = useReducedMotion() ?? false;

  return (
    <div className="mt-12 grid overflow-hidden rounded-2xl border border-line md:grid-cols-2">
      {REVIEWS.map((review, index) => {
        const tile = TILES[index % TILES.length];
        // Rows alternate photo/quote then quote/photo on wide screens.
        const flip = index % 2 === 1;
        return (
          <figure
            key={review.id}
            className={`m-0 grid md:col-span-2 md:grid-cols-2 ${tile.tone}`}
          >
            {/* The frame is watched, not the photo: a fully clipped photo never
                counts as on screen, so it would stay hidden. */}
            <motion.div
              initial="hidden"
              whileInView="shown"
              viewport={{ once: true, amount: 0.3 }}
              className={`relative aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-[400px] ${flip ? "md:order-2" : ""}`}
            >
              <motion.img
                src={tile.image}
                alt={tile.alt}
                loading="lazy"
                variants={{
                  hidden: {
                    clipPath: flip
                      ? "inset(0% 0% 0% 100%)"
                      : "inset(0% 100% 0% 0%)",
                    scale: 1.15,
                  },
                  shown: { clipPath: "inset(0% 0% 0% 0%)", scale: 1 },
                }}
                transition={{ duration: reduced ? 0 : 1.1, ease: EASE }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{
                duration: reduced ? 0 : 0.7,
                delay: reduced ? 0 : 0.2,
                ease: EASE,
              }}
              className="flex flex-col justify-between gap-10 p-7 sm:p-10 lg:p-12"
            >
              <blockquote className="text-pretty text-[clamp(1.2rem,1.9vw,1.65rem)] font-medium leading-[1.35] tracking-[-0.02em]">
                {review.quote}
              </blockquote>
              <figcaption className="text-sm">
                <span className="block font-semibold">{review.author}</span>
                <span className="opacity-85">
                  {review.role}, {review.location}
                </span>
              </figcaption>
            </motion.div>
          </figure>
        );
      })}
    </div>
  );
}

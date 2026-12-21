"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from "lucide-react";
import {
  INSTALLATIONS,
  type InstallationCase,
  type PropertyType,
} from "@/lib/solvale-data";

type FilterValue = "all" | PropertyType;

function ProjectCard({
  project,
  index,
  total,
  stack,
  activeSlide,
  prefersReducedMotion,
  onSelectSlide,
  onMoveSlide,
}: {
  project: InstallationCase;
  index: number;
  total: number;
  stack: MotionValue<number>;
  activeSlide: number;
  prefersReducedMotion: boolean;
  onSelectSlide: (dotIdx: number) => void;
  onMoveSlide: (delta: number) => void;
}) {
  // Each card pins, then sinks back a little as the next one covers it
  const cardScale = useTransform(
    stack,
    [index / total, 1],
    [1, 1 - (total - 1 - index) * 0.04],
  );
  const currentPhoto = project.gallery[activeSlide] ?? project.gallery[0];

  return (
    <motion.article
      data-stack-card
      style={
        prefersReducedMotion
          ? undefined
          : { scale: cardScale, top: `${88 + index * 18}px` }
      }
      className="grid origin-top motion-safe:lg:[@media(min-height:760px)]:sticky overflow-hidden rounded-2xl border border-line bg-white shadow-[0_14px_40px_-28px_rgba(0,0,0,0.18)] will-change-transform lg:grid-cols-12"
    >
      {/* Left Details + RESULT 3-Box Grid */}
      <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-6">
        <div>
          <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.14em] text-muted-ink">
            <MapPin
              className="h-3.5 w-3.5 text-mint-deep"
              aria-hidden="true"
            />
            <span>{project.location}</span>
            <span>·</span>
            <span className="tabular-nums">{project.completedYear}</span>
          </div>

          <h3 className="mt-3 text-[clamp(1.7rem,2.7vw,2.2rem)] font-semibold leading-[1.12] tracking-[-0.03em] text-ink">
            {project.title}
          </h3>

          <p className="mt-3 text-[15px] leading-relaxed text-muted-ink">
            {project.summary}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {project.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line bg-canvas px-3 py-1 text-xs font-medium text-ink/80"
              >
                {tag}
              </span>
            ))}
          </div>

          <ul className="mt-5 space-y-2 border-t border-line pt-4">
            {project.highlights.map((highlight) => (
              <li
                key={highlight}
                className="flex items-center gap-2.5 text-sm text-ink/80"
              >
                <Check
                  className="h-3.5 w-3.5 shrink-0 text-mint-deep"
                  strokeWidth={2.8}
                  aria-hidden="true"
                />
                <span>{highlight}</span>
              </li>
            ))}
          </ul>

          {/* Solvance 3-Box RESULT Grid */}
          <div className="mt-8">
            <p className="font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-muted-ink">
              Result
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-line bg-canvas p-3.5">
                <span className="block font-mono text-[12px] uppercase tracking-[0.12em] text-muted-ink">
                  Power Rating
                </span>
                <span className="mt-1 block font-mono text-sm font-semibold text-ink tabular-nums sm:text-base">
                  {project.systemSize}
                </span>
              </div>
              <div className="rounded-lg border border-line bg-canvas p-3.5">
                <span className="block font-mono text-[12px] uppercase tracking-[0.12em] text-muted-ink">
                  Storage
                </span>
                <span className="mt-1 block font-mono text-sm font-semibold text-ink tabular-nums sm:text-base">
                  {project.storage}
                </span>
              </div>
              <div className="rounded-lg border border-line bg-canvas p-3.5">
                <span className="block font-mono text-[12px] uppercase tracking-[0.12em] text-muted-ink">
                  Est. Savings
                </span>
                <span className="mt-1 block font-mono text-sm font-semibold text-mint-deep tabular-nums sm:text-base">
                  {project.annualSavings}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8">
          <Link
            href={`/funnel?type=${project.category}`}
            className="group inline-flex items-center gap-3 rounded-[4px] bg-mint py-2 pl-5 pr-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-obsidian transition-colors hover:bg-mint-hover"
          >
            <span>View similar estimate</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] bg-white text-obsidian">
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>
        </div>
      </div>

      {/* Right Interactive Photo Carousel */}
      <div className="relative aspect-[4/3] overflow-hidden bg-obsidian lg:col-span-6 lg:aspect-auto lg:min-h-[380px]">
        {project.gallery.length > 1 && (
          <div className="absolute right-4 top-4 z-10 rounded-full border border-white/15 bg-obsidian/65 px-3 py-1 font-mono text-[12px] font-medium tracking-[0.12em] text-white/90 tabular-nums backdrop-blur-md">
            {String(activeSlide + 1).padStart(2, "0")} /{" "}
            {String(project.gallery.length).padStart(2, "0")}
          </div>
        )}
        <AnimatePresence mode="wait">
          <motion.img
            key={currentPhoto.src}
            src={currentPhoto.src}
            alt={currentPhoto.alt}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 1.03 }
            }
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </AnimatePresence>

        {/* Carousel Controls */}
        {project.gallery.length > 1 && (
          <div className="absolute inset-x-4 bottom-4 flex items-center justify-between">
            <div className="flex items-center gap-1.5 rounded-full bg-obsidian/55 px-3 py-1.5 backdrop-blur-md">
              {project.gallery.map((photo, dotIdx) => (
                <button
                  key={photo.src}
                  type="button"
                  aria-label={`Show photo ${dotIdx + 1} of ${project.title}`}
                  onClick={() => onSelectSlide(dotIdx)}
                  className={`h-1.5 rounded-full transition-all ${
                    dotIdx === activeSlide
                      ? "w-5 bg-mint"
                      : "w-1.5 bg-white/45 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Previous photo for ${project.title}`}
                onClick={() => onMoveSlide(-1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-obsidian/65 text-white backdrop-blur-md transition-colors hover:bg-mint hover:text-obsidian"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Next photo for ${project.title}`}
                onClick={() => onMoveSlide(1)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-obsidian/65 text-white backdrop-blur-md transition-colors hover:bg-mint hover:text-obsidian"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.article>
  );
}

export function Installations() {
  const rawReducedMotion = useReducedMotion() ?? false;
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = mounted && rawReducedMotion;
  const [filter, setFilter] = useState<FilterValue>("all");
  const [slideIndexById, setSlideIndexById] = useState<Record<string, number>>(
    {}
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const stackRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: stack } = useScroll({
    target: stackRef,
    offset: ["start start", "end end"],
  });

  const visible =
    filter === "all"
      ? INSTALLATIONS
      : INSTALLATIONS.filter((item) => item.category === filter);

  function moveSlide(projectId: string, total: number, delta: number) {
    setSlideIndexById((prev) => {
      const current = prev[projectId] ?? 0;
      const next = (current + delta + total) % total;
      return { ...prev, [projectId]: next };
    });
  }

  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="border-t border-line bg-canvas py-20 text-ink sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.14 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between"
        >
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5 font-mono text-[12px] font-medium uppercase tracking-[0.16em] text-ink/75">
              <span
                className="h-2.5 w-2.5 rounded-[2px] bg-mint"
                aria-hidden="true"
              />
              Projects
            </div>
            <h2
              id="projects-heading"
              className="mt-4 text-[clamp(2.2rem,4.2vw,3.45rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-ink"
            >
              Verified Austin &amp; Hill Country installs
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter installations by type"
            className="inline-flex self-start rounded-lg border border-line bg-surface p-1 md:self-auto"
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
                  className={`relative rounded-[6px] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active ? "text-obsidian" : "text-muted-ink hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="projects-filter-pill"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-[6px] bg-mint"
                    />
                  )}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Solvance Wide project cards that pin and stack on scroll */}
        <div ref={stackRef} className="relative mt-12 space-y-8 lg:space-y-16">
          {visible.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={index}
              total={visible.length}
              stack={stack}
              activeSlide={slideIndexById[project.id] ?? 0}
              prefersReducedMotion={prefersReducedMotion}
              onSelectSlide={(dotIdx) =>
                setSlideIndexById((prev) => ({
                  ...prev,
                  [project.id]: dotIdx,
                }))
              }
              onMoveSlide={(delta) =>
                moveSlide(project.id, project.gallery.length, delta)
              }
            />
          ))}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Intro and outro motion for every page.
 *
 * Sections: each block eases in as it enters the bottom of the screen and
 * eases out as it leaves the top, tied to scroll so it also runs backwards.
 * On the Premium pages the cards of a grid arrive one by one, and their photos
 * settle into place.
 * Pages: links to another page fade this one out before the next fades in.
 *
 * It writes `translate`, `scale` and `filter`, never `transform` or `opacity`, so it
 * adds to whatever animation a block already has.
 */
const LEAVE_MS = 260;
const RISE = 44;
const LIFT = -36;
const ZOOM = 0.12;

interface Block {
  el: HTMLElement;
  /** What the timing is measured from. Pinned scenes use their section. */
  gauge: HTMLElement;
  /** False when a Tailwind translate class already places the block */
  shift: boolean;
  /** Place in its row, so neighbors follow each other */
  turn: number;
  /** A cropped photo that settles while its card arrives */
  photo: HTMLElement | null;
  /** Our own offset, taken back out when measuring */
  y: number;
  written: string;
}

const isBackdrop = (el: Element) => {
  if (el.getAttribute("aria-hidden") === "true") return true;
  return ["absolute", "fixed"].includes(getComputedStyle(el).position);
};

const blocksIn = (el: Element) =>
  [...el.children].filter(
    (c): c is HTMLElement =>
      c instanceof HTMLElement &&
      !["SCRIPT", "STYLE", "VIDEO", "DIALOG"].includes(c.tagName) &&
      !isBackdrop(c),
  );

/** A scene that stays put while it scrolls. A sticky side column is not one. */
function isPinned(section: HTMLElement, sidebars: boolean) {
  if (section.offsetHeight < window.innerHeight * 1.2) return false;
  const wide = sidebars ? section.offsetWidth * 0.6 : 0;
  return [...section.querySelectorAll<HTMLElement>("*")].some(
    (el) =>
      getComputedStyle(el).position === "sticky" && el.offsetWidth >= wide,
  );
}

type Found = Pick<Block, "el" | "gauge"> & { turn?: number };

const WHOLE =
  "form, ul[role], p, h1, h2, h3, article, li, figure, a, button, table, details, fieldset";

/** Splits a tall grid or list into its cards. Anything else stays one block. */
function cardsIn(el: HTMLElement, depth = 0): Found[] {
  const whole = [{ el, gauge: el }];
  if (depth > 4 || el.matches(WHOLE)) return whole;
  if (el.offsetHeight < window.innerHeight * 0.4) return whole;
  const style = getComputedStyle(el);
  if (
    style.position === "sticky" ||
    style.overflow !== "visible" ||
    style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
    style.boxShadow !== "none"
  )
    return whole;
  const cards = blocksIn(el);
  if (!cards.length) return whole;
  // Loose words, or cards that already move by themselves
  const words = [...el.childNodes].some(
    (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
  );
  const moving = cards.some(
    (c) =>
      c.style.transform ||
      c.style.opacity ||
      (!c.style.filter && getComputedStyle(c).filter !== "none"),
  );
  if (words || moving) return whole;

  const rows = new Map<number, number>();
  return cards.flatMap((card) => {
    const turn = rows.get(card.offsetTop) ?? 0;
    rows.set(card.offsetTop, turn + 1);
    const inner = cardsIn(card, depth + 1);
    return inner.length > 1 ? inner : [{ ...inner[0], turn }];
  });
}

function findBlocks(cards: boolean): Found[] {
  const found: Found[] = [];
  const sections = document.querySelectorAll<HTMLElement>(
    "section, footer, [data-crm-card]",
  );
  sections.forEach((section) => {
    if (section.closest("dialog, [role=dialog], nav")) return;
    if (section.matches("[data-crm-card]")) {
      found.push({ el: section, gauge: section });
      return;
    }
    if (section.closest("[data-crm]")) return;
    if (section.parentElement?.closest("section, footer")) return;

    if (isPinned(section, cards)) {
      blocksIn(section).forEach((el) => found.push({ el, gauge: section }));
      return;
    }
    let blocks = blocksIn(section);
    for (let depth = 0; blocks.length === 1 && depth < 3; depth++) {
      const inner = blocksIn(blocks[0]);
      if (!inner.length || blocks[0].matches("form, ul, ol, p, h1, h2")) break;
      blocks = inner;
    }
    blocks.forEach((el) => {
      // The dashboard's cards move one by one instead
      if (!el.querySelector("[data-crm]") && !el.matches("[data-crm]"))
        found.push(...(cards ? cardsIn(el) : [{ el, gauge: el }]));
    });
  });
  return found;
}

const ease = (n: number) => 1 - (1 - n) ** 3;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

const croppedPhoto = (el: HTMLElement) => {
  const img = el.querySelector("img");
  return img?.parentElement &&
    getComputedStyle(img.parentElement).overflow !== "visible"
    ? img
    : null;
};

export function PageMotion() {
  const pathname = usePathname();
  const premium = !/^\/(basic|funnel)/.test(pathname);
  usePageExit();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let blocks: Block[] = [];
    let frame = 0;
    let stale = true;

    const clear = (b: Block) => {
      b.el.style.removeProperty("filter");
      if (b.shift) b.el.style.removeProperty("translate");
      b.photo?.style.removeProperty("scale");
    };

    const collect = () => {
      stale = false;
      const next = findBlocks(premium);
      const known = new Map(blocks.map((b) => [b.el, b]));
      const kept = new Set(next.map((n) => n.el));
      blocks.forEach((b) => !kept.has(b.el) && clear(b));
      blocks = next.map(
        ({ el, gauge, turn = 0 }) =>
          known.get(el) ?? {
            el,
            gauge,
            turn: Math.min(turn, 4),
            photo: premium && gauge === el ? croppedPhoto(el) : null,
            shift: getComputedStyle(el).translate === "none",
            y: 0,
            written: "",
          },
      );
    };

    const draw = () => {
      frame = 0;
      if (stale) collect();
      const vh = window.innerHeight;
      const scrolled = window.scrollY;
      const page = document.documentElement.scrollHeight;

      const next = blocks.map((b) => {
        const box = b.gauge.getBoundingClientRect();
        const own = b.gauge === b.el ? b.y : 0;
        const top = box.top - own;
        const bottom = box.bottom - own;
        const pageTop = top + scrolled;

        // Blocks on the first screen are covered by the page intro. Near the
        // end of the page the distance shrinks, so nothing stays half faded.
        const inBy = Math.min(vh * 0.24, (page - pageTop) * 0.7);
        const lag = Math.min(b.turn * vh * 0.05, (page - pageTop) * 0.25);
        const shown =
          pageTop < vh ? 1 : clamp((vh - top - lag) / Math.max(1, inBy));
        const outBy = Math.min(vh * 0.26, bottom + scrolled);
        const left = clamp(1 - bottom / Math.max(1, outBy));
        return { shown: ease(shown), left };
      });

      blocks.forEach((b, i) => {
        const { shown, left } = next[i];
        const y = Math.round(((1 - shown) * RISE + left * LIFT) * 10) / 10;
        const seen = Math.round(shown * (1 - left * 0.85) * 100) / 100;
        const key = `${y}|${seen}`;
        if (b.written === key) return;
        b.written = key;
        if (y === 0 && seen === 1) {
          b.y = 0;
          clear(b);
          return;
        }
        b.el.style.filter = `opacity(${seen})`;
        if (b.photo) {
          if (shown === 1) b.photo.style.removeProperty("scale");
          else b.photo.style.scale = `${(1 + (1 - shown) * ZOOM).toFixed(3)}`;
        }
        if (b.shift) {
          b.y = y;
          b.el.style.translate = `0 ${y}px`;
        }
      });
    };

    const queue = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const refresh = () => {
      stale = true;
      queue();
    };

    const watcher = new MutationObserver(refresh);
    watcher.observe(document.body, { childList: true, subtree: true });
    const sizes = new ResizeObserver(refresh);
    sizes.observe(document.body);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", refresh);
    queue();

    return () => {
      watcher.disconnect();
      sizes.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", refresh);
      cancelAnimationFrame(frame);
      blocks.forEach(clear);
    };
  }, [pathname, premium]);

  return null;
}

/** Fades this page out before the next one fades in */
export function usePageExit() {
  const pathname = usePathname();
  const router = useRouter();

  // The new page is here, so let it fade in
  useEffect(() => {
    document.documentElement.removeAttribute("data-leaving");
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    let go = 0;
    let rescue = 0;

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const link = (e.target as Element).closest?.("a");
      if (!link || link.hasAttribute("download")) return;
      if (link.target && link.target !== "_self") return;
      const to = new URL(link.href, window.location.href);
      if (to.origin !== window.location.origin) return;
      if (to.pathname === window.location.pathname) return;

      // Only pages of this site: the router adds the base path back itself
      const base = `/${window.location.pathname.split("/")[1]}`;
      if (to.pathname !== base && !to.pathname.startsWith(`${base}/`)) return;

      e.preventDefault();
      root.setAttribute("data-leaving", "");
      window.clearTimeout(go);
      window.clearTimeout(rescue);
      go = window.setTimeout(
        () =>
          router.push(
            `${to.pathname.slice(base.length) || "/"}${to.search}${to.hash}`,
          ),
        LEAVE_MS,
      );
      // Never leave a blank page behind if the next one fails to load
      rescue = window.setTimeout(
        () => root.removeAttribute("data-leaving"),
        4000,
      );
    };
    const onShow = () => root.removeAttribute("data-leaving");

    document.addEventListener("click", onClick, true);
    window.addEventListener("pageshow", onShow);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pageshow", onShow);
      window.clearTimeout(go);
      window.clearTimeout(rescue);
    };
  }, [router]);
}

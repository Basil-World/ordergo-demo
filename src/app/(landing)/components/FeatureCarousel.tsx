"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type FeatureSlide = {
  id: string;
  title: string;
  text: string;
  cta: { label: string; href: string };
  visual: React.ReactNode;
};

const AUTOPLAY_MS = 6000;

// Feature cards in a row: the active one large in the middle, its
// neighbours peeking out smaller on each side. Click a side card, the
// arrows or a dot to move; it also moves on its own until hovered.
export function FeatureCarousel({ slides }: { slides: FeatureSlide[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const go = useCallback((i: number) => setActive(((i % count) + count) % count), [count]);

  // Links like #feature-billing (from the header menu) open that card.
  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.replace("#feature-", "");
      const i = slides.findIndex((s) => s.id === id);
      if (i >= 0) setActive(i);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [slides]);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => go(active + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [active, paused, go]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Scroll targets for the header menu links. */}
      {slides.map((s) => (
        <span key={s.id} id={`feature-${s.id}`} className="absolute -top-28" aria-hidden />
      ))}

      <div
        className="relative h-[620px] overflow-hidden md:h-[540px]"
        role="region"
        aria-roledescription="carousel"
        aria-label="Taalbe features"
      >
        {slides.map((s, i) => {
          // Shortest distance from the active card, wrapping round.
          let offset = i - active;
          if (offset > count / 2) offset -= count;
          if (offset < -count / 2) offset += count;
          const isActive = offset === 0;
          const isSide = Math.abs(offset) === 1;
          return (
            <article
              key={s.id}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}: ${s.title}`}
              aria-hidden={!isActive}
              onClick={isSide ? () => go(i) : undefined}
              className={cn(
                "absolute left-1/2 top-1/2 h-[580px] w-[min(760px,calc(100vw-3.5rem))] overflow-hidden rounded-[2rem] border bg-card shadow-[0_30px_70px_-30px_rgba(0,0,0,0.25)] transition-all duration-500 ease-out md:h-[480px]",
                isActive ? "z-20" : "z-10",
                isSide ? "cursor-pointer opacity-55 blur-[3px] hover:opacity-80 hover:blur-[1px] max-md:opacity-0 max-md:pointer-events-none" : "",
                !isActive && !isSide && "pointer-events-none opacity-0"
              )}
              style={{
                transform: `translate(-50%, -50%) translateX(${offset * 80}%) scale(${isActive ? 1 : 0.88})`,
              }}
            >
              <div className="grid h-full md:grid-cols-[1fr_1.05fr]">
                <div className="flex flex-col p-8 sm:p-10">
                  <h3 className="font-(family-name:--font-display) text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{s.title}</h3>
                  <p className="mt-4 max-w-sm text-base text-muted-foreground sm:text-lg">{s.text}</p>
                  <a
                    href={s.cta.href}
                    tabIndex={isActive ? 0 : -1}
                    className="group mt-auto hidden items-center gap-4 pt-6 text-sm font-bold uppercase tracking-[0.12em] md:inline-flex"
                  >
                    <span className="flex size-14 items-center justify-center rounded-full bg-(--brand) text-white shadow-lg shadow-(--brand)/30 transition group-hover:scale-105">
                      <ArrowRight className="size-5" />
                    </span>
                    {s.cta.label}
                  </a>
                </div>
                <div className="pointer-events-none relative flex items-center justify-center overflow-hidden">
                  <div className="origin-center scale-[0.5] sm:scale-[0.6] md:scale-[0.68]">{s.visual}</div>
                </div>
              </div>
              {/* Brand bar under the card in front. */}
              <div
                className={cn(
                  "absolute inset-x-0 bottom-0 h-1.5 bg-linear-to-r from-(--brand) via-orange-400 to-amber-300 transition-opacity duration-500",
                  isActive ? "opacity-100" : "opacity-0"
                )}
              />
            </article>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => go(active - 1)}
          aria-label="Previous feature"
          className="flex size-11 items-center justify-center rounded-full border bg-card transition hover:bg-muted"
        >
          <ChevronLeft className="size-5" />
        </button>
        <div className="flex gap-2">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show ${s.title}`}
              aria-current={i === active}
              className={cn(
                "h-2 rounded-full transition-all",
                i === active ? "w-8 bg-(--brand)" : "w-2 bg-foreground/20 hover:bg-foreground/40"
              )}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(active + 1)}
          aria-label="Next feature"
          className="flex size-11 items-center justify-center rounded-full border bg-card transition hover:bg-muted"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>
    </div>
  );
}

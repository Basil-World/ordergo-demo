"use client";

import { Children, createContext, useContext, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const AUTOPLAY_MS = 4500;

// Scroll the strip so card `index` sits in the middle.
function scrollToCard(el: HTMLDivElement | null, index: number) {
  const card = el?.children[index] as HTMLElement | undefined;
  if (!el || !card) return;
  el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: "smooth" });
}

type Dots = { active: number; count: number; goTo: (index: number) => void };
const DotsContext = createContext<Dots | null>(null);

// Side-scrolling strip of offer cards that snap into place; each card shows
// the dots (<OfferDots />) in its corner. Moves on by itself every few seconds until the guest touches it.
export function OfferScroller({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = Children.count(children);

  const cards = () => Array.from(ref.current?.children ?? []) as HTMLElement[];

  // Track which card is nearest the middle as the strip scrolls.
  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const middle = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDistance = Infinity;
    cards().forEach((card, i) => {
      const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    });
    setActive(best);
  };

  useEffect(() => {
    if (paused || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => scrollToCard(ref.current, (active + 1) % count), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [active, paused, count]);

  const goTo = (index: number) => {
    setPaused(true);
    scrollToCard(ref.current, index);
  };

  return (
    <DotsContext.Provider value={{ active, count, goTo }}>
      <div
        ref={ref}
        onScroll={onScroll}
        onPointerDown={() => setPaused(true)}
        onTouchStart={() => setPaused(true)}
        onFocus={() => setPaused(true)}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-5 pb-1"
      >
        {children}
      </div>
    </DotsContext.Provider>
  );
}

// The strip's dots, placed inside a card (bottom-right corner).
export function OfferDots() {
  const dots = useContext(DotsContext);
  if (!dots || dots.count < 2) return null;
  return (
    <div
      className="absolute bottom-3 right-4 z-20 flex items-center gap-1 rounded-full bg-black/25 px-2 py-1.5 backdrop-blur-sm"
      role="tablist"
      aria-label="Offers"
    >
      {Array.from({ length: dots.count }, (_, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={i === dots.active}
          aria-label={`Offer ${i + 1} of ${dots.count}`}
          onClick={() => dots.goTo(i)}
          className={cn(
            "h-1.5 rounded-full transition-all duration-300",
            i === dots.active ? "w-4 bg-white" : "w-1.5 bg-white/55"
          )}
        />
      ))}
    </div>
  );
}

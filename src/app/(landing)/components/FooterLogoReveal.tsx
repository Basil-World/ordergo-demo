"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// The big logo under the footer card. It starts tucked up behind the card
// and slides down into view as the bottom of the page scrolls in.
// Place it right after the card, which must sit above it (z-index).
export function FooterLogoReveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = box.current;
      const content = inner.current;
      if (!el || !content) return;
      const rect = el.getBoundingClientRect();
      // 0 when the area first enters the screen, 1 once it is fully shown.
      const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / rect.height));
      content.style.transform = `translate3d(0, ${(progress - 1) * rect.height * 0.9}px, 0)`;
      content.style.opacity = String(0.35 + 0.65 * progress);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={box} className={cn("relative z-0", className)}>
      <div ref={inner} className="will-change-transform">
        {children}
      </div>
    </div>
  );
}

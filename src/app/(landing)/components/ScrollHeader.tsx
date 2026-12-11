"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Site header that sits see-through over the hero photo, then turns into a
// solid white bar once the page scrolls. Children style themselves with
// `group-data-[scrolled=true]/header:` variants.
export function ScrollHeader({ children, className }: { children: React.ReactNode; className?: string }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header data-scrolled={scrolled} className={cn("group/header", className)}>
      {children}
    </header>
  );
}

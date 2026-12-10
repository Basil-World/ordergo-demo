"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { getRestaurantTheme } from "@/../convex/lib/themes";

// How long the splash stays once the cafe's details have loaded, and how
// long it takes to fade away.
const SHOW_MS = 1400;
const FADE_MS = 450;

type SplashCafe = { name: string; logoUrl?: string; themeColor?: string } | null | undefined;

// Full-screen welcome in the cafe's own colour with its logo and name,
// shown when a customer opens the QR menu. Once per browser session per
// cafe, so going back from order tracking does not replay it.
export function useCafeSplash(restaurantId: string) {
  const key = `taalbe-splash-${restaurantId}`;
  // Read through useSyncExternalStore so the server render (no storage) and
  // the first browser render agree; the server shows the splash's spinner.
  const seen = useSyncExternalStore(
    noSubscribe,
    () => {
      try {
        return sessionStorage.getItem(key) !== null;
      } catch {
        return false;
      }
    },
    () => false
  );
  const [dismissed, setDismissed] = useState(false);
  const finish = useCallback(() => {
    setDismissed(true);
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode or blocked storage: the splash just shows again next time.
    }
  }, [key]);
  return { visible: !seen && !dismissed, finish };
}

const noSubscribe = () => () => {};

export function CafeSplash({
  cafe,
  tableLabel,
  onDone,
}: {
  cafe: SplashCafe;
  tableLabel?: string;
  onDone: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const loaded = cafe !== undefined;

  // Start the countdown only once the cafe has loaded, so the logo is seen.
  useEffect(() => {
    if (!loaded) return;
    const fade = setTimeout(() => setLeaving(true), SHOW_MS);
    const done = setTimeout(onDone, SHOW_MS + FADE_MS);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
  }, [loaded, onDone]);

  const theme = getRestaurantTheme(cafe?.themeColor);
  const name = cafe?.name ?? "";
  const initial = name.trim().charAt(0).toUpperCase() || "•";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={name ? `Welcome to ${name}` : "Loading menu"}
      onClick={() => loaded && setLeaving(true)}
      className="fixed inset-0 z-100 flex flex-col items-center justify-center overflow-hidden px-8 text-center text-white transition-opacity ease-out"
      style={{
        transitionDuration: `${FADE_MS}ms`,
        opacity: leaving ? 0 : 1,
        pointerEvents: leaving ? "none" : "auto",
        // Cafe colour, darkening towards the bottom so white text stays readable.
        background: loaded
          ? `radial-gradient(120% 80% at 50% 30%, ${theme.hex} 0%, ${theme.hoverHex} 55%, #0a0a0a 100%)`
          : "#141414",
      }}
    >
      {loaded && cafe && (
        <>
          {/* Soft glow rings behind the logo */}
          <div
            aria-hidden
            className="absolute h-72 w-72 rounded-full bg-white/10 blur-2xl motion-safe:animate-pulse"
          />
          <div className="relative flex flex-col items-center gap-5">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-[2rem] bg-white shadow-2xl shadow-black/30 ring-4 ring-white/25 motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:fade-in motion-safe:duration-500 motion-safe:fill-mode-both">
              {cafe.logoUrl && !logoFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cafe.logoUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <span className="text-5xl font-bold" style={{ color: theme.hex }}>
                  {initial}
                </span>
              )}
            </div>
            <div className="space-y-1.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:delay-200 motion-safe:duration-500 motion-safe:fill-mode-both">
              <p className="text-sm font-medium uppercase tracking-[0.25em] text-white/75">Welcome to</p>
              <h1 className="text-3xl font-bold leading-tight drop-shadow-sm">{name}</h1>
              {tableLabel && <p className="text-sm text-white/80">{tableLabel}</p>}
            </div>
          </div>
          <p className="absolute bottom-8 flex items-center gap-1.5 text-xs text-white/70 motion-safe:animate-in motion-safe:fade-in motion-safe:delay-500 motion-safe:duration-700 motion-safe:fill-mode-both">
            Powered by
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/taalbe-wordmark-white.png" alt="Taalbe" width={39} height={18} className="h-[18px] w-auto opacity-90" />
          </p>
        </>
      )}
      {!loaded && <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
    </div>
  );
}

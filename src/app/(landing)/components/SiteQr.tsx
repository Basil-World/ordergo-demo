"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

// A real, scannable QR code that opens this site, drawn by the same QR
// service the QR codes page uses (allowed by the CSP).
export function SiteQr({ className }: { className?: string }) {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => null
  );

  if (!origin) return <div className={cn("bg-white", className)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- external SVG, no resizing needed
    <img
      src={`https://api.qrserver.com/v1/create-qr-code/?format=svg&margin=0&qzone=0&data=${encodeURIComponent(origin)}`}
      alt="QR code that opens Taalbe"
      className={cn("bg-white", className)}
      draggable={false}
    />
  );
}

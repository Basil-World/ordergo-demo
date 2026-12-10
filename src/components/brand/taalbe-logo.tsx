import Image from "next/image";
import { cn } from "@/lib/utils";

// The Taalbe logo kit. Files live in public/brand:
// - taalbe-wordmark.png        orange wordmark, for light backgrounds
// - taalbe-wordmark-white.png  white wordmark, for dark or orange backgrounds
// - taalbe-wordmark-black.png  one-colour wordmark (print, receipts)
// - taalbe-icon.png            app icon: white wordmark on an orange tile
// - taalbe-social-*.png        1200x630 share images
export const BRAND_NAME = "Taalbe";
export const BRAND_ORANGE = "#FC5B01";

const WORDMARK_RATIO = 907 / 420;

// The wordmark. Orange on light pages; white in dark mode unless `tone` fixes it.
export function TaalbeWordmark({
  height = 32,
  tone = "auto",
  priority,
  className,
}: {
  height?: number;
  tone?: "auto" | "orange" | "white" | "black";
  priority?: boolean;
  className?: string;
}) {
  const width = Math.round(height * WORDMARK_RATIO);
  const img = (src: string, extra?: string) => (
    <Image
      src={src}
      alt={BRAND_NAME}
      width={width}
      height={height}
      priority={priority}
      className={cn("shrink-0 select-none", extra, className)}
      draggable={false}
    />
  );
  if (tone === "white") return img("/brand/taalbe-wordmark-white.png");
  if (tone === "black") return img("/brand/taalbe-wordmark-black.png");
  if (tone === "orange") return img("/brand/taalbe-wordmark.png");
  return (
    <>
      {img("/brand/taalbe-wordmark.png", "dark:hidden")}
      {img("/brand/taalbe-wordmark-white.png", "hidden dark:block")}
    </>
  );
}

// The app icon tile.
export function TaalbeIcon({ size = 40, priority, className }: { size?: number; priority?: boolean; className?: string }) {
  return (
    <Image
      src="/brand/taalbe-icon.png"
      alt={BRAND_NAME}
      width={size}
      height={size}
      priority={priority}
      className={cn("shrink-0 select-none", className)}
      draggable={false}
    />
  );
}

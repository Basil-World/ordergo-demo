import Image from "next/image";
import { cn } from "@/lib/utils";

// Brand for the public landing pages: the taalbe tile plus the wordmark as
// text, so it stays sharp and follows dark mode.
export const BRAND_NAME = "Taalbe";
export const BRAND_ORANGE = "#F2500A";

export function BrandLogo({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <Image src="/images/taalbe-logo.png" alt="" width={size} height={size} priority className="shrink-0 rounded-[22%]" />
      <span className="font-bold tracking-tight" style={{ fontSize: size * 0.62, color: BRAND_ORANGE }}>
        taalbe
      </span>
    </span>
  );
}

import { cn } from "@/lib/utils";
import { BRAND_NAME, BRAND_ORANGE, TaalbeWordmark } from "@/components/brand/taalbe-logo";

export { BRAND_NAME, BRAND_ORANGE };

// Landing-page logo: the Taalbe wordmark, `size` px tall.
export function BrandLogo({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("flex items-center", className)}>
      <TaalbeWordmark height={size} priority />
    </span>
  );
}

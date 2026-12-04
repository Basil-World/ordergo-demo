"use client";

import { Minus, Plus, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

export type CartItem = {
  itemId: string;
  name: string;
  price: number;
  quantity: number;
  kind?: "item" | "combo";
  imageUrl?: string;
};

export type PublicOffer = {
  _id: string;
  kind: "offer" | "combo";
  title: string;
  description?: string;
  badgeText?: string;
  comboPrice?: number;
  discountType?: "none" | "percent" | "fixed";
  discountValue?: number;
  minOrderAmount?: number;
  imageUrl?: string;
  comboItems: {
    itemId: string;
    name: string;
    price: number;
    quantity: number;
    isAvailable: boolean;
    imageUrl?: string;
  }[];
  originalPrice: number;
  allItemsAvailable: boolean;
};

export function computeOfferDiscount(offer: PublicOffer | undefined, subtotal: number): number {
  if (!offer || offer.kind !== "offer" || subtotal <= 0) return 0;
  if (offer.minOrderAmount !== undefined && subtotal < offer.minOrderAmount) return 0;
  if (offer.discountType === "percent" && offer.discountValue) {
    return Math.round(subtotal * (offer.discountValue / 100) * 100) / 100;
  }
  if (offer.discountType === "fixed" && offer.discountValue) {
    return Math.round(Math.min(subtotal, offer.discountValue) * 100) / 100;
  }
  return 0;
}

export type MenuItem = {
  _id: string;
  name: string;
  description: string;
  price: number;
  categoryId: string;
  imageUrl?: string;
  isAvailable: boolean;
  type: "veg" | "non-veg";
};

// Dark, phone-width frame for the whole customer experience.
export function QRShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-neutral-950 text-white">
      <div className="mx-auto min-h-dvh max-w-md bg-[#141414]">{children}</div>
    </div>
  );
}

export function makeCurrencyFormatter(currency: string) {
  try {
    const f = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    return (n: number) => f.format(n);
  } catch {
    return (n: number) => `${currency} ${n}`;
  }
}

// Round "plate" photo used in both screens.
export function Plate({ src, alt, size = "md" }: { src?: string; alt: string; size?: "sm" | "md" }) {
  return (
    <div
      className={cn(
        "shrink-0 rounded-full bg-neutral-800 p-1 ring-1 ring-white/10 shadow-lg shadow-black/40",
        size === "md" ? "h-20 w-20" : "h-16 w-16"
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async" className="h-full w-full rounded-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-neutral-700">
          <UtensilsCrossed className="h-6 w-6 text-neutral-400" />
        </div>
      )}
    </div>
  );
}

// Indian veg / non-veg marker: square outline with a dot.
export function VegMark({ type }: { type: "veg" | "non-veg" }) {
  const veg = type === "veg";
  return (
    <span
      title={veg ? "Veg" : "Non-veg"}
      aria-label={veg ? "Veg" : "Non-veg"}
      className={cn(
        "inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border",
        veg ? "border-green-500" : "border-red-500"
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", veg ? "bg-green-500" : "bg-red-500")} />
    </span>
  );
}

export function QtyStepper({
  quantity,
  onDecrease,
  onIncrease,
  tone = "dark",
}: {
  quantity: number;
  onDecrease: () => void;
  onIncrease: () => void;
  tone?: "dark" | "light";
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-full px-1 py-1",
        tone === "dark" ? "bg-neutral-800" : "bg-orange-50"
      )}
    >
      <button
        type="button"
        onClick={onDecrease}
        aria-label="Decrease quantity"
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
          tone === "dark" ? "text-orange-400 hover:bg-white/10" : "text-orange-500 hover:bg-orange-100"
        )}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span
        className={cn(
          "w-5 text-center text-sm font-semibold tabular-nums",
          tone === "dark" ? "text-white" : "text-neutral-900"
        )}
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrease}
        aria-label="Increase quantity"
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
          tone === "dark" ? "text-orange-400 hover:bg-white/10" : "text-orange-500 hover:bg-orange-100"
        )}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

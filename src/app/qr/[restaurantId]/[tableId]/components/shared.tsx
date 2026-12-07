"use client";

import { useEffect } from "react";
import { Minus, Plus, UtensilsCrossed, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type CartItem = {
  // One cart line per dish + chosen variant/add-ons (see cartKey).
  key: string;
  itemId: string;
  // Dish name, with the variant and add-ons for customised lines.
  name: string;
  // Unit price, variant and add-ons included.
  price: number;
  quantity: number;
  // "addon": an add-on ordered without its dish (`addons` holds it).
  kind?: "item" | "combo" | "addon";
  imageUrl?: string;
  variant?: string;
  addons?: string[];
  // Guest's special instruction ("less spicy").
  note?: string;
};

export function cartKey(line: { itemId: string; kind?: "item" | "combo" | "addon"; variant?: string; addons?: string[] }) {
  return [line.kind ?? "item", line.itemId, line.variant ?? "", (line.addons ?? []).join(",")].join("|");
}

// Sheet that slides up from the bottom of the phone frame.
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40 animate-in fade-in" />
      <div className="relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[2rem] bg-white text-neutral-900 shadow-2xl animate-in slide-in-from-bottom duration-200">
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0 flex-1">{title}</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-200/70 text-neutral-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && (
          <div className="border-t border-neutral-200 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">{footer}</div>
        )}
      </div>
    </div>
  );
}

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
  // Limited stock: how many are left today. Unset = unlimited.
  stockLeft?: number;
  // Half/Full, sizes: guests pick one; its price replaces `price`.
  variants?: { name: string; price: number }[];
  // Optional paid extras.
  addons?: { name: string; price: number }[];
};

// Light, phone-width frame for the whole customer experience.
export function QRShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-neutral-100 text-neutral-900">
      <div className="mx-auto min-h-dvh max-w-md bg-neutral-50">{children}</div>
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
// Dish photo on its own, no plate or frame: a rounded square like the
// category icons.
export function Plate({ src, alt, size = "md" }: { src?: string; alt: string; size?: "sm" | "md" }) {
  return (
    <div className={cn("shrink-0 overflow-hidden rounded-2xl", size === "md" ? "h-20 w-20" : "h-16 w-16")}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-neutral-100">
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
        tone === "dark" ? "bg-neutral-100" : "bg-orange-50"
      )}
    >
      <button
        type="button"
        onClick={onDecrease}
        aria-label="Decrease quantity"
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
          tone === "dark" ? "text-orange-600 hover:bg-neutral-200/70" : "text-orange-500 hover:bg-orange-100"
        )}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span
        className={cn(
          "w-5 text-center text-sm font-semibold tabular-nums",
          tone === "dark" ? "text-neutral-900" : "text-neutral-900"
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
          tone === "dark" ? "text-orange-600 hover:bg-neutral-200/70" : "text-orange-500 hover:bg-orange-100"
        )}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

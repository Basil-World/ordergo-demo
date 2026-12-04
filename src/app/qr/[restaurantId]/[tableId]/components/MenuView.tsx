"use client";

import { useRef, useState } from "react";
import {
  Check,
  ChefHat,
  ChevronRight,
  Home,
  Info,
  Layers,
  LayoutGrid,
  Percent,
  Plus,
  Search,
  Tag,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CartItem, MenuItem, Plate, PublicOffer, QtyStepper, VegMark } from "./shared";

type Category = { _id: string; name: string };

type Props = {
  restaurant: { name: string; logoUrl?: string };
  tableLabel?: string;
  categories: Category[];
  items: MenuItem[];
  offers: PublicOffer[];
  appliedOfferId: string | null;
  cart: CartItem[];
  totalItems: number;
  format: (n: number) => string;
  onAdd: (item: MenuItem) => void;
  onRemove: (itemId: string, kind?: "item" | "combo") => void;
  onAddCombo: (combo: PublicOffer) => void;
  onToggleOffer: (offerId: string) => void;
  onOpenOrder: () => void;
  onOpenInfo: () => void;
  // false on the menu-only plan: no add buttons, offers to apply or order.
  canOrder: boolean;
  // Per-cafe options set by the super admin.
  showPromoBanners: boolean;
  showItemImages: boolean;
};

export function MenuView({
  restaurant,
  tableLabel,
  categories,
  items,
  offers,
  appliedOfferId,
  cart,
  totalItems,
  format,
  onAdd,
  onRemove,
  onAddCombo,
  onToggleOffer,
  onOpenOrder,
  onOpenInfo,
  canOrder,
  showPromoBanners,
  showItemImages,
}: Props) {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const query = searchQuery.trim().toLowerCase();
  const searched = query
    ? items.filter((i) => i.name.toLowerCase().includes(query) || i.description.toLowerCase().includes(query))
    : items;
  const visibleItems = activeCategory === "all" ? searched : searched.filter((i) => i.categoryId === activeCategory);

  // Group under category headings in the "All" view.
  const groups =
    activeCategory === "all"
      ? categories
          .map((c) => ({ category: c, items: visibleItems.filter((i) => i.categoryId === c._id) }))
          .filter((g) => g.items.length > 0)
      : [{ category: categories.find((c) => c._id === activeCategory), items: visibleItems }];

  const featured = items.find((i) => i.isAvailable && i.imageUrl) ?? items.find((i) => i.isAvailable);
  const categoryThumb = (categoryId: string) =>
    showItemImages ? items.find((i) => i.categoryId === categoryId && i.imageUrl)?.imageUrl : undefined;

  const scrollToList = () => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  // Switch category; if the list's top has scrolled away, bring it back so
  // the chosen category starts in view.
  const selectCategory = (categoryId: string) => {
    setActiveCategory(categoryId);
    if ((listRef.current?.getBoundingClientRect().top ?? 0) < 0) scrollToList();
  };

  const renderOfferLabel = (offer: PublicOffer) => {
    if (offer.badgeText) return offer.badgeText;
    if (offer.kind === "combo") {
      const savings =
        offer.comboPrice !== undefined && offer.originalPrice > offer.comboPrice
          ? offer.originalPrice - offer.comboPrice
          : 0;
      return savings > 0 ? `SAVE ${format(savings)}` : "COMBO";
    }
    if (offer.discountType === "percent" && offer.discountValue) {
      return `${offer.discountValue}% OFF`;
    }
    if (offer.discountType === "fixed" && offer.discountValue) {
      return `${format(offer.discountValue)} OFF`;
    }
    return "OFFER";
  };

  const renderItem = (item: MenuItem) => {
    const inCart = cart.find((c) => c.itemId === item._id && (c.kind ?? "item") === "item");
    return (
      <div key={item._id} className={cn("flex items-center gap-3 py-3", !item.isAvailable && "opacity-50")}>
        {showItemImages && <Plate src={item.imageUrl} alt={item.name} size="sm" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <VegMark type={item.type} />
            <p className="truncate text-sm font-medium text-white">{item.name}</p>
          </div>
          {item.description && (
            <p className="mt-0.5 line-clamp-1 text-xs text-neutral-400">{item.description}</p>
          )}
          <p className="mt-1 text-sm font-semibold text-orange-400">{format(item.price)}</p>
        </div>
        {!item.isAvailable ? (
          <span className="shrink-0 text-xs font-medium text-neutral-400">Sold out</span>
        ) : !canOrder ? null : inCart ? (
          <QtyStepper
            quantity={inCart.quantity}
            onDecrease={() => onRemove(item._id, "item")}
            onIncrease={() => onAdd(item)}
          />
        ) : (
          <button
            type="button"
            onClick={() => onAdd(item)}
            aria-label={`Add ${item.name}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg shadow-orange-500/30 transition-transform active:scale-90"
          >
            <Plus className="h-5 w-5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="pb-32">
      {/* Top bar */}
      <header className="flex items-center justify-between gap-3 px-5 pt-6">
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-4">
          {restaurant.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-500">
              <ChefHat className="h-4 w-4 text-white" />
            </span>
          )}
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-white">{restaurant.name}</p>
            {tableLabel && <p className="truncate text-[11px] text-neutral-400">{tableLabel}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((o) => !o);
            if (searchOpen) setSearchQuery("");
          }}
          aria-label={searchOpen ? "Close search" : "Search menu"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white"
        >
          {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
        </button>
      </header>

      {searchOpen && (
        <div className="px-5 pt-4">
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for food..."
            className="h-11 w-full rounded-full border border-white/10 bg-white/5 px-5 text-sm text-white placeholder:text-neutral-500 outline-none focus:border-orange-500"
          />
        </div>
      )}

      {/* Top bar offers & combos */}
      {showPromoBanners && !query && offers.length > 0 && (
        <section aria-label="Offers and combos" className="pt-5">
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-5 snap-x snap-mandatory">
            {offers.map((offer) => {
              const isCombo = offer.kind === "combo";
              const comboInCart = isCombo
                ? cart.find((c) => c.itemId === offer._id && c.kind === "combo")
                : undefined;
              const isApplied = appliedOfferId === offer._id;
              const hasDiscount =
                !isCombo &&
                (offer.discountType === "percent" || offer.discountType === "fixed") &&
                (offer.discountValue ?? 0) > 0;

              return (
                <div
                  key={offer._id}
                  className={cn(
                    "relative flex min-h-36 shrink-0 snap-center items-center overflow-hidden rounded-3xl p-5",
                    offers.length === 1 ? "w-full" : "w-[86%]",
                    isCombo
                      ? "bg-orange-200 text-neutral-900"
                      : "border border-orange-500/30 bg-white/10 text-white"
                  )}
                >
                  <div className={cn("relative z-10 space-y-2.5", offer.imageUrl ? "max-w-[66%]" : "w-full")}>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                          isCombo
                            ? "bg-neutral-900 text-orange-300"
                            : "bg-orange-500 text-white"
                        )}
                      >
                        {isCombo ? (
                          <Layers className="h-3 w-3" />
                        ) : hasDiscount && canOrder ? (
                          <Percent className="h-3 w-3" />
                        ) : (
                          <Tag className="h-3 w-3" />
                        )}
                        {renderOfferLabel(offer)}
                      </span>
                      {!isCombo && offer.minOrderAmount ? (
                        <span className="text-[11px] text-neutral-300">
                          Min {format(offer.minOrderAmount)}
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <h2 className="text-lg font-bold leading-snug">{offer.title}</h2>
                      {isCombo && offer.comboItems.length > 0 ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-neutral-700">
                          {offer.comboItems
                            .map((i) => (i.quantity > 1 ? `${i.quantity}× ${i.name}` : i.name))
                            .join(" + ")}
                        </p>
                      ) : offer.description ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-neutral-300">
                          {offer.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3 pt-0.5">
                      {isCombo && offer.comboPrice !== undefined ? (
                        <>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-base font-extrabold tabular-nums">
                              {format(offer.comboPrice)}
                            </span>
                            {offer.originalPrice > offer.comboPrice && (
                              <span className="text-xs text-neutral-600 line-through tabular-nums">
                                {format(offer.originalPrice)}
                              </span>
                            )}
                          </div>
                          {!offer.allItemsAvailable ? (
                            <span className="rounded-full bg-neutral-900/10 px-3 py-1 text-xs font-medium text-neutral-700">
                              Unavailable
                            </span>
                          ) : !canOrder ? null : comboInCart ? (
                            <QtyStepper
                              tone="light"
                              quantity={comboInCart.quantity}
                              onDecrease={() => onRemove(offer._id, "combo")}
                              onIncrease={() => onAddCombo(offer)}
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddCombo(offer)}
                              className="flex h-8 items-center gap-1 rounded-full bg-neutral-900 px-3.5 text-xs font-semibold text-white transition-transform active:scale-95"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add Combo
                            </button>
                          )}
                        </>
                      ) : hasDiscount ? (
                        <button
                          type="button"
                          onClick={() => onToggleOffer(offer._id)}
                          className={cn(
                            "flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-transform active:scale-95",
                            isApplied
                              ? "bg-green-500 text-white"
                              : "bg-orange-500 text-white"
                          )}
                        >
                          {isApplied && <Check className="h-3.5 w-3.5" />}
                          {isApplied ? "Applied" : "Apply Offer"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={scrollToList}
                          className="flex h-8 items-center gap-1 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white"
                        >
                          Explore Menu
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {offer.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={offer.imageUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="absolute -right-6 top-1/2 h-32 w-32 -translate-y-1/2 rotate-12 rounded-full object-cover shadow-2xl shadow-black/40"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Fallback promo banner when no active offers/combos */}
      {showPromoBanners && !query && offers.length === 0 && featured && (
        <section className="px-5 pt-5">
          <div className="relative flex min-h-36 items-center overflow-hidden rounded-3xl bg-orange-200 p-5">
            <div className="relative z-10 max-w-[60%] space-y-4">
              <h2 className="text-xl font-bold leading-tight text-neutral-900">
                Do you like {featured.name}?
              </h2>
              <button
                type="button"
                onClick={scrollToList}
                aria-label="Browse the menu"
                className="flex h-10 items-center gap-0.5 rounded-xl bg-neutral-900 px-4 text-white"
              >
                <ChevronRight className="h-4 w-4 opacity-40" />
                <ChevronRight className="-ml-2.5 h-4 w-4 opacity-70" />
                <ChevronRight className="-ml-2.5 h-4 w-4" />
              </button>
            </div>
            {showItemImages && featured.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={featured.imageUrl}
                alt=""
                className="absolute -right-6 top-1/2 h-36 w-36 -translate-y-1/2 rotate-12 rounded-full object-cover shadow-2xl shadow-orange-900/30"
              />
            )}
          </div>
        </section>
      )}

      {/* Categories on a vertical rail at the left edge, items beside it */}
      <div className="mt-5 flex items-start gap-3 pl-2 pr-5">
        <nav
          aria-label="Menu categories"
          className="no-scrollbar sticky top-2 flex max-h-[calc(100dvh-6.5rem)] w-[4.5rem] shrink-0 flex-col gap-1.5 overflow-y-auto pb-2"
        >
          {[{ _id: "all", name: "All" }, ...categories].map((c) => {
            const isAll = c._id === "all";
            const thumb = isAll ? undefined : categoryThumb(c._id);
            const active = activeCategory === c._id;
            return (
              <button
                key={c._id}
                type="button"
                onClick={() => selectCategory(c._id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-2 text-center text-[11px] font-medium leading-tight transition-colors",
                  active ? "bg-orange-500 text-white" : "text-neutral-400 hover:bg-white/5"
                )}
              >
                <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-neutral-900">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : isAll ? (
                    <LayoutGrid className="h-4 w-4 text-orange-400" />
                  ) : (
                    <ChefHat className="h-4 w-4 text-orange-400" />
                  )}
                </span>
                <span className="line-clamp-2 w-full break-words">{c.name}</span>
              </button>
            );
          })}
        </nav>

        {/* Items */}
        <div ref={listRef} className="min-w-0 flex-1 scroll-mt-4">
          {groups.length === 0 || groups.every((g) => g.items.length === 0) ? (
            <div className="py-16 text-center text-neutral-500">
              <ChefHat className="mx-auto mb-2 h-10 w-10 opacity-60" />
              <p className="text-sm">No items found</p>
            </div>
          ) : (
            groups.map((g, idx) => (
              <section key={g.category?._id ?? idx} className="mb-2">
                {activeCategory === "all" && g.category && (
                  <h3 className="pb-1 pt-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    {g.category.name}
                  </h3>
                )}
                <div className="divide-y divide-white/5">{g.items.map(renderItem)}</div>
              </section>
            ))
          )}
        </div>
      </div>

      {/* Bottom nav */}
      <div className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto flex max-w-md items-center justify-between border-t border-white/10 bg-neutral-950/95 px-8 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Back to top"
            className="flex flex-col items-center gap-1 text-white"
          >
            <Home className="h-5 w-5" />
            <span className="h-1 w-1 rounded-full bg-white" />
          </button>

          {canOrder ? (
            <button
              type="button"
              onClick={onOpenOrder}
              className="relative flex h-12 items-center gap-2 rounded-full bg-orange-500 px-7 text-sm font-semibold text-white shadow-lg shadow-orange-500/30 transition-transform active:scale-95"
            >
              My Order
              {totalItems > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-orange-600">
                  {totalItems}
                </span>
              )}
            </button>
          ) : (
            <p className="text-center text-xs text-neutral-400">Ask our staff to take your order</p>
          )}

          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="About"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-neutral-300"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

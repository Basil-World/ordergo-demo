"use client";

import { useRef, useState } from "react";
import { OfferDots, OfferScroller } from "./OfferScroller";
import {
  Check,
  ChefHat,
  ChevronRight,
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
import { LOW_STOCK } from "@/../convex/lib/stock";
import { portionLabels } from "@/../convex/lib/itemOptions";
import { Id } from "@/../convex/_generated/dataModel";
import { GuestServiceButton } from "./GuestService";
import { CartItem, MenuItem, Plate, PublicOffer, QtyStepper, VegMark } from "./shared";

type Category = { _id: string; name: string; imageUrl?: string };

type Props = {
  restaurant: { name: string; logoUrl?: string };
  tableLabel?: string;
  restaurantId: Id<"restaurants">;
  tableId: Id<"tables">;
  // Guest extras the cafe has switched on.
  itemOptions: boolean;
  serviceCalls: boolean;
  feedback: boolean;
  categories: Category[];
  items: MenuItem[];
  offers: PublicOffer[];
  appliedOfferId: string | null;
  cart: CartItem[];
  totalItems: number;
  format: (n: number) => string;
  onAdd: (item: MenuItem) => void;
  // Opens the dish's sheet: description, options and quantity.
  onOpenItem: (item: MenuItem) => void;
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
  restaurantId,
  tableId,
  itemOptions,
  serviceCalls,
  feedback,
  categories,
  items,
  offers,
  appliedOfferId,
  cart,
  totalItems,
  format,
  onAdd,
  onOpenItem,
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
  // Veg / non-veg filter from the capsules above the list.
  const [diet, setDiet] = useState<"all" | "veg" | "non-veg">("all");
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const openSearch = () => {
    setSearchOpen(true);
    // The box is always mounted, so focus it by hand as it slides open.
    requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
  };
  const closeSearch = () => {
    setSearchOpen(false);
    setSearchQuery("");
    searchRef.current?.blur();
  };

  const query = searchQuery.trim().toLowerCase();
  const searched = (
    query
      ? items.filter((i) => i.name.toLowerCase().includes(query) || i.description.toLowerCase().includes(query))
      : items
  ).filter((i) => diet === "all" || i.type === diet);
  const visibleItems = activeCategory === "all" ? searched : searched.filter((i) => i.categoryId === activeCategory);

  // Group under category headings in the "All" view.
  const groups =
    activeCategory === "all"
      ? categories
          .map((c) => ({ category: c, items: visibleItems.filter((i) => i.categoryId === c._id) }))
          .filter((g) => g.items.length > 0)
      : [{ category: categories.find((c) => c._id === activeCategory), items: visibleItems }];

  // The drinks category (named Beverages, Drinks, Juices…) gets a capsule.
  const drinkCategories = categories.filter((c) =>
    /beverage|drink|juice|shake|smoothie|mocktail|coffee|\btea\b/i.test(c.name)
  );
  const featured = items.find((i) => i.isAvailable && i.imageUrl) ?? items.find((i) => i.isAvailable);
  // An offer carousel or the fallback promo banner sits above the menu.
  const hasBanner = showPromoBanners && !query && (offers.length > 0 || !!featured);
  // The category's own picture; otherwise its first dish photo (when the
  // cafe shows food photos).
  const categoryThumb = (categoryId: string) =>
    categories.find((c) => c._id === categoryId)?.imageUrl ??
    (showItemImages ? items.find((i) => i.categoryId === categoryId && i.imageUrl)?.imageUrl : undefined);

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
    // All of the dish's lines (each variant / add-on mix is its own line).
    const inCartQty = cart
      .filter((c) => c.itemId === item._id && (c.kind ?? "item") === "item")
      .reduce((n, c) => n + c.quantity, 0);
    const customisable =
      itemOptions && ((item.variants?.length ?? 0) > 0 || (item.addons?.length ?? 0) > 0);
    const hasVariants = itemOptions && (item.variants?.length ?? 0) > 0;
    const openable = canOrder && item.isAvailable;
    return (
      <div key={item._id} className={cn("flex items-center gap-3 py-3", !item.isAvailable && "opacity-50")}>
        {/* Tapping the dish opens its sheet with the description; the list
            stays short. A view-only menu has no sheet, so it shows it here. */}
        <button
          type="button"
          disabled={!openable}
          onClick={() => onOpenItem(item)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
        >
        {showItemImages && <Plate src={item.imageUrl} alt={item.name} size="sm" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <VegMark type={item.type} />
            <p className="truncate text-sm font-medium text-neutral-900">{item.name}</p>
          </div>
          {item.description && !openable && (
            <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500">{item.description}</p>
          )}
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm font-semibold text-orange-600">
            {hasVariants ? (
              // Every portion's price, so guests compare without opening: "H ₹180  F ₹320".
              portionLabels(item.variants!).map((label, i) => (
                <span key={item.variants![i].name} title={item.variants![i].name} className="whitespace-nowrap">
                  {/* An outlined circle for Q/H/F; a pill when the full name shows. */}
                  <span className="mr-1 inline-flex h-4 min-w-4 -translate-y-px items-center justify-center rounded-full border border-neutral-900 px-1 align-middle text-[10px] font-medium leading-none text-neutral-900">
                    {label}
                  </span>
                  {format(item.variants![i].price)}
                </span>
              ))
            ) : (
              <span>
                {format(item.price)}
                {/* Add-ons can raise the price: "₹60 onwards". */}
                {customisable && <span className="ml-1 text-xs font-normal text-neutral-500">onwards</span>}
              </span>
            )}
            {item.isAvailable && item.stockLeft !== undefined && item.stockLeft <= LOW_STOCK && (
              <span className="text-xs font-medium text-amber-700">Only {item.stockLeft} left</span>
            )}
          </p>
        </div>
        </button>
        {!item.isAvailable ? (
          <span className="shrink-0 text-xs font-medium text-neutral-500">Sold out</span>
        ) : !canOrder ? null : inCartQty > 0 ? (
          <QtyStepper
            quantity={inCartQty}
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
      <header className="flex items-center justify-between gap-3 border-b border-neutral-100 bg-white px-5 pb-4 pt-6">
        <div className="flex min-w-0 items-center gap-2">
          {restaurant.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-500">
              <ChefHat className="h-4 w-4 text-white" />
            </span>
          )}
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-neutral-900">{restaurant.name}</p>
            {tableLabel && <p className="truncate text-[11px] text-neutral-500">{tableLabel}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        <GuestServiceButton
          restaurantId={restaurantId}
          tableId={tableId}
          serviceCalls={serviceCalls}
          feedback={feedback}
        />
        <button
          type="button"
          onClick={onOpenInfo}
          aria-label="About"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 text-neutral-900"
        >
          <Info className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => (searchOpen ? closeSearch() : openSearch())}
          aria-label={searchOpen ? "Close search" : "Search menu"}
          aria-expanded={searchOpen}
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
            searchOpen
              ? "border-orange-500 bg-orange-50 text-orange-600"
              : "border-neutral-200 bg-neutral-100 text-neutral-900"
          )}
        >
          {/* The magnifier turns into a cross: one spins out as the other spins in. */}
          <span className="relative h-4 w-4">
            <Search
              className={cn(
                "absolute inset-0 h-4 w-4 transition-all duration-200 ease-out motion-reduce:transition-none",
                searchOpen ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"
              )}
            />
            <X
              className={cn(
                "absolute inset-0 h-4 w-4 transition-all duration-200 ease-out motion-reduce:transition-none",
                searchOpen ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"
              )}
            />
          </span>
        </button>
        </div>
      </header>

      {/* Search box: always mounted so it can slide open and closed. The
          height grows from 0 (grid rows 0fr → 1fr) while the box fades in
          and drops into place. */}
      <div
        inert={!searchOpen}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          searchOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <div
            className={cn(
              "px-5 pb-0.5 pt-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              searchOpen ? "translate-y-0 scale-100" : "-translate-y-3 scale-[0.97]"
            )}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                placeholder="Search for food..."
                aria-label="Search the menu"
                className="h-11 w-full rounded-full border border-neutral-200 bg-white pl-10 pr-5 text-sm text-neutral-900 shadow-sm placeholder:text-neutral-500 outline-none transition-colors focus:border-orange-500 [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top bar offers & combos */}
      {showPromoBanners && !query && offers.length > 0 && (
        <section aria-label="Offers and combos" className="relative z-10 pt-5">
          <OfferScroller>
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
              // With a photo: a dark thumbnail-style banner, the photo filling
              // the right and fading into black on the left.
              const banner = !!offer.imageUrl;

              return (
                <div
                  key={offer._id}
                  className={cn(
                    "relative flex shrink-0 snap-center overflow-hidden rounded-3xl p-5 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)] ring-1",
                    offers.length === 1 ? "w-full" : "w-[86%]",
                    banner
                      ? "aspect-[12/5] items-center bg-neutral-950 py-4 text-white ring-white/10"
                      : isCombo
                        ? "min-h-36 items-center bg-gradient-to-br from-orange-500 to-orange-700 text-white ring-white/15"
                        : "min-h-36 items-center bg-gradient-to-br from-orange-50 to-orange-100 text-neutral-900 ring-orange-200"
                  )}
                >
                  {/* Glossy shine: a soft highlight across the top and a light edge. */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -left-1/4 -top-1/2 z-[5] h-full w-[150%] rotate-[-8deg] bg-gradient-to-b from-white/30 via-white/5 to-transparent"
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 z-[5] rounded-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                  />
                  {banner && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={offer.imageUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-y-0 right-0 h-full w-[72%] object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-neutral-950 from-30% via-neutral-950/70 via-55% to-transparent" />
                      <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/60 to-transparent to-50%" />
                    </>
                  )}
                  <div className={cn("relative z-10", banner ? "max-w-[62%] space-y-2" : "w-full space-y-2.5")}>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                          banner
                            ? "bg-orange-500 text-white"
                            : isCombo
                              ? "bg-white text-orange-700"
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
                        <span className={cn("text-[11px]", banner ? "text-white/70" : "text-neutral-600")}>
                          Min {format(offer.minOrderAmount)}
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <h2 className={cn("font-bold leading-snug", "text-lg")}>{offer.title}</h2>
                      {isCombo && offer.comboItems.length > 0 ? (
                        <p className={cn("mt-0.5 line-clamp-2 text-xs", banner ? "text-white/75" : "text-orange-100")}>
                          {offer.comboItems
                            .map((i) => (i.quantity > 1 ? `${i.quantity}× ${i.name}` : i.name))
                            .join(" + ")}
                        </p>
                      ) : offer.description ? (
                        <p className={cn("mt-0.5 line-clamp-2 text-xs", banner ? "text-white/75" : "text-neutral-600")}>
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
                              <span className={cn("text-xs line-through tabular-nums", banner ? "text-white/60" : "text-orange-200")}>
                                {format(offer.originalPrice)}
                              </span>
                            )}
                          </div>
                          {!offer.allItemsAvailable ? (
                            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white">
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
                              className={cn(
                                "flex h-8 items-center gap-1 rounded-full px-3.5 text-xs font-semibold text-white transition-transform active:scale-95",
                                banner ? "bg-orange-500 shadow-lg shadow-orange-500/30" : "bg-neutral-900"
                              )}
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
                          className="flex h-8 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-semibold text-neutral-900 ring-1 ring-orange-200"
                        >
                          Explore Menu
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <OfferDots />
                </div>
              );
            })}
          </OfferScroller>
        </section>
      )}

      {/* Fallback promo banner when no active offers/combos */}
      {showPromoBanners && !query && offers.length === 0 && featured && (
        <section className="relative z-10 px-5 pt-5">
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
      <div className="mt-5 flex gap-3 pr-5">
        {/* A white panel with a shadow on its right edge, running the full
            length of the list, so the rail reads apart from the dishes. */}
        {/* With a banner above, the panel's top tucks just under the banner's
            bottom edge; with none it starts on its own with a rounded corner. */}
        <aside
          className={cn(
            "relative w-[4.75rem] shrink-0 rounded-r-3xl bg-white pl-1",
            hasBanner && "-mt-10 pt-10",
            "shadow-[6px_0_16px_-6px_rgba(0,0,0,0.16)]"
          )}
        >
        <nav
          aria-label="Menu categories"
          className="no-scrollbar sticky top-2 flex max-h-[calc(100dvh-6.5rem)] w-[4.5rem] shrink-0 flex-col gap-1.5 overflow-y-auto py-2"
        >
          {/* "All" lives in the capsule row above the dishes. */}
          {categories.map((c) => {
            const thumb = categoryThumb(c._id);
            const active = activeCategory === c._id;
            return (
              <button
                key={c._id}
                type="button"
                onClick={() => selectCategory(c._id)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex w-full flex-col items-center gap-1 px-1 py-1.5 text-center leading-tight transition-colors",
                  active ? "text-[12px] font-semibold text-orange-600" : "text-[11px] font-medium text-neutral-500"
                )}
              >
                {/* The chosen category is larger. */}
                <span
                  className={cn(
                    "flex items-center justify-center overflow-hidden bg-white transition-all duration-200",
                    active ? "rounded-[14px]" : "rounded-[10px]",
                    active
                      ? "h-[3.75rem] w-[3.75rem] ring-2 ring-orange-500"
                      : "h-11 w-11 opacity-90 ring-1 ring-neutral-200"
                  )}
                >
                  {thumb ? (
                    // A category's own picture is shown whole, so a transparent
                    // cut-out (a glass of juice) floats on the tile; a dish
                    // photo used as a stand-in fills it.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumb}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className={cn(
                        "h-full w-full",
                        "imageUrl" in c && c.imageUrl ? "object-contain p-1" : "object-cover"
                      )}
                    />
                  ) : (
                    <ChefHat className="h-4 w-4 text-orange-600" />
                  )}
                </span>
                <span className="line-clamp-2 w-full break-words">{c.name}</span>
              </button>
            );
          })}
        </nav>
        </aside>

        {/* Items */}
        <div ref={listRef} className="min-w-0 flex-1 scroll-mt-4">
          {/* Quick filters: small capsules that scroll sideways. All clears
              every filter; Veg and Non-veg narrow every category; Beverages
              picks the drinks category, the same as the rail. */}
          <div className="no-scrollbar -mr-5 mb-3 flex gap-2 overflow-x-auto pr-5" role="group" aria-label="Filters">
            <button
              type="button"
              aria-pressed={activeCategory === "all" && diet === "all"}
              onClick={() => {
                setDiet("all");
                selectCategory("all");
              }}
              className={cn(
                "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                activeCategory === "all" && diet === "all"
                  ? "border-orange-500 bg-orange-50 text-orange-700"
                  : "border-neutral-200 bg-white text-neutral-700"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
              All
            </button>
            {(["veg", "non-veg"] as const).map((t) => {
              const on = diet === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDiet(on ? "all" : t)}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors",
                    on
                      ? t === "veg"
                        ? "border-green-600 bg-green-50 text-green-700"
                        : "border-red-500 bg-red-50 text-red-700"
                      : "border-neutral-200 bg-white text-neutral-700"
                  )}
                >
                  <VegMark type={t} />
                  {t === "veg" ? "Veg" : "Non-veg"}
                </button>
              );
            })}
            {drinkCategories.map((c) => {
              const on = activeCategory === c._id;
              return (
                <button
                  key={c._id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => selectCategory(on ? "all" : c._id)}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors",
                    on ? "border-orange-500 bg-orange-50 text-orange-700" : "border-neutral-200 bg-white text-neutral-700"
                  )}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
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
                <div className="divide-y divide-neutral-100">{g.items.map(renderItem)}</div>
              </section>
            ))
          )}
        </div>
      </div>

      {/* Bottom nav */}
      <div className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto flex max-w-md items-center justify-center border-t border-neutral-200 bg-white/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          {canOrder ? (
            // Yellow so guests see this is where they place the order.
            <button
              type="button"
              onClick={onOpenOrder}
              className="relative flex h-11 w-full max-w-xs items-center justify-center gap-2.5 rounded-full bg-yellow-400 px-8 text-[15px] font-semibold text-neutral-900 shadow-lg shadow-yellow-500/40 transition-transform hover:bg-yellow-300 active:scale-95"
            >
              Give Order
              {totalItems > 0 && (
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-neutral-900 px-1.5 text-sm font-bold text-yellow-300">
                  {totalItems}
                </span>
              )}
            </button>
          ) : (
            <p className="py-2 text-center text-xs text-neutral-500">Ask our staff to take your order</p>
          )}
        </div>
      </div>
    </div>
  );
}

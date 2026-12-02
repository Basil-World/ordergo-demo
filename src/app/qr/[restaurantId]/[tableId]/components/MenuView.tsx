"use client";

import { useRef, useState } from "react";
import { ChefHat, ChevronRight, Home, Info, LayoutGrid, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CartItem, MenuItem, Plate, QtyStepper, VegMark } from "./shared";

type Category = { _id: string; name: string };

type Props = {
  restaurant: { name: string; logoUrl?: string };
  tableLabel?: string;
  categories: Category[];
  items: MenuItem[];
  cart: CartItem[];
  totalItems: number;
  format: (n: number) => string;
  onAdd: (item: MenuItem) => void;
  onRemove: (itemId: string) => void;
  onOpenOrder: () => void;
  onOpenInfo: () => void;
};

export function MenuView({
  restaurant,
  tableLabel,
  categories,
  items,
  cart,
  totalItems,
  format,
  onAdd,
  onRemove,
  onOpenOrder,
  onOpenInfo,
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
  const categoryThumb = (categoryId: string) => items.find((i) => i.categoryId === categoryId && i.imageUrl)?.imageUrl;

  const scrollToList = () => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const renderItem = (item: MenuItem) => {
    const inCart = cart.find((c) => c.itemId === item._id);
    return (
      <div key={item._id} className={cn("flex items-center gap-4 py-3", !item.isAvailable && "opacity-50")}>
        <Plate src={item.imageUrl} alt={item.name} />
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
        ) : inCart ? (
          <QtyStepper
            quantity={inCart.quantity}
            onDecrease={() => onRemove(item._id)}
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

      {/* Promo banner */}
      {featured && !query && (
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
            {featured.imageUrl && (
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

      {/* Category pills */}
      <nav className="no-scrollbar mt-5 flex gap-2 overflow-x-auto px-5 pb-1">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-sm font-medium transition-colors",
            activeCategory === "all" ? "bg-orange-500 text-white" : "bg-white/5 text-neutral-300"
          )}
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900">
            <LayoutGrid className="h-4 w-4 text-orange-400" />
          </span>
          All
        </button>
        {categories.map((c) => {
          const thumb = categoryThumb(c._id);
          const active = activeCategory === c._id;
          return (
            <button
              key={c._id}
              type="button"
              onClick={() => setActiveCategory(c._id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-sm font-medium transition-colors",
                active ? "bg-orange-500 text-white" : "bg-white/5 text-neutral-300"
              )}
            >
              <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-neutral-900">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt="" className="h-full w-full object-cover" />
                ) : (
                  <ChefHat className="h-4 w-4 text-orange-400" />
                )}
              </span>
              {c.name}
            </button>
          );
        })}
      </nav>

      {/* Items */}
      <div ref={listRef} className="scroll-mt-4 px-5 pt-4">
        {groups.length === 0 || groups.every((g) => g.items.length === 0) ? (
          <div className="py-16 text-center text-neutral-500">
            <ChefHat className="mx-auto mb-2 h-10 w-10 opacity-60" />
            <p className="text-sm">No items found</p>
          </div>
        ) : (
          groups.map((g, idx) => (
            <section key={g.category?._id ?? idx} className="mb-2">
              {activeCategory === "all" && g.category && (
                <h3 className="pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  {g.category.name}
                </h3>
              )}
              <div className="divide-y divide-white/5">{g.items.map(renderItem)}</div>
            </section>
          ))
        )}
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

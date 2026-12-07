"use client";

// Stock page: every menu item with limited stock, how many are left today,
// and quick ways to update it. Counts go down when a waiter accepts an order
// (convex/lib/stock.ts); at 0 an item is sold out on the customer menu.
import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { Minus, Package, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useShopAccess } from "@/hooks/use-shop-role";
import { canInShop } from "@/../convex/lib/features";
import { LOW_STOCK } from "@/../convex/lib/stock";
import { convexErrorText } from "@/lib/convex-error";
import { cn } from "@/lib/utils";

type Filter = "all" | "low" | "out";
type StockItem = NonNullable<ReturnType<typeof useStockList>>[number];

function useStockList(restaurantId: Id<"restaurants">) {
  return useQuery(api.functions.stock.list, { restaurantId });
}

const isOut = (item: StockItem) => item.left <= 0;
const isLow = (item: StockItem) => item.left > 0 && item.left <= LOW_STOCK;

export default function StockPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const access = useShopAccess(restaurantId);
  const canEditMenu = !!access && canInShop(access.role, access.features, "menu");

  const items = useStockList(restaurantId);
  const refillAll = useMutation(api.functions.stock.refillAll);
  const [filter, setFilter] = useState<Filter>("all");
  const [confirmRefill, setConfirmRefill] = useState(false);
  const [refilling, setRefilling] = useState(false);

  const all = items ?? [];
  const lowCount = all.filter(isLow).length;
  const outCount = all.filter(isOut).length;
  const visible = filter === "low" ? all.filter(isLow) : filter === "out" ? all.filter(isOut) : all;
  const dailyCount = all.filter((i) => i.dailyStock !== undefined).length;

  const doRefill = async () => {
    setRefilling(true);
    try {
      const n = await refillAll({ restaurantId });
      toast.success(`Refilled ${n} item${n === 1 ? "" : "s"} to their daily stock`);
      setConfirmRefill(false);
    } catch (error) {
      toast.error(convexErrorText(error, "Could not refill the stock"));
    } finally {
      setRefilling(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-28">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Stock</h1>
          <p className="text-sm text-muted-foreground">
            Goes down as orders are accepted. At 0 an item is sold out for customers.
          </p>
        </div>
        {dailyCount > 0 && (
          <Button variant="outline" className="gap-2 rounded-full" onClick={() => setConfirmRefill(true)}>
            <RefreshCw className="h-4 w-4" /> Refill daily items
          </Button>
        )}
      </div>

      {all.length > 0 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Stock filter">
          {(
            [
              { value: "all", label: "All", count: all.length },
              { value: "low", label: "Running low", count: lowCount },
              { value: "out", label: "Sold out", count: outCount },
            ] as const
          ).map((chip) => (
            <button
              key={chip.value}
              type="button"
              role="tab"
              aria-selected={filter === chip.value}
              onClick={() => setFilter(chip.value)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                filter === chip.value
                  ? "border-orange-500 bg-orange-500 text-white"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/5 dark:text-gray-200"
              )}
            >
              {chip.label} · {chip.count}
            </button>
          ))}
        </div>
      )}

      {items === undefined ? (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
        </div>
      ) : all.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed py-16 text-center">
          <Package className="h-10 w-10 text-muted-foreground" />
          <div>
            <p className="font-medium">No items with limited stock</p>
            <p className="text-sm text-muted-foreground">
              Turn on &ldquo;Limited stock&rdquo; for an item in the menu to track it here.
            </p>
          </div>
          {canEditMenu && (
            <Button asChild className="rounded-full bg-orange-500 text-white hover:bg-orange-600">
              <Link href={`/manage/${restaurantId}/menu`}>Go to menu</Link>
            </Button>
          )}
        </div>
      ) : visible.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {filter === "out" ? "Nothing is sold out." : "Nothing is running low."}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => (
            <StockRow key={item._id} restaurantId={restaurantId} item={item} />
          ))}
        </ul>
      )}

      <AlertDialog open={confirmRefill} onOpenChange={(o) => !refilling && setConfirmRefill(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Refill daily items now?</AlertDialogTitle>
            <AlertDialogDescription>
              {dailyCount} item{dailyCount === 1 ? "" : "s"} with a daily refill go back to their daily stock now.
              This also happens on its own at the start of each day.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={refilling}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={refilling}
              onClick={(e) => {
                e.preventDefault();
                doRefill();
              }}
              className="bg-orange-500 text-white hover:bg-orange-600"
            >
              Refill
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// One item: name, status, and a -/count/+ stepper. Tapping the count lets
// you type a new number (e.g. after cooking a fresh batch).
function StockRow({ restaurantId, item }: { restaurantId: Id<"restaurants">; item: StockItem }) {
  const setStock = useMutation(api.functions.stock.setStock);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 0) {
      toast.error("Enter a whole number of 0 or more");
      return;
    }
    setBusy(true);
    try {
      await setStock({ restaurantId, itemId: item._id, quantity });
    } catch (error) {
      toast.error(convexErrorText(error, "Could not update the stock"));
    } finally {
      setBusy(false);
    }
  };

  const commitDraft = async () => {
    setEditing(false);
    if (draft.trim() === "" || Number(draft) === item.left) return;
    await save(Number(draft));
  };

  const out = isOut(item);
  const low = isLow(item);

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-2xl border bg-white/70 p-3 shadow-sm dark:bg-white/5",
        out ? "border-red-200 dark:border-red-500/30" : "border-gray-100 dark:border-white/10"
      )}
    >
      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-gray-100 dark:bg-white/10">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt="" loading="lazy" className={cn("h-full w-full object-cover", out && "opacity-50")} />
        ) : (
          <Package className="absolute inset-0 m-auto h-5 w-5 text-muted-foreground" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{item.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {item.categoryName}
          {item.dailyStock !== undefined && ` · Refills to ${item.dailyStock} daily`}
        </p>
        <span
          className={cn(
            "mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium",
            out
              ? "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
              : low
                ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          )}
        >
          {out ? "Sold out" : low ? "Running low" : "In stock"}
          {!item.isAvailable && " · hidden from menu"}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="h-9 w-9 rounded-full"
          disabled={busy || item.left <= 0}
          onClick={() => save(item.left - 1)}
          aria-label={`One less ${item.name}`}
        >
          <Minus className="h-4 w-4" />
        </Button>
        {editing ? (
          <input
            type="number"
            inputMode="numeric"
            min={0}
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setEditing(false);
            }}
            aria-label={`Stock for ${item.name}`}
            className="h-9 w-16 rounded-lg border bg-transparent text-center text-lg font-bold tabular-nums outline-none focus:ring-2 focus:ring-orange-500"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(String(item.left));
              setEditing(true);
            }}
            disabled={busy}
            title="Tap to type a number"
            aria-label={`${item.left} ${item.name} left. Tap to change`}
            className={cn(
              "h-9 min-w-12 rounded-lg px-2 text-lg font-bold tabular-nums hover:bg-gray-100 dark:hover:bg-white/10",
              out ? "text-red-600 dark:text-red-400" : low ? "text-amber-600 dark:text-amber-400" : ""
            )}
          >
            {item.left}
          </button>
        )}
        <Button
          type="button"
          size="icon"
          className="h-9 w-9 rounded-full bg-orange-500 text-white hover:bg-orange-600"
          disabled={busy}
          onClick={() => save(item.left + 1)}
          aria-label={`One more ${item.name}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );
}

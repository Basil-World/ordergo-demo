"use client";

// Waiter order taking: the waiter picks a table and dishes on their own
// phone, e.g. when a guest calls them over instead of ordering by QR. The
// order goes straight to the kitchen (already accepted).
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeft, Check, Loader2, Minus, Plus, Search, Trash2 } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Doc, Id } from "@/../convex/_generated/dataModel";
import { lineName, MAX_NOTE, NOTE_SUGGESTIONS } from "@/../convex/lib/itemOptions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { convexErrorText } from "@/lib/convex-error";
import { cn } from "@/lib/utils";

type MenuItem = Doc<"menuItems"> & { stockLeft?: number; soldOut: boolean };

type Line = {
  key: string;
  itemId: Id<"menuItems">;
  name: string;
  unitPrice: number;
  quantity: number;
  variant?: string;
  addons: string[];
  note?: string;
};

const money = (n: number) => `₹${Math.round(n * 100) / 100}`;

function unitPriceOf(item: MenuItem, variant: string | undefined, addons: string[]) {
  const base = item.variants?.find((v) => v.name === variant)?.price ?? item.price;
  return base + addons.reduce((s, a) => s + (item.addons?.find((x) => x.name === a)?.price ?? 0), 0);
}

export function NewOrderDialog({
  restaurantId,
  open,
  onOpenChange,
  initialTableId,
  serviceRequestId,
}: {
  restaurantId: Id<"restaurants">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTableId?: Id<"tables">;
  // The guest's "Call waiter" request this order answers.
  serviceRequestId?: Id<"serviceRequests">;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-lg flex-col gap-3 overflow-hidden p-4 sm:p-6">
        {open && (
          <OrderForm
            key={`${initialTableId ?? ""}:${serviceRequestId ?? ""}`}
            restaurantId={restaurantId}
            initialTableId={initialTableId}
            serviceRequestId={serviceRequestId}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function OrderForm({
  restaurantId,
  initialTableId,
  serviceRequestId,
  onDone,
}: {
  restaurantId: Id<"restaurants">;
  initialTableId?: Id<"tables">;
  serviceRequestId?: Id<"serviceRequests">;
  onDone: () => void;
}) {
  const menu = useQuery(api.functions.menu.getFullMenu, { restaurantId });
  const tables = useQuery(api.functions.orders.tablesWithOpenOrders, { restaurantId });
  const createByStaff = useMutation(api.functions.orders.createByStaff);

  const [tableId, setTableId] = useState<Id<"tables"> | undefined>(initialTableId);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [choosing, setChoosing] = useState<MenuItem | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [step, setStep] = useState<"menu" | "review">("menu");
  const [saving, setSaving] = useState(false);

  const categories = menu?.categories ?? [];
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ((menu?.items ?? []) as MenuItem[]).filter(
      (i) => i.isAvailable && (!q || i.name.toLowerCase().includes(q))
    );
  }, [menu, search]);

  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const total = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const qtyOf = (itemId: string) => lines.filter((l) => l.itemId === itemId).reduce((s, l) => s + l.quantity, 0);

  const addLine = (item: MenuItem, variant: string | undefined, addons: string[]) => {
    const key = [item._id, variant ?? "", [...addons].sort().join("+")].join("|");
    setLines((prev) => {
      const at = prev.findIndex((l) => l.key === key && !l.note);
      if (at >= 0) return prev.map((l, i) => (i === at ? { ...l, quantity: l.quantity + 1 } : l));
      return [
        ...prev,
        {
          key: `${key}|${Date.now()}`,
          itemId: item._id,
          name: lineName(item.name, variant, addons),
          unitPrice: unitPriceOf(item, variant, addons),
          quantity: 1,
          variant,
          addons,
        },
      ];
    });
  };

  const tapItem = (item: MenuItem) => {
    if (item.soldOut) return;
    if ((item.variants?.length ?? 0) > 0 || (item.addons?.length ?? 0) > 0) setChoosing(item);
    else addLine(item, undefined, []);
  };

  const changeQty = (key: string, delta: number) =>
    setLines((prev) =>
      prev.flatMap((l) => (l.key !== key ? [l] : l.quantity + delta <= 0 ? [] : [{ ...l, quantity: l.quantity + delta }]))
    );

  const setNote = (key: string, note: string) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, note: note.slice(0, MAX_NOTE) || undefined } : l)));

  const submit = async () => {
    if (!tableId) {
      toast.error("Pick a table first");
      return;
    }
    setSaving(true);
    try {
      const { orderNumber } = await createByStaff({
        restaurantId,
        tableId,
        customerName: customerName.trim() || undefined,
        serviceRequestId,
        items: JSON.stringify(
          lines.map((l) => ({
            itemId: l.itemId,
            quantity: l.quantity,
            variant: l.variant,
            addons: l.addons.length ? l.addons : undefined,
            note: l.note?.trim() || undefined,
          }))
        ),
      });
      toast.success(`Order #${orderNumber} sent to the kitchen`);
      onDone();
    } catch (e) {
      toast.error(convexErrorText(e, "Couldn't place the order"));
    } finally {
      setSaving(false);
    }
  };

  // ---- Variant / add-on picker -------------------------------------------------
  if (choosing) {
    return <ChoicePanel item={choosing} onBack={() => setChoosing(null)} onAdd={(v, a) => (addLine(choosing, v, a), setChoosing(null))} />;
  }

  const tablePicker = (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">Table</p>
      {tables === undefined ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {tables
            .filter((t) => t.active)
            .map((t) => (
              <button
                key={t._id}
                type="button"
                onClick={() => setTableId(t._id)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                  tableId === t._id
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-orange-300 dark:border-white/10 dark:bg-white/5 dark:text-gray-200"
                )}
              >
                {t.label}
                {t.openOrders > 0 && <span className="ml-1 text-[10px] opacity-75">• {t.openOrders}</span>}
              </button>
            ))}
        </div>
      )}
    </div>
  );

  // ---- Review ------------------------------------------------------------------
  if (step === "review") {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <button type="button" onClick={() => setStep("menu")} aria-label="Back to menu" className="rounded-full p-1 hover:bg-muted">
              <ArrowLeft className="h-4 w-4" />
            </button>
            Review order
          </DialogTitle>
          <DialogDescription>Add notes for the kitchen, then send.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {tablePicker}
          <Input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Guest name (optional)"
            maxLength={60}
          />
          <ul className="space-y-2">
            {lines.map((l) => (
              <li key={l.key} className="rounded-xl border border-gray-100 p-3 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-sm font-medium">{l.name}</span>
                  <Stepper qty={l.quantity} onMinus={() => changeQty(l.key, -1)} onPlus={() => changeQty(l.key, 1)} />
                  <span className="w-16 text-right text-sm font-semibold">{money(l.unitPrice * l.quantity)}</span>
                </div>
                {noteFor === l.key || l.note ? (
                  <div className="mt-2 space-y-1.5">
                    <Input
                      autoFocus={noteFor === l.key}
                      value={l.note ?? ""}
                      onChange={(e) => setNote(l.key, e.target.value)}
                      placeholder="Note for the kitchen"
                      className="h-8 text-sm"
                    />
                    <div className="flex flex-wrap gap-1">
                      {NOTE_SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setNote(l.key, l.note ? (l.note.includes(s) ? l.note : `${l.note}, ${s}`) : s)}
                          className="rounded-full border border-gray-200 px-2 py-0.5 text-[11px] text-gray-600 hover:border-orange-300 dark:border-white/10 dark:text-gray-300"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setNoteFor(l.key)} className="mt-1 text-xs font-medium text-orange-600">
                    + Add note
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
        <Button
          className="h-11 w-full rounded-full bg-orange-500 text-white hover:bg-orange-600"
          disabled={saving || !tableId || lines.length === 0}
          onClick={submit}
        >
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
          Send to kitchen · {money(total)}
        </Button>
      </>
    );
  }

  // ---- Menu ----------------------------------------------------------------------
  return (
    <>
      <DialogHeader>
        <DialogTitle>New order</DialogTitle>
        <DialogDescription>Pick the table and dishes. The order goes straight to the kitchen.</DialogDescription>
      </DialogHeader>
      {tablePicker}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes" className="pl-9" />
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {menu === undefined && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
        {categories.map((c) => {
          const inCat = items.filter((i) => i.categoryId === c._id);
          if (inCat.length === 0) return null;
          return (
            <section key={c._id}>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.name}</h3>
              <ul className="divide-y divide-gray-100 dark:divide-white/5">
                {inCat.map((item) => {
                  const qty = qtyOf(item._id);
                  const custom = (item.variants?.length ?? 0) > 0 || (item.addons?.length ?? 0) > 0;
                  return (
                    <li key={item._id}>
                      <button
                        type="button"
                        disabled={item.soldOut}
                        onClick={() => tapItem(item)}
                        className="flex w-full items-center gap-3 py-2 text-left disabled:opacity-40"
                      >
                        <span
                          aria-label={item.type === "veg" ? "Veg" : "Non-veg"}
                          className={cn("h-2.5 w-2.5 shrink-0 rounded-full", item.type === "veg" ? "bg-green-600" : "bg-red-600")}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{item.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {custom && "from "}
                            {money(item.variants?.length ? Math.min(...item.variants.map((v) => v.price)) : item.price)}
                            {item.soldOut && " · Sold out"}
                            {custom && !item.soldOut && " · Options"}
                          </span>
                        </span>
                        {qty > 0 ? (
                          <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-bold text-white">{qty}</span>
                        ) : (
                          <Plus className="h-4 w-4 text-orange-500" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {menu && items.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No dishes found</p>}
      </div>
      <Button
        className="h-11 w-full rounded-full bg-orange-500 text-white hover:bg-orange-600"
        disabled={count === 0}
        onClick={() => setStep("review")}
      >
        {count === 0 ? "Add dishes" : `Review ${count} item${count === 1 ? "" : "s"} · ${money(total)}`}
      </Button>
    </>
  );
}

function Stepper({ qty, onMinus, onPlus }: { qty: number; onMinus: () => void; onPlus: () => void }) {
  return (
    <span className="flex items-center gap-1 rounded-full border border-gray-200 dark:border-white/10">
      <button type="button" onClick={onMinus} aria-label="Less" className="p-1.5">
        {qty === 1 ? <Trash2 className="h-3.5 w-3.5 text-red-500" /> : <Minus className="h-3.5 w-3.5" />}
      </button>
      <span className="w-5 text-center text-sm font-semibold">{qty}</span>
      <button type="button" onClick={onPlus} aria-label="More" className="p-1.5">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

function ChoicePanel({
  item,
  onBack,
  onAdd,
}: {
  item: MenuItem;
  onBack: () => void;
  onAdd: (variant: string | undefined, addons: string[]) => void;
}) {
  const variants = item.variants ?? [];
  const addons = item.addons ?? [];
  const [variant, setVariant] = useState<string | undefined>(variants[0]?.name);
  const [chosen, setChosen] = useState<string[]>([]);
  const price = unitPriceOf(item, variant, chosen);
  const option = (active: boolean) =>
    cn(
      "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm",
      active ? "border-orange-500 bg-orange-500/5" : "border-gray-200 dark:border-white/10"
    );
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <button type="button" onClick={onBack} aria-label="Back to menu" className="rounded-full p-1 hover:bg-muted">
            <ArrowLeft className="h-4 w-4" />
          </button>
          {item.name}
        </DialogTitle>
        <DialogDescription>Choose the size and extras.</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
        {variants.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Size</p>
            {variants.map((v) => (
              <button key={v.name} type="button" className={option(variant === v.name)} onClick={() => setVariant(v.name)}>
                <span>{v.name}</span>
                <span className="font-medium">{money(v.price)}</span>
              </button>
            ))}
          </div>
        )}
        {addons.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Add-ons</p>
            {addons.map((a) => {
              const on = chosen.includes(a.name);
              return (
                <button
                  key={a.name}
                  type="button"
                  className={option(on)}
                  onClick={() => setChosen((p) => (on ? p.filter((x) => x !== a.name) : [...p, a.name]))}
                >
                  <span className="flex items-center gap-2">
                    <span className={cn("flex h-4 w-4 items-center justify-center rounded border", on ? "border-orange-500 bg-orange-500 text-white" : "border-gray-300")}>
                      {on && <Check className="h-3 w-3" />}
                    </span>
                    {a.name}
                  </span>
                  <span className="font-medium">+{money(a.price)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <Button className="h-11 w-full rounded-full bg-orange-500 text-white hover:bg-orange-600" onClick={() => onAdd(variant, chosen)}>
        Add · {money(price)}
      </Button>
    </>
  );
}

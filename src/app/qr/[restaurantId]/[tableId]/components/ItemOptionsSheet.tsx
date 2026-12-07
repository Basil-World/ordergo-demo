"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { addonLineName, lineName, type ItemOption } from "@/../convex/lib/itemOptions";
import { BottomSheet, MenuItem, VegMark } from "./shared";

export type ItemChoice = {
  variant?: string;
  addons: string[];
  // Unit price with the variant and add-ons.
  price: number;
  name: string;
  quantity: number;
  // Only the add-on in `addons`, ordered without the dish.
  addonOnly?: boolean;
};

// Pick how many of each portion (2 Full + 1 Half) and of each add-on before
// adding to the order. Add-ons can be ordered without a portion.
export function ItemOptionsSheet({
  item,
  format,
  maxQuantity,
  onClose,
  onConfirm,
}: {
  item: MenuItem | null;
  format: (n: number) => string;
  // Limited stock still available for this dish (unset = unlimited).
  maxQuantity?: number;
  onClose: () => void;
  onConfirm: (lines: ItemChoice[]) => void;
}) {
  return (
    <BottomSheet
      open={item !== null}
      onClose={onClose}
      title={
        // Name and description on the left; the dish on its plate beside
        // them, level with the name, just left of the close button.
        item && (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <VegMark type={item.type} />
                <h2 className="truncate text-lg font-semibold">{item.name}</h2>
              </div>
              {item.description && <p className="mt-1.5 text-sm text-neutral-500">{item.description}</p>}
            </div>
            {item.imageUrl && (
              // The dish served on a white plate: a rim with a soft shadow.
              <div className="shrink-0 rounded-full bg-white p-1.5 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.3)] ring-1 ring-neutral-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-24 w-24 rounded-full object-cover ring-4 ring-neutral-100"
                />
              </div>
            )}
          </div>
        )
      }
    >
      {/* Keyed so every dish starts with fresh choices. */}
      {item && (
        <ChoiceForm key={item._id} item={item} format={format} maxQuantity={maxQuantity} onConfirm={onConfirm} />
      )}
    </BottomSheet>
  );
}

// The sheet's cart lines: one per portion picked (2 Full + 1 Half → two
// lines), plus one per add-on ordered on its own. Add-ons are separate
// lines, so a guest can order extra mayonnaise for a mandi already on the
// table without ordering another mandi.
export function sheetLines(
  item: { name: string; price: number },
  plates: { variant?: ItemOption; quantity: number }[],
  addons: { addon: ItemOption; quantity: number }[]
): ItemChoice[] {
  const lines: ItemChoice[] = [];
  for (const p of plates) {
    if (p.quantity < 1) continue;
    lines.push({
      variant: p.variant?.name,
      addons: [],
      price: p.variant?.price ?? item.price,
      name: lineName(item.name, p.variant?.name),
      quantity: p.quantity,
    });
  }
  for (const a of addons) {
    if (a.quantity < 1) continue;
    lines.push({
      addons: [a.addon.name],
      addonOnly: true,
      price: a.addon.price,
      name: addonLineName(item.name, a.addon.name),
      quantity: a.quantity,
    });
  }
  return lines;
}

const MAX_ADDON = 20;

function ChoiceForm({
  item,
  format,
  maxQuantity,
  onConfirm,
}: {
  item: MenuItem;
  format: (n: number) => string;
  maxQuantity?: number;
  onConfirm: (lines: ItemChoice[]) => void;
}) {
  const variants = item.variants ?? [];
  const addons = item.addons ?? [];
  // With portions nothing is picked until the guest chooses; a plain dish
  // starts at 1 (0 allowed when it has add-ons, to order just those).
  const [portionQty, setPortionQty] = useState<number[]>(() => variants.map(() => 0));
  const [plainQty, setPlainQty] = useState(1);
  const [addonQty, setAddonQty] = useState<number[]>(() => addons.map(() => 0));
  const [nudge, setNudge] = useState(false);

  const plates =
    variants.length > 0
      ? variants.map((v, i) => ({ variant: v, quantity: portionQty[i] }))
      : [{ variant: undefined, quantity: plainQty }];
  const plateCount = plates.reduce((n, p) => n + p.quantity, 0);
  const addonCount = addonQty.reduce((n, q) => n + q, 0);
  const limit = Math.min(99, maxQuantity ?? 99);
  const lines = sheetLines(
    item,
    plates,
    addons.map((a, i) => ({ addon: a, quantity: addonQty[i] }))
  );
  const total = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const count = plateCount + addonCount;
  const ready = count > 0;

  const bump = (set: typeof setPortionQty, i: number, delta: number, max: number) => {
    setNudge(false);
    set((prev) => prev.map((q, j) => (j === i ? Math.max(0, Math.min(max, q + delta)) : q)));
  };

  return (
    <div className="space-y-5">

      {variants.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-2 flex w-full items-center justify-between text-sm font-semibold">
            Choose portions
            {/* Required unless the dish has add-ons, which can be ordered alone. */}
            {addons.length === 0 && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                  nudge ? "bg-red-100 text-red-700" : "bg-orange-500/15 text-orange-700"
                )}
              >
                Required
              </span>
            )}
          </legend>
          {variants.map((v, i) => (
            <OptionRow
              key={v.name}
              label={v.name}
              price={format(v.price)}
              quantity={portionQty[i]}
              canAdd={plateCount < limit}
              highlight={nudge}
              onDecrease={() => bump(setPortionQty, i, -1, limit)}
              onIncrease={() => bump(setPortionQty, i, 1, portionQty[i] + Math.max(0, limit - plateCount))}
            />
          ))}
          {nudge && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {addons.length > 0 ? "Choose a portion or an add-on" : "Choose one from above"}
            </p>
          )}
        </fieldset>
      )}

      {variants.length === 0 && (
        <OptionRow
          label="Quantity"
          price={format(item.price)}
          quantity={plainQty}
          canAdd={plainQty < limit}
          canRemove={plainQty > (addons.length > 0 ? 0 : 1)}
          onDecrease={() => setPlainQty((q) => Math.max(addons.length > 0 ? 0 : 1, q - 1))}
          onIncrease={() => setPlainQty((q) => Math.min(limit, q + 1))}
        />
      )}

      {addons.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">
            Add-ons <span className="font-normal text-neutral-500">(optional, can be ordered on their own)</span>
          </legend>
          {addons.map((a, i) => (
            <OptionRow
              key={a.name}
              label={a.name}
              price={`+${format(a.price)}`}
              quantity={addonQty[i]}
              canAdd={addonQty[i] < MAX_ADDON}
              onDecrease={() => bump(setAddonQty, i, -1, MAX_ADDON)}
              onIncrease={() => bump(setAddonQty, i, 1, MAX_ADDON)}
            />
          ))}
        </fieldset>
      )}

      <button
        type="button"
        aria-disabled={!ready}
        onClick={() => (ready ? onConfirm(lines) : setNudge(true))}
        className={cn(
          "flex h-12 w-full items-center justify-between rounded-full px-5 text-sm font-semibold transition-transform",
          ready
            ? "bg-yellow-400 text-neutral-900 shadow-lg shadow-yellow-500/40 hover:bg-yellow-300 active:scale-95"
            : "bg-neutral-200 text-neutral-500"
        )}
      >
        <span>{ready ? `Add ${count} to order` : "Add to order"}</span>
        {ready && <span className="tabular-nums">{format(total)}</span>}
      </button>
    </div>
  );
}

// A portion or add-on with its own − count + buttons.
function OptionRow({
  label,
  price,
  quantity,
  canAdd,
  canRemove = quantity > 0,
  highlight = false,
  onDecrease,
  onIncrease,
}: {
  label: string;
  price: string;
  quantity: number;
  canAdd: boolean;
  canRemove?: boolean;
  highlight?: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  const active = quantity > 0;
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-sm transition-colors",
        active
          ? "border-orange-500 bg-orange-500/10"
          : highlight
            ? "border-red-300 bg-red-50"
            : "border-neutral-200 bg-neutral-100"
      )}
    >
      <div className="min-w-0">
        <p className="truncate">{label}</p>
        <p className="text-xs font-semibold tabular-nums text-neutral-600">{price}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1 rounded-full bg-white px-1 py-1 ring-1 ring-neutral-200">
        <button
          type="button"
          onClick={onDecrease}
          disabled={!canRemove}
          aria-label={`One less ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-full text-orange-600 transition-colors hover:bg-orange-50 disabled:text-neutral-300 disabled:hover:bg-transparent"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-5 text-center text-sm font-semibold tabular-nums text-neutral-900">{quantity}</span>
        <button
          type="button"
          onClick={onIncrease}
          disabled={!canAdd}
          aria-label={`One more ${label}`}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-500 text-white transition-colors hover:bg-orange-600 disabled:bg-neutral-200 disabled:text-neutral-400"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

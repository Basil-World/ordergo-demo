"use client";

import { ChevronLeft, Loader2, ShoppingBag, ShoppingCart, User } from "lucide-react";
import { CartItem, MenuItem, Plate, QtyStepper } from "./shared";

type Props = {
  cart: CartItem[];
  items: MenuItem[];
  totalAmount: number;
  format: (n: number) => string;
  customerName: string;
  onCustomerNameChange: (name: string) => void;
  onAdd: (item: CartItem) => void;
  onRemove: (itemId: string) => void;
  onBack: () => void;
  onPlaceOrder: () => void;
  placing: boolean;
};

export function OrderView({
  cart,
  items,
  totalAmount,
  format,
  customerName,
  onCustomerNameChange,
  onAdd,
  onRemove,
  onBack,
  onPlaceOrder,
  placing,
}: Props) {
  const imageOf = (itemId: string) => items.find((i) => i._id === itemId)?.imageUrl;

  return (
    <div className="flex min-h-dvh flex-col p-3">
      {/* White sheet */}
      <div className="flex flex-1 flex-col rounded-[2rem] bg-white px-5 pb-5 pt-5 text-neutral-900">
        <header className="relative flex items-center justify-center py-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to menu"
            className="absolute left-0 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-900 text-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h1 className="text-lg font-semibold">My Order</h1>
        </header>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-50">
              <ShoppingBag className="h-7 w-7 text-orange-500" />
            </div>
            <div>
              <p className="font-semibold">Your order is empty</p>
              <p className="text-sm text-neutral-500">Add a few dishes from the menu.</p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white"
            >
              Browse menu
            </button>
          </div>
        ) : (
          <>
            <ul className="mt-6 space-y-5">
              {cart.map((item) => (
                <li key={item.itemId} className="flex items-center gap-4">
                  <Plate src={imageOf(item.itemId)} alt={item.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="mt-0.5 text-sm font-semibold text-orange-500">{format(item.price)}</p>
                  </div>
                  <QtyStepper
                    tone="light"
                    quantity={item.quantity}
                    onDecrease={() => onRemove(item.itemId)}
                    onIncrease={() => onAdd(item)}
                  />
                </li>
              ))}
            </ul>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-2 rounded-full border border-orange-100 px-5 py-2.5 text-sm font-medium text-orange-500 transition-colors hover:bg-orange-50"
              >
                <ShoppingCart className="h-4 w-4" />
                Add More
              </button>
            </div>

            <div className="mt-auto pt-6">
              <label className="flex items-center gap-3 rounded-2xl border border-neutral-100 p-2 pl-3 shadow-sm">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-50">
                  <User className="h-4 w-4 text-orange-500" />
                </span>
                <input
                  value={customerName}
                  onChange={(e) => onCustomerNameChange(e.target.value)}
                  placeholder="Your name (optional)"
                  maxLength={40}
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
                />
              </label>
            </div>
          </>
        )}
      </div>

      {/* Total + Continue */}
      {cart.length > 0 && (
        <div className="flex items-center justify-between gap-4 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-5">
          <div className="leading-tight">
            <p className="text-2xl font-bold text-white tabular-nums">{format(totalAmount)}</p>
            <p className="text-xs text-neutral-400">Total</p>
          </div>
          <button
            type="button"
            onClick={onPlaceOrder}
            disabled={placing}
            className="flex h-14 min-w-40 items-center justify-center gap-2 rounded-full bg-orange-500 px-8 text-sm font-semibold text-white shadow-lg shadow-orange-500/30 transition-transform active:scale-95 disabled:opacity-70"
          >
            {placing && <Loader2 className="h-4 w-4 animate-spin" />}
            {placing ? "Placing..." : "Place Order"}
          </button>
        </div>
      )}
    </div>
  );
}

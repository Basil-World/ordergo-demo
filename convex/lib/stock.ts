// Limited stock for menu items. Shared by Convex functions and the UI, so
// keep it free of Convex server imports.
//
// An item is either unlimited (the default) or limited. A limited item has a
// count that goes down when a waiter accepts an order containing it, and
// back up if that order is cancelled or moved back to pending. At 0 it is
// sold out: customers cannot order it and the QR menu shows it as sold out.
//
// It comes back when someone updates the stock, or, if the item has a daily
// refill, at the start of the cafe's next day (worked out when read, so no
// scheduled job is needed: a count saved on an earlier day is replaced by
// the daily refill).
import { v } from "convex/values";

export type StockFields = {
  stockLimited?: boolean;
  stockQty?: number;
  // Refill to this many at the start of each day. Unset: no automatic refill.
  dailyStock?: number;
  // The cafe's local day (YYYY-MM-DD) the count was last saved on.
  stockDay?: string;
};

// Fields on the menuItems table.
export const menuItemStockFields = {
  stockLimited: v.optional(v.boolean()),
  stockQty: v.optional(v.number()),
  dailyStock: v.optional(v.number()),
  stockDay: v.optional(v.string()),
};

// Fields on the orders table. Spread next to orderPaymentFields wherever a
// full order is validated.
export const orderStockFields = {
  // Limited-stock items this order uses (combos counted by their dishes).
  stockItems: v.optional(v.array(v.object({ itemId: v.id("menuItems"), quantity: v.number() }))),
  // True while those items are taken off the stock (after the waiter accepts).
  stockDeducted: v.optional(v.boolean()),
};

// Shown as "Only N left" on the customer menu at or below this.
export const LOW_STOCK = 5;
export const MAX_STOCK = 100_000;

// How many are left today. Null for unlimited items.
export function stockLeft(item: StockFields, today: string): number | null {
  if (!item.stockLimited) return null;
  if (item.dailyStock !== undefined && item.stockDay !== today) return item.dailyStock;
  return Math.max(0, item.stockQty ?? 0);
}

export function isSoldOut(item: StockFields, today: string): boolean {
  const left = stockLeft(item, today);
  return left !== null && left <= 0;
}

// Whether the order status means the waiter has accepted it, so its items
// are off the stock. Pending (not accepted yet) and cancelled are not.
export function statusUsesStock(status: string): boolean {
  return status !== "pending" && status !== "cancelled";
}

export function validStockCount(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= MAX_STOCK;
}

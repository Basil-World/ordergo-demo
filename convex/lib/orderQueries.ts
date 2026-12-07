// Shared order reads that stay bounded as a shop's order history grows.
// Every query here goes through an index on (restaurantId, status, ...) so a
// read touches only the orders it returns, not the shop's whole history.
// That matters doubly for live queries: Convex re-runs them whenever a row
// they read changes, so reading old orders makes every new order cost more.
import { QueryCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";

type OrderStatus = Doc<"orders">["status"];

// Orders still moving through the floor. There are only ever a handful.
const ACTIVE_STATUSES: OrderStatus[] = ["pending", "preparing", "ready", "served"];

// How many finished orders the waiter's history tab shows per status.
export const RECENT_HISTORY_LIMIT = 50;

function byStatus(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  status: OrderStatus,
  from?: number,
  to?: number
) {
  return ctx.db
    .query("orders")
    .withIndex("by_restaurant_status_created", (q) => {
      const eq = q.eq("restaurantId", restaurantId).eq("status", status);
      if (from !== undefined && to !== undefined) return eq.gte("createdAt", from).lt("createdAt", to);
      if (from !== undefined) return eq.gte("createdAt", from);
      if (to !== undefined) return eq.lt("createdAt", to);
      return eq;
    });
}

const oldestFirst = (a: Doc<"orders">, b: Doc<"orders">) => a.createdAt - b.createdAt;

// Orders for the waiter board and kitchen: every active or unpaid order,
// plus the most recent paid and cancelled ones for the history tab.
export async function boardOrders(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const groups = await Promise.all([
    ...[...ACTIVE_STATUSES, "completed" as const].map((status) =>
      byStatus(ctx, restaurantId, status).collect()
    ),
    ...(["paid", "cancelled"] as const).map((status) =>
      byStatus(ctx, restaurantId, status).order("desc").take(RECENT_HISTORY_LIMIT)
    ),
  ]);
  return groups.flat().sort(oldestFirst);
}

// A served order goes straight to billing. "completed" is the older step
// where a waiter closed the order first; such orders are still unpaid.
export const UNPAID_STATUSES = ["served", "completed"] as const;

// Unpaid and paid orders created in [from, to), oldest first.
// `to` is exclusive.
export async function billableOrders(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  from?: number,
  to?: number
) {
  const groups = await Promise.all(
    ([...UNPAID_STATUSES, "paid"] as const).map((status) => byStatus(ctx, restaurantId, status, from, to).collect())
  );
  return groups.flat().sort(oldestFirst);
}

// Orders still waiting to be paid, whenever they were placed.
export async function unpaidOrders(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const groups = await Promise.all(UNPAID_STATUSES.map((status) => byStatus(ctx, restaurantId, status).collect()));
  return groups.flat().sort(oldestFirst);
}

// Orders paid in [from, to).
export function ordersPaidBetween(ctx: QueryCtx, restaurantId: Id<"restaurants">, from: number, to: number) {
  return ctx.db
    .query("orders")
    .withIndex("by_restaurant_status_paid", (q) =>
      q.eq("restaurantId", restaurantId).eq("status", "paid").gte("paidAt", from).lt("paidAt", to)
    )
    .collect();
}

// Every order paid together under one bill number.
export function ordersOnBill(ctx: QueryCtx, restaurantId: Id<"restaurants">, billNumber: number) {
  return ctx.db
    .query("orders")
    .withIndex("by_restaurant_bill", (q) => q.eq("restaurantId", restaurantId).eq("billNumber", billNumber))
    .collect();
}

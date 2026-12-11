// The public "Get a demo" page: which cafe and table its QR code opens.
// Set the cafe per deployment with:
//   npx convex env set DEMO_RESTAURANT_ID <restaurant id>
import { v } from "convex/values";
import { internalMutation, query, type MutationCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";

export const info = query({
  args: {},
  returns: v.union(
    v.object({ restaurantId: v.id("restaurants"), tableId: v.id("tables"), name: v.string(), tableLabel: v.string() }),
    v.null()
  ),
  handler: async (ctx) => {
    const id = process.env.DEMO_RESTAURANT_ID;
    if (!id) return null;
    const restaurantId = ctx.db.normalizeId("restaurants", id);
    const restaurant = restaurantId && (await ctx.db.get(restaurantId));
    if (!restaurant) return null;

    const tables = await ctx.db
      .query("tables")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurant._id))
      .collect();
    const table = tables.filter((t) => t.status === "active").sort((a, b) => a.number - b.number)[0];
    if (!table) return null;

    return {
      restaurantId: restaurant._id,
      tableId: table._id,
      name: restaurant.name,
      tableLabel: table.label ?? `Table ${table.number}`,
    };
  },
});

// ---- Demo orders move on their own -----------------------------------------
// Orders placed at the demo cafe walk through the same steps a real kitchen
// would set, so a visitor sees the live tracking without anyone on the board.
// A step only runs if the order is still where the previous one left it, so
// moving it by hand on the board stops the automation.

const DEMO_STEPS = [
  { from: "pending", to: "preparing", afterMs: 12_000 },
  { from: "preparing", to: "ready", afterMs: 35_000 },
  { from: "ready", to: "served", afterMs: 20_000 },
] as const;

export function isDemoRestaurant(restaurantId: Id<"restaurants">) {
  return !!process.env.DEMO_RESTAURANT_ID && process.env.DEMO_RESTAURANT_ID === restaurantId;
}

// Called right after a guest order is created.
export async function scheduleDemoOrder(ctx: MutationCtx, orderId: Id<"orders">) {
  await ctx.scheduler.runAfter(DEMO_STEPS[0].afterMs, internal.functions.demo.advanceOrder, { orderId, step: 0 });
}

export const advanceOrder = internalMutation({
  args: { orderId: v.id("orders"), step: v.number() },
  returns: v.null(),
  handler: async (ctx, { orderId, step }) => {
    const current = DEMO_STEPS[step];
    const order = await ctx.db.get(orderId);
    if (!current || !order || order.status !== current.from || !isDemoRestaurant(order.restaurantId)) return null;

    const now = Date.now();
    if (current.to === "preparing") await ctx.db.patch(orderId, { status: "preparing", startedAt: now, preparingAt: now });
    else if (current.to === "ready") await ctx.db.patch(orderId, { status: "ready", readyAt: now });
    else await ctx.db.patch(orderId, { status: "served", servedAt: now });

    const next = DEMO_STEPS[step + 1];
    if (next) await ctx.scheduler.runAfter(next.afterMs, internal.functions.demo.advanceOrder, { orderId, step: step + 1 });
    return null;
  },
});

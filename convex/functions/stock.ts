// Limited stock: the Stock page's list and updates, and the adjustment used
// when orders are accepted or cancelled. Rules are in convex/lib/stock.ts.
import { ConvexError, v } from "convex/values";
import { mutation, query, MutationCtx, QueryCtx } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import { requireCapability } from "./permissions";
import { requireItemInShop } from "../lib/ownership";
import { dayKey, restaurantTimeZone } from "../lib/time";
import { stockLeft, validStockCount } from "../lib/stock";

// The cafe's local day, for daily refills.
export async function shopToday(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  return dayKey(Date.now(), restaurantTimeZone(await ctx.db.get(restaurantId)));
}

// Takes items off (direction -1) or puts them back on (+1) the stock.
// Never goes below 0: an order the waiter accepts is served even if the
// count was already used up by another order.
export async function adjustStock(
  ctx: MutationCtx,
  restaurantId: Id<"restaurants">,
  items: readonly { itemId: Id<"menuItems">; quantity: number }[],
  direction: 1 | -1
) {
  const today = await shopToday(ctx, restaurantId);
  for (const { itemId, quantity } of items) {
    const item = await ctx.db.get(itemId);
    if (!item || item.restaurantId !== restaurantId) continue;
    const left = stockLeft(item, today);
    if (left === null) continue; // switched to unlimited since the order
    await ctx.db.patch(itemId, { stockQty: Math.max(0, left + direction * quantity), stockDay: today });
  }
}

export const list = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(
    v.object({
      _id: v.id("menuItems"),
      name: v.string(),
      categoryName: v.string(),
      imageUrl: v.optional(v.string()),
      type: v.union(v.literal("veg"), v.literal("non-veg")),
      left: v.number(),
      dailyStock: v.optional(v.number()),
      isAvailable: v.boolean(),
    })
  ),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "stock");
    const today = await shopToday(ctx, args.restaurantId);
    const [items, categories] = await Promise.all([
      ctx.db
        .query("menuItems")
        .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
        .collect(),
      ctx.db
        .query("menuCategories")
        .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
        .collect(),
    ]);
    const categoryName = new Map(categories.map((c) => [c._id, c.name]));
    const categoryOrder = new Map(categories.map((c) => [c._id, c.order]));
    const limited = items
      .filter((item) => item.stockLimited)
      .sort(
        (a, b) =>
          (categoryOrder.get(a.categoryId) ?? 0) - (categoryOrder.get(b.categoryId) ?? 0) ||
          a.name.localeCompare(b.name)
      );
    return await Promise.all(
      limited.map(async (item) => ({
        _id: item._id,
        name: item.name,
        categoryName: categoryName.get(item.categoryId) ?? "",
        imageUrl: item.imageStorageId
          ? ((await ctx.storage.getUrl(item.imageStorageId)) ?? undefined)
          : item.imageUrl,
        type: item.type,
        left: stockLeft(item, today) ?? 0,
        dailyStock: item.dailyStock,
        isAvailable: item.isAvailable,
      }))
    );
  },
});

// Sets how many are left now (e.g. after cooking a new batch).
export const setStock = mutation({
  args: { restaurantId: v.id("restaurants"), itemId: v.id("menuItems"), quantity: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "stock");
    const item = await requireItemInShop(ctx, args.restaurantId, args.itemId);
    if (!item.stockLimited) throw new ConvexError("This item has unlimited stock");
    if (!validStockCount(args.quantity)) throw new ConvexError("Enter a whole number of 0 or more");
    await ctx.db.patch(args.itemId, {
      stockQty: args.quantity,
      stockDay: await shopToday(ctx, args.restaurantId),
    });
    return null;
  },
});

// Puts every item with a daily refill back to its daily amount now.
export const refillAll = mutation({
  args: { restaurantId: v.id("restaurants") },
  returns: v.number(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "stock");
    const today = await shopToday(ctx, args.restaurantId);
    const items = await ctx.db
      .query("menuItems")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
    let refilled = 0;
    for (const item of items) {
      if (!item.stockLimited || item.dailyStock === undefined) continue;
      await ctx.db.patch(item._id, { stockQty: item.dailyStock, stockDay: today });
      refilled++;
    }
    return refilled;
  },
});

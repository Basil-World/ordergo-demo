// Guests' ratings and comments from the QR menu, and the owner's view of them.
import { ConvexError, v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { featuresOf, hasFeature } from "../lib/features";
import { rateLimiter } from "../lib/rateLimits";
import { requireCapability } from "./permissions";

const MAX_COMMENT = 500;
// The owner's page reads at most this many of the latest ratings.
const RECENT_LIMIT = 300;

// Public: a guest rates their visit, optionally for one order. An order can
// be rated once; rating it again updates the first rating.
export const submit = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    tableId: v.id("tables"),
    orderId: v.optional(v.id("orders")),
    rating: v.number(),
    comment: v.optional(v.string()),
    customerName: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const restaurant = await ctx.db.get(args.restaurantId);
    if (!restaurant || restaurant.suspended || !hasFeature(featuresOf(restaurant), "feedback")) {
      throw new ConvexError("Feedback is not available right now");
    }
    const table = await ctx.db.get(args.tableId);
    if (!table || table.restaurantId !== args.restaurantId) throw new ConvexError("Table not found");
    if (!Number.isInteger(args.rating) || args.rating < 1 || args.rating > 5) {
      throw new ConvexError("Choose 1 to 5 stars");
    }
    const comment = args.comment?.trim().slice(0, MAX_COMMENT) || undefined;
    const customerName = args.customerName?.trim().slice(0, 60) || undefined;

    if (args.orderId) {
      // Only the table the order was placed from can rate it.
      const order = await ctx.db.get(args.orderId);
      if (!order || order.tableId !== args.tableId) throw new ConvexError("Order not found");
      const existing = await ctx.db
        .query("feedback")
        .withIndex("by_order", (q) => q.eq("orderId", args.orderId))
        .first();
      if (existing) {
        await ctx.db.patch(existing._id, { rating: args.rating, comment });
        return null;
      }
    }

    const status = await rateLimiter.limit(ctx, "feedbackPerTable", { key: args.tableId });
    if (!status.ok) throw new ConvexError("Thanks! We already have your feedback.");

    await ctx.db.insert("feedback", {
      restaurantId: args.restaurantId,
      tableId: args.tableId,
      orderId: args.orderId,
      rating: args.rating,
      comment,
      customerName: customerName ?? undefined,
      createdAt: Date.now(),
    });
    return null;
  },
});

// Public: the rating already given for an order (asked by that order's table).
export const forOrder = query({
  args: { orderId: v.id("orders"), tableId: v.id("tables") },
  returns: v.union(v.object({ rating: v.number(), comment: v.optional(v.string()) }), v.null()),
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order || order.tableId !== args.tableId) return null;
    const existing = await ctx.db
      .query("feedback")
      .withIndex("by_order", (q) => q.eq("orderId", args.orderId))
      .first();
    return existing ? { rating: existing.rating, comment: existing.comment } : null;
  },
});

// Owner and managers: average, star counts and the latest comments.
export const summary = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.object({
    count: v.number(),
    average: v.number(),
    // How many 1, 2, 3, 4 and 5 star ratings.
    stars: v.array(v.number()),
    latest: v.array(
      v.object({
        _id: v.id("feedback"),
        rating: v.number(),
        comment: v.optional(v.string()),
        customerName: v.optional(v.string()),
        tableLabel: v.string(),
        orderNumber: v.optional(v.number()),
        createdAt: v.number(),
      })
    ),
  }),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "feedback");
    const recent = await ctx.db
      .query("feedback")
      .withIndex("by_restaurant_created", (q) => q.eq("restaurantId", args.restaurantId))
      .order("desc")
      .take(RECENT_LIMIT);

    const stars = [0, 0, 0, 0, 0];
    for (const f of recent) stars[f.rating - 1] += 1;
    const average = recent.length
      ? Math.round((recent.reduce((sum, f) => sum + f.rating, 0) / recent.length) * 10) / 10
      : 0;

    const tableLabels = new Map<string, string>();
    const latest = await Promise.all(
      recent.slice(0, 100).map(async (f) => {
        if (!tableLabels.has(f.tableId)) {
          tableLabels.set(f.tableId, (await ctx.db.get(f.tableId))?.label ?? "Table");
        }
        const order = f.orderId ? await ctx.db.get(f.orderId) : null;
        return {
          _id: f._id,
          rating: f.rating,
          comment: f.comment,
          customerName: f.customerName ?? (order?.customerName !== "Guest" ? order?.customerName : undefined),
          tableLabel: tableLabels.get(f.tableId)!,
          orderNumber: order?.orderNumber,
          createdAt: f.createdAt,
        };
      })
    );
    return { count: recent.length, average, stars, latest };
  },
});

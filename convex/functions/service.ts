// "Call waiter" and "Ask for bill" from the QR menu. Guests raise a request
// for their table; waiters and cashiers see it and mark it done.
import { ConvexError, v } from "convex/values";
import { mutation, query, QueryCtx } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import { featuresOf, hasFeature } from "../lib/features";
import { rateLimiter } from "../lib/rateLimits";
import { requireCapability } from "./permissions";

const kindValidator = v.union(v.literal("waiter"), v.literal("bill"));

// Requests still open, newest last. Bounded: a cafe never has many at once.
const MAX_OPEN = 100;

async function openForTable(ctx: QueryCtx, tableId: Id<"tables">) {
  return await ctx.db
    .query("serviceRequests")
    .withIndex("by_table_status", (q) => q.eq("tableId", tableId).eq("status", "open"))
    .take(10);
}

// Public: a guest at the table asks for a waiter or the bill. Asking again
// while the first request is still open changes nothing.
export const request = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    tableId: v.id("tables"),
    kind: kindValidator,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const restaurant = await ctx.db.get(args.restaurantId);
    if (!restaurant || restaurant.suspended || !hasFeature(featuresOf(restaurant), "serviceCalls")) {
      throw new ConvexError("Please ask a member of staff.");
    }
    const table = await ctx.db.get(args.tableId);
    if (!table || table.restaurantId !== args.restaurantId || table.status !== "active") {
      throw new ConvexError("This table is not taking requests");
    }
    const open = await openForTable(ctx, args.tableId);
    if (open.some((r) => r.kind === args.kind)) return null;

    const status = await rateLimiter.limit(ctx, "serviceCallPerTable", { key: args.tableId });
    if (!status.ok) {
      throw new ConvexError("Staff have been notified already. Please wait a moment.");
    }
    await ctx.db.insert("serviceRequests", {
      restaurantId: args.restaurantId,
      tableId: args.tableId,
      kind: args.kind,
      status: "open",
      createdAt: Date.now(),
    });
    return null;
  },
});

// Public: what this table has asked for that staff have not handled yet.
export const tableStatus = query({
  args: { tableId: v.id("tables") },
  returns: v.object({ waiter: v.boolean(), bill: v.boolean() }),
  handler: async (ctx, args) => {
    const open = await openForTable(ctx, args.tableId);
    return { waiter: open.some((r) => r.kind === "waiter"), bill: open.some((r) => r.kind === "bill") };
  },
});

// Staff: open requests with their table, oldest first.
export const listOpen = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(
    v.object({
      _id: v.id("serviceRequests"),
      kind: kindValidator,
      tableId: v.id("tables"),
      tableLabel: v.string(),
      createdAt: v.number(),
    })
  ),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "service");
    const open = await ctx.db
      .query("serviceRequests")
      .withIndex("by_restaurant_status", (q) => q.eq("restaurantId", args.restaurantId).eq("status", "open"))
      .take(MAX_OPEN);
    return await Promise.all(
      open.map(async (r) => {
        const table = await ctx.db.get(r.tableId);
        return {
          _id: r._id,
          kind: r.kind,
          tableId: r.tableId,
          tableLabel: table?.label ?? "Table",
          createdAt: r.createdAt,
        };
      })
    );
  },
});

// Staff: the request has been handled.
export const resolve = mutation({
  args: { restaurantId: v.id("restaurants"), requestId: v.id("serviceRequests") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { user } = await requireCapability(ctx, args.restaurantId, "service");
    const request = await ctx.db.get(args.requestId);
    if (!request || request.restaurantId !== args.restaurantId) throw new Error("Request not found");
    if (request.status === "done") return null;
    await ctx.db.patch(args.requestId, { status: "done", doneAt: Date.now(), doneBy: user.email });
    return null;
  },
});

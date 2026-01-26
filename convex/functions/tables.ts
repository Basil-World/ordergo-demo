import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireAdmin, requireStaff, requireSuperAdmin } from "./permissions";

export const create = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    number: v.number(),
    label: v.string(),
  },
  returns: v.id("tables"),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);
    return await ctx.db.insert("tables", {
      restaurantId: args.restaurantId,
      number: args.number,
      label: args.label,
      status: "active",
    });
  },
});

export const list = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(v.object({
    _id: v.id("tables"),
    _creationTime: v.number(),
    number: v.number(),
    label: v.string(),
    restaurantId: v.id("restaurants"),
    status: v.union(v.literal("active"), v.literal("inactive")),
  })),
  handler: async (ctx, args) => {
    // Check staff permissions? Or allow public to valid table? 
    // Listing all tables is usually internal.
    // await requireStaff(ctx, args.restaurantId); // Let's keep it open or require staff depending on usage. 
    // Admin dashboard needs it.
    return await ctx.db
      .query("tables")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
  },
});

export const get = query({
  args: { tableId: v.id("tables") },
  returns: v.union(
    v.object({
      _id: v.id("tables"),
      _creationTime: v.number(),
      number: v.number(),
      label: v.string(),
      restaurantId: v.id("restaurants"),
      status: v.union(v.literal("active"), v.literal("inactive")),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    return await ctx.db.get(args.tableId);
  },
});

export const remove = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    tableId: v.id("tables"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.restaurantId);

    const table = await ctx.db.get(args.tableId);
    if (!table || table.restaurantId !== args.restaurantId) {
      throw new Error("Table not found");
    }

    await ctx.db.delete(args.tableId);
    return null;
  },
});

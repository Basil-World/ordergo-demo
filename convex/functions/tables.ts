import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireCapability } from "./permissions";

export const tableValidator = v.object({
  _id: v.id("tables"),
  _creationTime: v.number(),
  number: v.number(),
  label: v.string(),
  restaurantId: v.id("restaurants"),
  status: v.union(v.literal("active"), v.literal("inactive")),
  cleaningStatus: v.optional(v.union(v.literal("clean"), v.literal("needs_cleaning"))),
  cleaningUpdatedAt: v.optional(v.number()),
});

export const create = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    number: v.number(),
    label: v.string(),
  },
  returns: v.id("tables"),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "tables");
    return await ctx.db.insert("tables", {
      restaurantId: args.restaurantId,
      number: args.number,
      label: args.label,
      status: "active",
      cleaningStatus: "clean",
    });
  },
});

export const list = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(tableValidator),
  handler: async (ctx, args) => {
    // Left public: table labels carry no sensitive data.
    return await ctx.db
      .query("tables")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
  },
});

export const get = query({
  args: { tableId: v.id("tables") },
  returns: v.union(tableValidator, v.null()),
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
    await requireCapability(ctx, args.restaurantId, "tables");

    const table = await ctx.db.get(args.tableId);
    if (!table || table.restaurantId !== args.restaurantId) {
      throw new Error("Table not found");
    }

    await ctx.db.delete(args.tableId);
    return null;
  },
});

// Cleaner board: mark a table clean or flag it for cleaning.
export const setCleaningStatus = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    tableId: v.id("tables"),
    cleaningStatus: v.union(v.literal("clean"), v.literal("needs_cleaning")),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "cleaning");

    const table = await ctx.db.get(args.tableId);
    if (!table || table.restaurantId !== args.restaurantId) {
      throw new Error("Table not found");
    }

    await ctx.db.patch(args.tableId, {
      cleaningStatus: args.cleaningStatus,
      cleaningUpdatedAt: Date.now(),
    });
    return null;
  },
});

import { v } from "convex/values";
import { mutation } from "../_generated/server";
import { requireCapability, requireFeature } from "./permissions";

export const addExpense = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    title: v.string(),
    amount: v.number(),
    category: v.optional(v.string()),
  },
  returns: v.id("expenses"),
  handler: async (ctx, args) => {
    const { user, features } = await requireCapability(ctx, args.restaurantId, "dashboard");
    requireFeature(features, "expenses");
    const title = args.title.trim();
    if (!title) throw new Error("Expense title is required");
    if (!Number.isFinite(args.amount) || args.amount <= 0) {
      throw new Error("Amount must be greater than 0");
    }

    return await ctx.db.insert("expenses", {
      restaurantId: args.restaurantId,
      title,
      amount: Math.round(args.amount * 100) / 100,
      category: args.category?.trim() || undefined,
      createdAt: Date.now(),
      createdBy: user.email,
    });
  },
});

export const removeExpense = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    expenseId: v.id("expenses"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "dashboard");
    requireFeature(features, "expenses");
    const existing = await ctx.db.get(args.expenseId);
    if (!existing || existing.restaurantId !== args.restaurantId) {
      throw new Error("Expense not found");
    }
    await ctx.db.delete(args.expenseId);
    return null;
  },
});

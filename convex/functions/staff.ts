import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireAdmin, requireStaff, getUser, getStaffRole } from "./permissions";

export const myRole = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.union(
    v.object({
      role: v.union(v.literal("admin"), v.literal("staff")),
      subrole: v.union(v.literal("waiter"), v.literal("kitchen"), v.literal("cashier"), v.null()),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user?.email) return null;
    return await getStaffRole(ctx, user.email, args.restaurantId);
  },
});

export const add = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    email: v.string(),
    name: v.string(),
    role: v.union(v.literal("admin"), v.literal("staff")),
    subrole: v.optional(v.union(v.literal("waiter"), v.literal("kitchen"), v.literal("cashier"))),
    isActive: v.optional(v.boolean()),
  },
  returns: v.id("staff"),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.restaurantId);

    const existing = await ctx.db
      .query("staff")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .filter((q) => q.eq(q.field("restaurantId"), args.restaurantId))
      .first();

    if (existing) {
      throw new Error("Staff already exists in this restaurant");
    }

    return await ctx.db.insert("staff", {
      email: args.email,
      name: args.name,
      restaurantId: args.restaurantId,
      role: args.role,
      subrole: args.subrole,
      isActive: args.isActive ?? true, // Default to active
    });
  },
});

export const remove = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    staffId: v.id("staff"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.restaurantId);
    await ctx.db.delete(args.staffId);
  },
});

export const list = query({
  args: {
    restaurantId: v.id("restaurants"),
    role: v.optional(v.union(v.literal("admin"), v.literal("staff"))),
  },
  returns: v.array(v.object({
    _id: v.id("staff"),
    _creationTime: v.number(),
    email: v.string(),
    restaurantId: v.id("restaurants"),
    role: v.union(v.literal("admin"), v.literal("staff")),
    subrole: v.optional(v.union(v.literal("waiter"), v.literal("kitchen"), v.literal("cashier"))),
    name: v.string(),
    isActive: v.optional(v.boolean()),
  })),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.restaurantId);
    let staffQuery = ctx.db
      .query("staff")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId));

    // Filter by role if specified
    if (args.role) {
      return await staffQuery.filter((q) => q.eq(q.field("role"), args.role)).collect();
    }
    return await staffQuery.collect();
  },
});

export const listAdmins = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(v.object({
    _id: v.id("staff"),
    _creationTime: v.number(),
    email: v.string(),
    restaurantId: v.id("restaurants"),
    role: v.union(v.literal("admin"), v.literal("staff")),
    subrole: v.optional(v.union(v.literal("waiter"), v.literal("kitchen"), v.literal("cashier"))),
    name: v.string(),
    isActive: v.optional(v.boolean()),
  })),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.restaurantId);
    return await ctx.db
      .query("staff")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .filter((q) => q.eq(q.field("role"), "admin"))
      .collect();
  },
});

export const update = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    staffId: v.id("staff"),
    name: v.string(),
    role: v.union(v.literal("admin"), v.literal("staff")),
    subrole: v.optional(v.union(v.literal("waiter"), v.literal("kitchen"), v.literal("cashier"))),
    isActive: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx, args.restaurantId);

    const staff = await ctx.db.get(args.staffId);
    if (!staff || staff.restaurantId !== args.restaurantId) {
      throw new Error("Staff not found");
    }

    await ctx.db.patch(args.staffId, {
      name: args.name,
      role: args.role,
      subrole: args.role === "staff" ? args.subrole : undefined,
      isActive: args.isActive,
    });
  },
});

export const count = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.number(),
  handler: async (ctx, args) => {
    await requireStaff(ctx, args.restaurantId);
    const staff = await ctx.db
      .query("staff")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
    return staff.length;
  },
});

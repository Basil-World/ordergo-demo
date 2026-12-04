import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireCapability } from "./permissions";
import { requireCategoryInShop, requireItemInShop } from "../lib/ownership";

// Categories
export const createCategory = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    name: v.string(),
    order: v.number(),
  },
  returns: v.id("menuCategories"),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");
    return await ctx.db.insert("menuCategories", {
      name: args.name,
      restaurantId: args.restaurantId,
      order: args.order,
    });
  },
});

export const listCategories = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(v.object({
    _id: v.id("menuCategories"),
    _creationTime: v.number(),
    name: v.string(),
    restaurantId: v.id("restaurants"),
    order: v.number(),
  })),
  handler: async (ctx, args) => {
    // Public read allowed for menu? Or at least check nothing? 
    // Usually public can read menu.
    return await ctx.db
      .query("menuCategories")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
  },
});

export const updateCategory = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    categoryId: v.id("menuCategories"),
    name: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");
    await requireCategoryInShop(ctx, args.restaurantId, args.categoryId);
    await ctx.db.patch(args.categoryId, { name: args.name });
  },
});

export const deleteCategory = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    categoryId: v.id("menuCategories"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");
    await requireCategoryInShop(ctx, args.restaurantId, args.categoryId);

    // Delete all items in this category first
    const items = await ctx.db
      .query("menuItems")
      .withIndex("by_category", (q) => q.eq("categoryId", args.categoryId))
      .collect();

    for (const item of items) {
      if (item.imageStorageId) {
        await ctx.storage.delete(item.imageStorageId);
      }
      await ctx.db.delete(item._id);
    }

    // Delete the category
    await ctx.db.delete(args.categoryId);
  },
});

// Items
export const createItem = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    categoryId: v.id("menuCategories"),
    name: v.string(),
    description: v.string(),
    price: v.number(),
    type: v.union(v.literal("veg"), v.literal("non-veg")),
    isAvailable: v.boolean(),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
  },
  returns: v.id("menuItems"),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");
    await requireCategoryInShop(ctx, args.restaurantId, args.categoryId);
    return await ctx.db.insert("menuItems", {
      restaurantId: args.restaurantId,
      categoryId: args.categoryId,
      name: args.name,
      description: args.description,
      price: args.price,
      type: args.type,
      isAvailable: args.isAvailable,
      imageUrl: args.imageUrl,
      imageStorageId: args.imageStorageId,
    });
  },
});

export const updateItem = mutation({
  args: {
    itemId: v.id("menuItems"),
    restaurantId: v.id("restaurants"),
    // fields to update
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    isAvailable: v.optional(v.boolean()),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    type: v.optional(v.union(v.literal("veg"), v.literal("non-veg"))),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");

    const { itemId, restaurantId, ...updates } = args;

    const existingItem = await requireItemInShop(ctx, restaurantId, itemId);

    if (existingItem.imageStorageId && updates.imageStorageId === undefined) {
      await ctx.storage.delete(existingItem.imageStorageId);
    }

    await ctx.db.patch(itemId, updates);
  },
});

export const setItemAvailability = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    itemId: v.id("menuItems"),
    isAvailable: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");

    const existingItem = await ctx.db.get(args.itemId);
    if (!existingItem || existingItem.restaurantId !== args.restaurantId) {
      throw new Error("Item not found");
    }

    await ctx.db.patch(args.itemId, { isAvailable: args.isAvailable });
    return null;
  },
});

export const deleteItem = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    itemId: v.id("menuItems"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");
    const item = await requireItemInShop(ctx, args.restaurantId, args.itemId);
    if (item.imageStorageId) {
      await ctx.storage.delete(item.imageStorageId);
    }
    await ctx.db.delete(args.itemId);
  },
});

export const listItems = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(v.object({
    _id: v.id("menuItems"),
    _creationTime: v.number(),
    name: v.string(),
    description: v.string(),
    price: v.number(),
    categoryId: v.id("menuCategories"),
    restaurantId: v.id("restaurants"),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    isAvailable: v.boolean(),
    type: v.union(v.literal("veg"), v.literal("non-veg")),
  })),
  handler: async (ctx, args) => {
    const items = await ctx.db
      .query("menuItems")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();

    return await Promise.all(items.map(async (item) => ({
      ...item,
      imageUrl: item.imageStorageId ? (await ctx.storage.getUrl(item.imageStorageId)) ?? undefined : item.imageUrl,
    })));
  },
});

// Full menu query for efficiency
export const getFullMenu = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.object({
    categories: v.array(v.object({
      _id: v.id("menuCategories"),
      _creationTime: v.number(),
      name: v.string(),
      restaurantId: v.id("restaurants"),
      order: v.number(),
    })),
    items: v.array(v.object({
      _id: v.id("menuItems"),
      _creationTime: v.number(),
      name: v.string(),
      description: v.string(),
      price: v.number(),
      categoryId: v.id("menuCategories"),
      restaurantId: v.id("restaurants"),
      imageUrl: v.optional(v.string()),
      imageStorageId: v.optional(v.id("_storage")),
      isAvailable: v.boolean(),
      type: v.union(v.literal("veg"), v.literal("non-veg")),
    })),
  }),
  handler: async (ctx, args) => {
    const categories = await ctx.db
      .query("menuCategories")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();

    const items = await ctx.db
      .query("menuItems")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();

    const itemsWithUrls = await Promise.all(items.map(async (item) => ({
      ...item,
      imageUrl: item.imageStorageId ? (await ctx.storage.getUrl(item.imageStorageId)) ?? undefined : item.imageUrl,
    })));

    // Sort categories by order
    categories.sort((a, b) => a.order - b.order);

    return { categories, items: itemsWithUrls };
  },
});

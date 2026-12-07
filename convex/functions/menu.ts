import { ConvexError, v } from "convex/values";
import { mutation, query, QueryCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import { requireCapability } from "./permissions";
import { requireCategoryInShop, requireItemInShop } from "../lib/ownership";
import { menuItemStockFields, stockLeft, validStockCount } from "../lib/stock";
import { shopToday } from "./stock";
import { ItemOption, menuItemOptionFields, normalizeOptions, optionValidator } from "../lib/itemOptions";

// Variants and add-ons as sent by the item form. An empty list removes them;
// left out keeps the current ones.
const optionArgs = {
  variants: v.optional(v.array(optionValidator)),
  addons: v.optional(v.array(optionValidator)),
};

// HSN/SAC codes are 4-8 digits.
function cleanHsn(code: string | undefined) {
  const c = code?.replace(/\s+/g, "");
  if (!c) return undefined;
  if (!/^\d{4,8}$/.test(c)) throw new ConvexError("HSN code should be 4 to 8 digits");
  return c;
}

function optionsPatch(args: { variants?: ItemOption[]; addons?: ItemOption[] }) {
  const patch: { variants?: ItemOption[] | undefined; addons?: ItemOption[] | undefined } = {};
  for (const [key, what] of [
    ["variants", "variant"],
    ["addons", "add-on"],
  ] as const) {
    const list = args[key];
    if (list === undefined) continue;
    const { options, error } = normalizeOptions(list, what);
    if (error) throw new ConvexError(error);
    if (key === "variants" && options.length === 1) {
      throw new ConvexError("Add at least two variants (like Half and Full), or none");
    }
    patch[key] = options.length > 0 ? options : undefined;
  }
  return patch;
}

// Limited or unlimited stock, as sent by the item form. `dailyStock: null`
// turns the daily refill off.
const stockArgs = {
  stockLimited: v.optional(v.boolean()),
  stockQty: v.optional(v.number()),
  dailyStock: v.optional(v.union(v.number(), v.null())),
};

// The stock fields to save for an item form's stock settings.
function stockPatch(
  args: { stockLimited?: boolean; stockQty?: number; dailyStock?: number | null },
  today: string
): Partial<Doc<"menuItems">> {
  if (args.stockLimited === undefined) return {};
  if (!args.stockLimited) return { stockLimited: false };
  const qty = args.stockQty ?? 0;
  if (!validStockCount(qty)) throw new ConvexError("Enter a whole number of 0 or more for the stock");
  if (args.dailyStock !== undefined && args.dailyStock !== null && !validStockCount(args.dailyStock)) {
    throw new ConvexError("Enter a whole number of 0 or more for the daily stock");
  }
  return {
    stockLimited: true,
    stockQty: qty,
    stockDay: today,
    dailyStock: args.dailyStock ?? undefined,
  };
}

const categoryValidator = v.object({
  _id: v.id("menuCategories"),
  _creationTime: v.number(),
  name: v.string(),
  restaurantId: v.id("restaurants"),
  order: v.number(),
  imageStorageId: v.optional(v.id("_storage")),
  imageUrl: v.optional(v.string()),
});

// Categories with their picture's URL resolved.
async function withCategoryImages(ctx: QueryCtx, categories: Doc<"menuCategories">[]) {
  return await Promise.all(
    categories.map(async (c) => ({
      ...c,
      imageUrl: c.imageStorageId ? ((await ctx.storage.getUrl(c.imageStorageId)) ?? undefined) : undefined,
    }))
  );
}

// What every menu item list returns: the item, plus how many are left today
// (unset = unlimited) and whether it is sold out.
const menuItemValidator = v.object({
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
  ...menuItemStockFields,
  ...menuItemOptionFields,
  hsnCode: v.optional(v.string()),
  stockLeft: v.optional(v.number()),
  soldOut: v.boolean(),
});

// Categories
export const createCategory = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    name: v.string(),
    order: v.number(),
    imageStorageId: v.optional(v.id("_storage")),
  },
  returns: v.id("menuCategories"),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");
    const name = args.name.trim();
    if (!name) throw new ConvexError("Enter a category name");
    return await ctx.db.insert("menuCategories", {
      name,
      restaurantId: args.restaurantId,
      order: args.order,
      imageStorageId: args.imageStorageId,
    });
  },
});

export const listCategories = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(categoryValidator),
  handler: async (ctx, args) => {
    // Public: the customer menu reads it.
    const categories = await ctx.db
      .query("menuCategories")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
    return await withCategoryImages(ctx, categories);
  },
});

export const updateCategory = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    categoryId: v.id("menuCategories"),
    name: v.string(),
    // A new picture, or null to remove it. Left out: keep the current one.
    imageStorageId: v.optional(v.union(v.id("_storage"), v.null())),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");
    const category = await requireCategoryInShop(ctx, args.restaurantId, args.categoryId);
    const name = args.name.trim();
    if (!name) throw new ConvexError("Enter a category name");
    const patch: { name: string; imageStorageId?: Id<"_storage"> } = { name };
    if (args.imageStorageId !== undefined) {
      // The old picture is no longer used once it is replaced or removed.
      if (category.imageStorageId && category.imageStorageId !== args.imageStorageId) {
        await ctx.storage.delete(category.imageStorageId);
      }
      patch.imageStorageId = args.imageStorageId ?? undefined;
    }
    await ctx.db.patch(args.categoryId, patch);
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
    const category = await requireCategoryInShop(ctx, args.restaurantId, args.categoryId);
    if (category.imageStorageId) await ctx.storage.delete(category.imageStorageId);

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
    ...stockArgs,
    ...optionArgs,
    hsnCode: v.optional(v.string()),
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
      ...stockPatch(args, await shopToday(ctx, args.restaurantId)),
      ...optionsPatch(args),
      hsnCode: cleanHsn(args.hsnCode),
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
    ...stockArgs,
    ...optionArgs,
    // Empty string removes it.
    hsnCode: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "menu");

    const { itemId, restaurantId, stockLimited, stockQty, dailyStock, variants, addons, hsnCode, ...updates } = args;

    const existingItem = await requireItemInShop(ctx, restaurantId, itemId);

    if (existingItem.imageStorageId && updates.imageStorageId === undefined) {
      await ctx.storage.delete(existingItem.imageStorageId);
    }

    await ctx.db.patch(itemId, {
      ...updates,
      ...stockPatch({ stockLimited, stockQty, dailyStock }, await shopToday(ctx, restaurantId)),
      ...optionsPatch({ variants, addons }),
      ...(hsnCode !== undefined ? { hsnCode: cleanHsn(hsnCode) } : {}),
    });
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

// An item as the menu lists return it: image URL resolved, plus how many
// are left today (unset = unlimited) and whether it is sold out.
async function withStock(ctx: QueryCtx, items: Doc<"menuItems">[], today: string) {
  return await Promise.all(
    items.map(async (item) => {
      const left = stockLeft(item, today);
      return {
        ...item,
        imageUrl: item.imageStorageId ? (await ctx.storage.getUrl(item.imageStorageId)) ?? undefined : item.imageUrl,
        stockLeft: left ?? undefined,
        soldOut: left !== null && left <= 0,
      };
    })
  );
}

export const listItems = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(menuItemValidator),
  handler: async (ctx, args) => {
    const items = await ctx.db
      .query("menuItems")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
    return await withStock(ctx, items, await shopToday(ctx, args.restaurantId));
  },
});

// Full menu query for efficiency
export const getFullMenu = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.object({
    categories: v.array(categoryValidator),
    items: v.array(menuItemValidator),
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

    // Sort categories by order
    categories.sort((a, b) => a.order - b.order);

    return {
      categories: await withCategoryImages(ctx, categories),
      items: await withStock(ctx, items, await shopToday(ctx, args.restaurantId)),
    };
  },
});

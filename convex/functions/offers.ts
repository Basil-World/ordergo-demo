import { ConvexError, v } from "convex/values";
import { mutation, query, QueryCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import { requireCapability, requireFeature } from "./permissions";
import { featuresOf, hasFeature } from "../lib/features";
import { isSoldOut } from "../lib/stock";
import { shopToday } from "./stock";
import { comboPortion, lineName } from "../lib/itemOptions";

const offerItemInputValidator = v.object({
  itemId: v.id("menuItems"),
  quantity: v.number(),
  variant: v.optional(v.string()),
});

type OfferItem = { itemId: Id<"menuItems">; quantity: number; variant?: string };

const comboItemViewValidator = v.object({
  itemId: v.id("menuItems"),
  // With the portion, e.g. "Alfaham Mandi (Full)".
  name: v.string(),
  variant: v.optional(v.string()),
  price: v.number(),
  quantity: v.number(),
  isAvailable: v.boolean(),
  imageUrl: v.optional(v.string()),
});

const offerViewValidator = v.object({
  _id: v.id("offers"),
  _creationTime: v.number(),
  restaurantId: v.id("restaurants"),
  kind: v.union(v.literal("offer"), v.literal("combo")),
  title: v.string(),
  description: v.optional(v.string()),
  badgeText: v.optional(v.string()),
  items: v.optional(v.array(offerItemInputValidator)),
  comboPrice: v.optional(v.number()),
  discountType: v.optional(
    v.union(v.literal("none"), v.literal("percent"), v.literal("fixed"))
  ),
  discountValue: v.optional(v.number()),
  minOrderAmount: v.optional(v.number()),
  imageUrl: v.optional(v.string()),
  imageStorageId: v.optional(v.id("_storage")),
  isActive: v.boolean(),
  createdAt: v.number(),
  comboItems: v.array(comboItemViewValidator),
  originalPrice: v.number(),
  allItemsAvailable: v.boolean(),
});

async function resolveOfferViews(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  offers: Doc<"offers">[]
) {
  const menuItems = await ctx.db
    .query("menuItems")
    .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
    .collect();
  // A dish that is sold out (limited stock at 0) makes its combos unavailable too.
  const today = await shopToday(ctx, restaurantId);

  const itemMap = new Map<string, Doc<"menuItems"> & { resolvedImageUrl?: string }>();
  await Promise.all(
    menuItems.map(async (item) => {
      const resolvedImageUrl = item.imageStorageId
        ? (await ctx.storage.getUrl(item.imageStorageId)) ?? undefined
        : item.imageUrl;
      itemMap.set(item._id, {
        ...item,
        isAvailable: item.isAvailable && !isSoldOut(item, today),
        resolvedImageUrl,
      });
    })
  );

  return await Promise.all(
    offers.map(async (offer) => {
      const comboItems: {
        itemId: Id<"menuItems">;
        name: string;
        variant?: string;
        price: number;
        quantity: number;
        isAvailable: boolean;
        imageUrl?: string;
      }[] = [];

      let originalPrice = 0;
      let allItemsAvailable = true;

      for (const entry of offer.items ?? []) {
        const menuItem = itemMap.get(entry.itemId);
        if (!menuItem) {
          allItemsAvailable = false;
          continue;
        }
        // A portion the menu no longer has makes the combo unavailable.
        const portion = comboPortion(menuItem, entry.variant);
        if (!menuItem.isAvailable || !portion) {
          allItemsAvailable = false;
        }
        const price = portion?.price ?? menuItem.price;
        originalPrice += price * entry.quantity;
        comboItems.push({
          itemId: menuItem._id,
          name: lineName(menuItem.name, entry.variant),
          variant: entry.variant,
          price,
          quantity: entry.quantity,
          isAvailable: menuItem.isAvailable,
          imageUrl: menuItem.resolvedImageUrl,
        });
      }

      if (offer.kind === "combo" && (offer.items?.length ?? 0) === 0) {
        allItemsAvailable = false;
      }

      const ownImageUrl = offer.imageStorageId
        ? (await ctx.storage.getUrl(offer.imageStorageId)) ?? undefined
        : offer.imageUrl;

      const fallbackImageUrl = comboItems.find((i) => i.imageUrl)?.imageUrl;

      return {
        ...offer,
        imageUrl: ownImageUrl ?? fallbackImageUrl,
        comboItems,
        originalPrice: Math.round(originalPrice * 100) / 100,
        allItemsAvailable,
      };
    })
  );
}

async function validateOfferInput(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  args: {
    kind: "offer" | "combo";
    title: string;
    items?: OfferItem[];
    comboPrice?: number;
    discountType?: "none" | "percent" | "fixed";
    discountValue?: number;
    minOrderAmount?: number;
  }
) {
  const title = args.title.trim();
  if (title.length < 2) {
    throw new ConvexError("Title must be at least 2 characters");
  }

  const normalizedItems: OfferItem[] = [];
  if (args.items && args.items.length > 0) {
    // The same dish and portion added twice is one line.
    const merged = new Map<string, OfferItem>();
    for (const entry of args.items) {
      if (!Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 99) {
        throw new ConvexError("Item quantity must be between 1 and 99");
      }
      const item = await ctx.db.get(entry.itemId);
      if (!item || item.restaurantId !== restaurantId) {
        throw new ConvexError("Selected menu item does not belong to this restaurant");
      }
      const variant = entry.variant?.trim() || undefined;
      if (!comboPortion(item, variant)) {
        throw new ConvexError(`${item.name} has no "${variant}" portion`);
      }
      const key = `${entry.itemId}|${variant ?? ""}`;
      const prev = merged.get(key);
      merged.set(key, { itemId: entry.itemId, quantity: (prev?.quantity ?? 0) + entry.quantity, variant });
    }
    normalizedItems.push(...merged.values());
  }

  if (args.kind === "combo") {
    if (normalizedItems.length === 0) {
      throw new ConvexError("Select at least one menu item for a combo");
    }
    if (args.comboPrice === undefined || !Number.isFinite(args.comboPrice) || args.comboPrice < 0) {
      throw new ConvexError("Enter a valid combo price");
    }
  }

  if (args.kind === "offer") {
    const discountType = args.discountType ?? "none";
    if (discountType === "percent") {
      if (
        args.discountValue === undefined ||
        !Number.isFinite(args.discountValue) ||
        args.discountValue <= 0 ||
        args.discountValue > 100
      ) {
        throw new ConvexError("Percentage discount must be between 1 and 100");
      }
    } else if (discountType === "fixed") {
      if (
        args.discountValue === undefined ||
        !Number.isFinite(args.discountValue) ||
        args.discountValue <= 0
      ) {
        throw new ConvexError("Discount amount must be greater than 0");
      }
    }
    if (
      args.minOrderAmount !== undefined &&
      (!Number.isFinite(args.minOrderAmount) || args.minOrderAmount < 0)
    ) {
      throw new ConvexError("Minimum order amount cannot be negative");
    }
  }

  return { title, normalizedItems };
}

export const list = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(offerViewValidator),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "menu");
    requireFeature(features, "offers");
    const rows = await ctx.db
      .query("offers")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .order("desc")
      .collect();
    return await resolveOfferViews(ctx, args.restaurantId, rows);
  },
});

export const listPublic = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(offerViewValidator),
  handler: async (ctx, args) => {
    // Offers stay stored when the feature is switched off, just not shown.
    if (!hasFeature(featuresOf(await ctx.db.get(args.restaurantId)), "offers")) return [];
    const rows = await ctx.db
      .query("offers")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .order("desc")
      .collect();
    const active = rows.filter((r) => r.isActive);
    return await resolveOfferViews(ctx, args.restaurantId, active);
  },
});

export const create = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    kind: v.union(v.literal("offer"), v.literal("combo")),
    title: v.string(),
    description: v.optional(v.string()),
    badgeText: v.optional(v.string()),
    items: v.optional(v.array(offerItemInputValidator)),
    comboPrice: v.optional(v.number()),
    discountType: v.optional(
      v.union(v.literal("none"), v.literal("percent"), v.literal("fixed"))
    ),
    discountValue: v.optional(v.number()),
    minOrderAmount: v.optional(v.number()),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    isActive: v.boolean(),
  },
  returns: v.id("offers"),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "menu");
    requireFeature(features, "offers");
    const { title, normalizedItems } = await validateOfferInput(ctx, args.restaurantId, args);

    const discountType = args.kind === "offer" ? args.discountType ?? "none" : undefined;

    return await ctx.db.insert("offers", {
      restaurantId: args.restaurantId,
      kind: args.kind,
      title,
      description: args.description?.trim() || undefined,
      badgeText: args.badgeText?.trim() || undefined,
      items: normalizedItems.length > 0 ? normalizedItems : undefined,
      comboPrice:
        args.kind === "combo" && args.comboPrice !== undefined
          ? Math.round(args.comboPrice * 100) / 100
          : undefined,
      discountType,
      discountValue:
        args.kind === "offer" && discountType !== "none" && args.discountValue !== undefined
          ? Math.round(args.discountValue * 100) / 100
          : undefined,
      minOrderAmount:
        args.kind === "offer" && args.minOrderAmount !== undefined && args.minOrderAmount > 0
          ? Math.round(args.minOrderAmount * 100) / 100
          : undefined,
      imageUrl: args.imageUrl?.trim() || undefined,
      imageStorageId: args.imageStorageId,
      isActive: args.isActive,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    offerId: v.id("offers"),
    kind: v.union(v.literal("offer"), v.literal("combo")),
    title: v.string(),
    description: v.optional(v.string()),
    badgeText: v.optional(v.string()),
    items: v.optional(v.array(offerItemInputValidator)),
    comboPrice: v.optional(v.number()),
    discountType: v.optional(
      v.union(v.literal("none"), v.literal("percent"), v.literal("fixed"))
    ),
    discountValue: v.optional(v.number()),
    minOrderAmount: v.optional(v.number()),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    isActive: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "menu");
    requireFeature(features, "offers");
    const existing = await ctx.db.get(args.offerId);
    if (!existing || existing.restaurantId !== args.restaurantId) {
      throw new ConvexError("Offer not found");
    }

    const { title, normalizedItems } = await validateOfferInput(ctx, args.restaurantId, args);

    if (existing.imageStorageId && existing.imageStorageId !== args.imageStorageId) {
      await ctx.storage.delete(existing.imageStorageId);
    }

    const discountType = args.kind === "offer" ? args.discountType ?? "none" : undefined;

    await ctx.db.patch(args.offerId, {
      kind: args.kind,
      title,
      description: args.description?.trim() || undefined,
      badgeText: args.badgeText?.trim() || undefined,
      items: normalizedItems.length > 0 ? normalizedItems : undefined,
      comboPrice:
        args.kind === "combo" && args.comboPrice !== undefined
          ? Math.round(args.comboPrice * 100) / 100
          : undefined,
      discountType,
      discountValue:
        args.kind === "offer" && discountType !== "none" && args.discountValue !== undefined
          ? Math.round(args.discountValue * 100) / 100
          : undefined,
      minOrderAmount:
        args.kind === "offer" && args.minOrderAmount !== undefined && args.minOrderAmount > 0
          ? Math.round(args.minOrderAmount * 100) / 100
          : undefined,
      imageUrl: args.imageUrl?.trim() || undefined,
      imageStorageId: args.imageStorageId,
      isActive: args.isActive,
    });
    return null;
  },
});

export const setActive = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    offerId: v.id("offers"),
    isActive: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "menu");
    requireFeature(features, "offers");
    const existing = await ctx.db.get(args.offerId);
    if (!existing || existing.restaurantId !== args.restaurantId) {
      throw new ConvexError("Offer not found");
    }
    await ctx.db.patch(args.offerId, { isActive: args.isActive });
    return null;
  },
});

export const remove = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    offerId: v.id("offers"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "menu");
    requireFeature(features, "offers");
    const existing = await ctx.db.get(args.offerId);
    if (!existing || existing.restaurantId !== args.restaurantId) {
      throw new ConvexError("Offer not found");
    }
    if (existing.imageStorageId) {
      await ctx.storage.delete(existing.imageStorageId);
    }
    await ctx.db.delete(args.offerId);
    return null;
  },
});

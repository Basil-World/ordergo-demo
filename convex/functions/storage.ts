import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { requireCapability, requireSuperAdmin } from "./permissions";

export const generateUploadUrl = mutation({
  // With a shop: menu images and logos, for people who manage that shop's
  // menu or settings. Without one: a new shop's logo, super admins only.
  args: { restaurantId: v.optional(v.id("restaurants")) },
  returns: v.string(),
  handler: async (ctx, args) => {
    if (args.restaurantId) {
      await requireCapability(ctx, args.restaurantId, "menu", "settings");
    } else {
      await requireSuperAdmin(ctx);
    }
    return await ctx.storage.generateUploadUrl();
  },
});

export const getImageUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  },
});

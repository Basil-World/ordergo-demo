import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { getUser } from "./permissions";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    // Only signed-in users may upload (menu images, shop logos).
    const user = await getUser(ctx);
    if (!user) throw new Error("Unauthorized");
    return await ctx.storage.generateUploadUrl();
  },
});

export const getImageUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  },
});

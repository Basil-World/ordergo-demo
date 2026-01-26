import { v } from "convex/values";
import { mutation } from "../../_generated/server";
import { requireSuperAdmin } from "../permissions";

export const removeAllMenuItemImages = mutation({
  args: {},
  returns: v.object({
    itemsUpdated: v.number(),
    filesDeleted: v.number(),
  }),
  handler: async (ctx) => {

    const items = await ctx.db.query("menuItems").collect();
    let itemsUpdated = 0;
    let filesDeleted = 0;

    for (const item of items) {
      if (item.imageStorageId) {
        await ctx.storage.delete(item.imageStorageId);
        filesDeleted++;
      }
      
      if (item.imageUrl || item.imageStorageId) {
        await ctx.db.patch(item._id, {
          imageUrl: undefined,
          imageStorageId: undefined,
        });
        itemsUpdated++;
      }
    }

    return { itemsUpdated, filesDeleted };
  },
});

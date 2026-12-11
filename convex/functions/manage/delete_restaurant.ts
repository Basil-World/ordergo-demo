// Permanently delete one cafe and everything that belongs to it: staff,
// menu, tables, orders, counters, expenses, service calls, KOT setup,
// feedback, offers and uploaded images. Internal only: run it from the
// Convex CLI or dashboard, e.g.
//   npx convex run functions/manage/delete_restaurant:deleteRestaurant '{"id":"..."}'
// Café requests and user accounts are left as they are.
import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";

export const deleteRestaurant = internalMutation({
  args: { id: v.id("restaurants") },
  returns: v.object({ name: v.string(), deleted: v.record(v.string(), v.number()) }),
  handler: async (ctx, { id }) => {
    const restaurant = await ctx.db.get(id);
    if (!restaurant) throw new Error("Restaurant not found");

    const deleted: Record<string, number> = {};
    const images = new Set<Id<"_storage">>();
    const drop = async (table: string, docs: { _id: Id<any>; imageStorageId?: Id<"_storage"> }[]) => {
      for (const doc of docs) {
        if (doc.imageStorageId) images.add(doc.imageStorageId);
        await ctx.db.delete(doc._id);
      }
      deleted[table] = docs.length;
    };
    const eq = (q: any) => q.eq("restaurantId", id);

    await drop("staff", await ctx.db.query("staff").withIndex("by_restaurant", eq).collect());
    await drop("menuItems", await ctx.db.query("menuItems").withIndex("by_restaurant", eq).collect());
    await drop("menuCategories", await ctx.db.query("menuCategories").withIndex("by_restaurant", eq).collect());
    await drop("tables", await ctx.db.query("tables").withIndex("by_restaurant", eq).collect());
    await drop("orders", await ctx.db.query("orders").withIndex("by_restaurant", eq).collect());
    await drop("orderCounters", await ctx.db.query("orderCounters").withIndex("by_restaurant_day", eq).collect());
    await drop("billCounters", await ctx.db.query("billCounters").withIndex("by_restaurant", eq).collect());
    await drop("expenses", await ctx.db.query("expenses").withIndex("by_restaurant_created", eq).collect());
    await drop("serviceRequests", await ctx.db.query("serviceRequests").withIndex("by_restaurant_status", eq).collect());
    await drop("kotIntegrations", await ctx.db.query("kotIntegrations").withIndex("by_restaurant", eq).collect());
    await drop("feedback", await ctx.db.query("feedback").withIndex("by_restaurant_created", eq).collect());
    await drop("offers", await ctx.db.query("offers").withIndex("by_restaurant", eq).collect());

    if (restaurant.logoStorageId) images.add(restaurant.logoStorageId);
    for (const storageId of images) {
      if (await ctx.db.system.get(storageId)) await ctx.storage.delete(storageId);
    }
    deleted.images = images.size;

    await ctx.db.delete(id);
    return { name: restaurant.name, deleted };
  },
});

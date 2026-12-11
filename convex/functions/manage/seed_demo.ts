// Gets the demo cafe (DEMO_RESTAURANT_ID) ready for the public demo: turns
// on offers and promo banners, and adds sample deals by dish name. Safe to
// run again; deals that already exist (same title) are skipped.
//   npx convex run functions/manage/seed_demo:seedDemoExtras
import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { withRequirements, type FeatureKey } from "../../lib/features";

type Deal = {
  kind: "offer" | "combo";
  title: string;
  description: string;
  badgeText: string;
  items?: { name: string; quantity: number }[];
  comboPrice?: number;
  discountType?: "percent" | "fixed";
  discountValue?: number;
  minOrderAmount?: number;
};

const DEALS: Deal[] = [
  {
    kind: "combo",
    title: "Porotta & Curry Combo",
    description: "2 Kerala Porotta with Kerala Chicken Curry",
    badgeText: "Save ₹30",
    items: [
      { name: "Kerala Porotta", quantity: 2 },
      { name: "Kerala Chicken Curry", quantity: 1 },
    ],
    comboPrice: 300,
  },
  {
    kind: "combo",
    title: "Coffee & Kunafa",
    description: "Cold Coffee with a Kunafa, perfect for the evening",
    badgeText: "Combo",
    items: [
      { name: "Cold Coffee", quantity: 1 },
      { name: "Kunafa", quantity: 1 },
    ],
    comboPrice: 320,
  },
  {
    kind: "offer",
    title: "10% off on orders above ₹500",
    description: "Applied automatically at checkout",
    badgeText: "10% OFF",
    discountType: "percent",
    discountValue: 10,
    minOrderAmount: 500,
  },
];

export const seedDemoExtras = internalMutation({
  args: {},
  returns: v.object({ features: v.array(v.string()), added: v.array(v.string()), skipped: v.array(v.string()) }),
  handler: async (ctx) => {
    const id = process.env.DEMO_RESTAURANT_ID;
    const restaurantId = id ? ctx.db.normalizeId("restaurants", id) : null;
    const restaurant = restaurantId && (await ctx.db.get(restaurantId));
    if (!restaurantId || !restaurant) throw new Error("Set DEMO_RESTAURANT_ID to the demo cafe first");

    const features = withRequirements([...((restaurant.features ?? []) as FeatureKey[]), "offers", "promoBanners"]);
    await ctx.db.patch(restaurantId, { features, showPromoBanners: true });

    const menu = await ctx.db
      .query("menuItems")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
      .collect();
    const existing = await ctx.db
      .query("offers")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
      .collect();

    const added: string[] = [];
    const skipped: string[] = [];
    for (const deal of DEALS) {
      if (existing.some((o) => o.title === deal.title)) {
        skipped.push(`${deal.title} (exists)`);
        continue;
      }
      const items: { itemId: Id<"menuItems">; quantity: number }[] = [];
      for (const line of deal.items ?? []) {
        const item = menu.find((m) => m.name === line.name);
        if (item) items.push({ itemId: item._id, quantity: line.quantity });
      }
      if (deal.items && items.length !== deal.items.length) {
        skipped.push(`${deal.title} (dish missing)`);
        continue;
      }
      await ctx.db.insert("offers", {
        restaurantId,
        kind: deal.kind,
        title: deal.title,
        description: deal.description,
        badgeText: deal.badgeText,
        items: items.length ? items : undefined,
        comboPrice: deal.comboPrice,
        discountType: deal.kind === "offer" ? deal.discountType : undefined,
        discountValue: deal.discountValue,
        minOrderAmount: deal.minOrderAmount,
        isActive: true,
        createdAt: Date.now(),
      });
      added.push(deal.title);
    }
    return { features, added, skipped };
  },
});

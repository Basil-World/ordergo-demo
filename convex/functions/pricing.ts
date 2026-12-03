import { v } from "convex/values";
import { mutation, query, QueryCtx } from "../_generated/server";
import { requireSuperAdmin } from "./permissions";
import { DEFAULT_PRICING, FEATURE_KEYS, type FeatureKey, type Pricing } from "../lib/features";

const pricingValidator = v.object({
  currency: v.string(),
  basePrice: v.number(),
  featurePrices: v.record(v.string(), v.number()),
});

// Saved prices, with the defaults filling any feature saved before it existed.
async function loadPricing(ctx: QueryCtx): Promise<Pricing> {
  const saved = await ctx.db.query("pricing").first();
  if (!saved) return DEFAULT_PRICING;
  const featurePrices = { ...DEFAULT_PRICING.featurePrices };
  for (const key of FEATURE_KEYS) {
    const price = saved.featurePrices[key];
    if (typeof price === "number") featurePrices[key] = price;
  }
  return { currency: saved.currency, basePrice: saved.basePrice, featurePrices };
}

// Monthly prices for cafe features. Super admins only: owners see which
// features they have, not the price list.
export const get = query({
  args: {},
  returns: pricingValidator,
  handler: async (ctx) => {
    await requireSuperAdmin(ctx);
    return await loadPricing(ctx);
  },
});

const validPrice = (n: number) => Number.isFinite(n) && n >= 0 && n <= 10_000_000;

export const update = mutation({
  args: {
    basePrice: v.number(),
    featurePrices: v.record(v.string(), v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireSuperAdmin(ctx);
    if (!validPrice(args.basePrice)) throw new Error("Prices must be 0 or more");

    const featurePrices: Partial<Record<FeatureKey, number>> = {};
    for (const [key, price] of Object.entries(args.featurePrices)) {
      if (!(FEATURE_KEYS as readonly string[]).includes(key)) throw new Error(`Unknown feature: ${key}`);
      if (!validPrice(price)) throw new Error("Prices must be 0 or more");
      featurePrices[key as FeatureKey] = Math.round(price * 100) / 100;
    }

    const current = await loadPricing(ctx);
    const next = {
      currency: current.currency,
      basePrice: Math.round(args.basePrice * 100) / 100,
      featurePrices: { ...current.featurePrices, ...featurePrices },
      updatedAt: Date.now(),
      updatedBy: user.email,
    };
    const saved = await ctx.db.query("pricing").first();
    if (saved) await ctx.db.patch(saved._id, next);
    else await ctx.db.insert("pricing", next);
    return null;
  },
});

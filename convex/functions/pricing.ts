import { v } from "convex/values";
import { mutation, query, QueryCtx } from "../_generated/server";
import { requireSuperAdmin } from "./permissions";
import { DEFAULT_PRICING, FEATURE_KEYS, PRESETS, planPrices, type FeatureKey, type Pricing } from "../lib/features";

const pricingValidator = v.object({
  currency: v.string(),
  basePrice: v.number(),
  featurePrices: v.record(v.string(), v.number()),
  planPrices: v.record(v.string(), v.number()),
});

// Saved prices, with the defaults filling any feature saved before it existed.
export async function loadPricing(ctx: QueryCtx): Promise<Pricing> {
  const saved = await ctx.db.query("pricing").first();
  if (!saved) return DEFAULT_PRICING;
  const featurePrices = { ...DEFAULT_PRICING.featurePrices };
  for (const key of FEATURE_KEYS) {
    const price = saved.featurePrices[key];
    if (typeof price === "number") featurePrices[key] = price;
  }
  const planPrices = { ...DEFAULT_PRICING.planPrices, ...saved.planPrices };
  return { currency: saved.currency, basePrice: saved.basePrice, featurePrices, planPrices };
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
    planPrices: v.optional(v.record(v.string(), v.number())),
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

    const planPrices: Record<string, number> = {};
    for (const [id, price] of Object.entries(args.planPrices ?? {})) {
      if (!PRESETS.some((p) => p.id === id)) throw new Error(`Unknown plan: ${id}`);
      if (!validPrice(price)) throw new Error("Prices must be 0 or more");
      planPrices[id] = Math.round(price * 100) / 100;
    }

    const current = await loadPricing(ctx);
    const next = {
      currency: current.currency,
      basePrice: Math.round(args.basePrice * 100) / 100,
      featurePrices: { ...current.featurePrices, ...featurePrices },
      planPrices: { ...current.planPrices, ...planPrices },
      updatedAt: Date.now(),
      updatedBy: user.email,
    };
    const saved = await ctx.db.query("pricing").first();
    if (saved) await ctx.db.patch(saved._id, next);
    else await ctx.db.insert("pricing", next);
    return null;
  },
});

// Plan totals for the public landing page. No sign-in needed; the price of
// each feature stays private to super admins.
export const publicPlans = query({
  args: {},
  returns: v.object({
    currency: v.string(),
    plans: v.array(
      v.object({ id: v.string(), label: v.string(), monthlyPrice: v.number(), features: v.array(v.string()) })
    ),
  }),
  handler: async (ctx) => {
    const pricing = await loadPricing(ctx);
    return { currency: pricing.currency, plans: planPrices(pricing) };
  },
});

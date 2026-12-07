// Plan upgrades. The owner picks a higher plan in Settings, with or without
// the food photos add-on, which sends a request; a super admin approves
// (features switch on) or declines it on the cafe list. Plans only go up:
// Basic -> Elite -> Business. Adding photos to the current plan also counts.
//
// When the payment gateway (Cashfree) is added, approval can be replaced by
// the gateway's payment-success webhook calling the same `applyPlan`.
import { v } from "convex/values";
import { mutation, query, MutationCtx, QueryCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import { requireShopMember, requireSuperAdmin } from "./permissions";
import { loadPricing } from "./pricing";
import {
  currentPlanLabel,
  featureInfo,
  featuresAfterUpgrade,
  featuresOf,
  hasFeature,
  isUpgrade,
  monthlyPrice,
  planById,
  planLadder,
} from "../lib/features";

// Only the owner (or a super admin) decides what the cafe pays for.
async function requirePlanOwner(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const access = await requireShopMember(ctx, restaurantId);
  if (access.role !== "owner" && access.role !== "super_admin") {
    throw new Error("Only the cafe owner can change the plan");
  }
  const restaurant = await ctx.db.get(restaurantId);
  if (!restaurant) throw new Error("Restaurant not found");
  return { restaurant, user: access.user };
}

// "Elite", "Elite + photos", or "Food photos" when only photos are added.
function requestLabel(restaurant: Doc<"restaurants">, planId: string, withPhotos: boolean) {
  const plan = planById(planId);
  if (!plan) return null;
  const features = featuresOf(restaurant);
  const photos = withPhotos && !hasFeature(features, "foodPhotos");
  if (plan.label === currentPlanLabel(features)) return photos ? "Food photos" : plan.label;
  return photos ? `${plan.label} + photos` : plan.label;
}

const requestValidator = v.union(
  v.object({
    planId: v.string(),
    withPhotos: v.boolean(),
    label: v.string(),
    monthlyPrice: v.number(),
    requestedAt: v.number(),
  }),
  v.null()
);

async function describeRequest(ctx: QueryCtx, restaurant: Doc<"restaurants">) {
  const request = restaurant.planRequest;
  const label = request && requestLabel(restaurant, request.planId, !!request.withPhotos);
  if (!request || !label) return null;
  const pricing = await loadPricing(ctx);
  const withPhotos = !!request.withPhotos;
  return {
    planId: request.planId,
    withPhotos,
    label,
    monthlyPrice: monthlyPrice(featuresAfterUpgrade(featuresOf(restaurant), request.planId, withPhotos), pricing),
    requestedAt: request.requestedAt,
  };
}

// Every plan with its price and what it includes, plus the photos add-on,
// for the owner's picker. Plan prices are without photos (unless the cafe
// already has them); the picker adds `photos.price` when photos are chosen.
export const planOptions = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.object({
    currency: v.string(),
    current: v.object({ label: v.string(), monthlyPrice: v.number() }),
    photos: v.object({ price: v.number(), included: v.boolean() }),
    plans: v.array(
      v.object({
        id: v.string(),
        label: v.string(),
        monthlyPrice: v.number(),
        status: v.union(v.literal("current"), v.literal("included"), v.literal("upgrade")),
        features: v.array(v.string()),
        // What this plan would add to the cafe's features today.
        adds: v.array(v.string()),
      })
    ),
    request: requestValidator,
  }),
  handler: async (ctx, args) => {
    const { restaurant } = await requirePlanOwner(ctx, args.restaurantId);
    const pricing = await loadPricing(ctx);
    const features = featuresOf(restaurant);
    return {
      currency: pricing.currency,
      current: { label: currentPlanLabel(features), monthlyPrice: monthlyPrice(features, pricing) },
      photos: { price: pricing.featurePrices.foodPhotos ?? 0, included: hasFeature(features, "foodPhotos") },
      plans: planLadder(features).map((p) => ({
        id: p.id,
        label: p.label,
        monthlyPrice: monthlyPrice(p.features, pricing),
        status: p.status,
        features: p.features.map((k) => featureInfo(k).label),
        adds: p.features.filter((k) => !features.includes(k)).map((k) => featureInfo(k).label),
      })),
      request: await describeRequest(ctx, restaurant),
    };
  },
});

export const requestUpgrade = mutation({
  args: { restaurantId: v.id("restaurants"), planId: v.string(), withPhotos: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { restaurant, user } = await requirePlanOwner(ctx, args.restaurantId);
    const withPhotos = !!args.withPhotos;
    if (!isUpgrade(featuresOf(restaurant), args.planId, withPhotos)) {
      throw new Error("Choose a higher plan or add food photos");
    }
    await ctx.db.patch(args.restaurantId, {
      planRequest: { planId: args.planId, withPhotos, requestedAt: Date.now(), requestedBy: user.email },
    });
    return null;
  },
});

export const cancelUpgradeRequest = mutation({
  args: { restaurantId: v.id("restaurants") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requirePlanOwner(ctx, args.restaurantId);
    await ctx.db.patch(args.restaurantId, { planRequest: undefined });
    return null;
  },
});

// Switches on the requested plan (and photos) and clears the request.
async function applyPlan(ctx: MutationCtx, restaurant: Doc<"restaurants">, planId: string, withPhotos: boolean) {
  await ctx.db.patch(restaurant._id, {
    features: featuresAfterUpgrade(featuresOf(restaurant), planId, withPhotos),
    planRequest: undefined,
    planChangedAt: Date.now(),
  });
}

export const approveUpgrade = mutation({
  args: { restaurantId: v.id("restaurants") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);
    const restaurant = await ctx.db.get(args.restaurantId);
    const request = restaurant?.planRequest;
    if (!restaurant || !request) throw new Error("There is no upgrade request for this cafe");
    await applyPlan(ctx, restaurant, request.planId, !!request.withPhotos);
    return null;
  },
});

export const declineUpgrade = mutation({
  args: { restaurantId: v.id("restaurants") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);
    await ctx.db.patch(args.restaurantId, { planRequest: undefined });
    return null;
  },
});

// Upgrade requests on every cafe, for the super admin's cafe list.
export const pendingRequests = query({
  args: {},
  returns: v.array(
    v.object({
      restaurantId: v.id("restaurants"),
      fromLabel: v.string(),
      planId: v.string(),
      withPhotos: v.boolean(),
      label: v.string(),
      monthlyPrice: v.number(),
      requestedAt: v.number(),
      requestedBy: v.string(),
    })
  ),
  handler: async (ctx) => {
    await requireSuperAdmin(ctx);
    const restaurants = await ctx.db.query("restaurants").collect();
    const out = [];
    for (const r of restaurants) {
      const request = await describeRequest(ctx, r);
      if (!request) continue;
      out.push({
        restaurantId: r._id,
        fromLabel: currentPlanLabel(featuresOf(r)),
        planId: request.planId,
        withPhotos: request.withPhotos,
        label: request.label,
        monthlyPrice: request.monthlyPrice,
        requestedAt: request.requestedAt,
        requestedBy: r.planRequest!.requestedBy,
      });
    }
    return out;
  },
});

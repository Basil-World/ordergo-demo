import { v } from "convex/values";
import { mutation, query, QueryCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import { getAccess, getUser, getAccessRole, isSuperAdmin, requireCapability, requireSuperAdmin } from "./permissions";
import { accessRoleValidator } from "./staff";
import { gstEnabledFor, planHasGst, planHasOrdering, planOf, planValidator } from "../lib/plans";

const restaurantFields = {
  _id: v.id("restaurants"),
  _creationTime: v.number(),
  name: v.string(),
  address: v.string(),
  phone: v.optional(v.string()),
  currency: v.string(),
  logoStorageId: v.optional(v.id("_storage")),
  logoUrl: v.optional(v.string()),
  gstEnabled: v.optional(v.boolean()),
  gstPercentage: v.optional(v.number()),
  gstNumber: v.optional(v.string()),
  ownerEmail: v.optional(v.string()),
  ownerName: v.optional(v.string()),
  themeColor: v.optional(v.string()),
  timeZone: v.optional(v.string()),
  plan: v.optional(planValidator),
};

// gstEnabled as it applies today: off on plans without GST, although the
// stored setting is kept for when the cafe moves back to the GST plan.
function withEffectiveGst<T extends Doc<"restaurants">>(r: T): T {
  return { ...r, gstEnabled: gstEnabledFor(r), plan: planOf(r) };
}

async function logoUrlOf(ctx: QueryCtx, logoStorageId: Id<"_storage"> | undefined) {
  if (!logoStorageId) return undefined;
  try {
    return (await ctx.storage.getUrl(logoStorageId)) ?? undefined;
  } catch (error) {
    console.error("Failed to get logo URL:", error);
    return undefined;
  }
}

// Create a new shop under an owner (Super Admin only)
export const create = mutation({
  args: {
    name: v.string(),
    address: v.string(),
    currency: v.string(),
    ownerEmail: v.string(),
    ownerName: v.string(),
    logoStorageId: v.optional(v.id("_storage")),
    themeColor: v.optional(v.string()),
    plan: planValidator,
  },
  returns: v.id("restaurants"),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);

    return await ctx.db.insert("restaurants", {
      plan: args.plan,
      name: args.name,
      address: args.address,
      currency: args.currency,
      ownerEmail: args.ownerEmail.trim().toLowerCase(),
      ownerName: args.ownerName.trim(),
      logoStorageId: args.logoStorageId,
      themeColor: args.themeColor,
    });
  },
});

// Shops the caller can open, with their role in each.
export const list = query({
  args: {},
  returns: v.array(v.object({ ...restaurantFields, myRole: accessRoleValidator })),
  handler: async (ctx) => {
    const user = await getUser(ctx);
    if (!user?.email) return [];

    let restaurants: Doc<"restaurants">[];
    if (isSuperAdmin(user.email)) {
      restaurants = await ctx.db.query("restaurants").collect();
    } else {
      const [owned, staffRecords] = await Promise.all([
        ctx.db
          .query("restaurants")
          .withIndex("by_owner", (q) => q.eq("ownerEmail", user.email))
          .collect(),
        ctx.db
          .query("staff")
          .withIndex("by_email", (q) => q.eq("email", user.email))
          .collect(),
      ]);
      const ownedIds = new Set<Id<"restaurants">>(owned.map((r) => r._id));
      const staffIds = staffRecords
        .filter((s) => s.isActive !== false && !ownedIds.has(s.restaurantId))
        .map((s) => s.restaurantId);
      const staffShops = await Promise.all([...new Set(staffIds)].map((id) => ctx.db.get(id)));
      restaurants = [...owned, ...staffShops.filter((r): r is Doc<"restaurants"> => r !== null)];
    }

    return await Promise.all(
      restaurants.map(async (r) => {
        let logoUrl: string | undefined;
        if (r.logoStorageId) {
          try {
            logoUrl = (await ctx.storage.getUrl(r.logoStorageId)) ?? undefined;
          } catch (error) {
            console.error("Failed to get logo URL for restaurant:", r._id, error);
          }
        }
        const myRole = await getAccessRole(ctx, user.email, r._id);
        return myRole ? { ...withEffectiveGst(r), logoUrl, myRole } : null;
      })
    ).then((rows) => rows.filter((row) => row !== null));
  },
});

// Full shop details, for people who work there. Returns null for anyone
// else so owner email, GST number and settings stay private.
export const get = query({
  args: { id: v.id("restaurants") },
  returns: v.union(v.object(restaurantFields), v.null()),
  handler: async (ctx, args) => {
    const access = await getAccess(ctx, args.id);
    if (!access) return null;
    const r = await ctx.db.get(args.id);
    if (!r) return null;
    return { ...withEffectiveGst(r), logoUrl: await logoUrlOf(ctx, r.logoStorageId) };
  },
});

// What customers on the QR menu may see: no owner, GST or settings fields.
export const getPublic = query({
  args: { id: v.id("restaurants") },
  returns: v.union(
    v.object({
      _id: v.id("restaurants"),
      name: v.string(),
      address: v.string(),
      phone: v.optional(v.string()),
      currency: v.string(),
      logoUrl: v.optional(v.string()),
      themeColor: v.optional(v.string()),
      // false on the menu-only plan: the QR menu is view-only.
      canOrder: v.boolean(),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const r = await ctx.db.get(args.id);
    if (!r) return null;
    return {
      _id: r._id,
      name: r.name,
      address: r.address,
      phone: r.phone,
      currency: r.currency,
      logoUrl: await logoUrlOf(ctx, r.logoStorageId),
      themeColor: r.themeColor,
      canOrder: planHasOrdering(planOf(r)),
    };
  },
});

// Update shop details, including its owner (Super Admin only)
export const update = mutation({
  args: {
    id: v.id("restaurants"),
    name: v.optional(v.string()),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
    currency: v.optional(v.string()),
    logoStorageId: v.optional(v.id("_storage")),
    gstEnabled: v.optional(v.boolean()),
    gstPercentage: v.optional(v.number()),
    gstNumber: v.optional(v.string()),
    ownerEmail: v.optional(v.string()),
    ownerName: v.optional(v.string()),
    themeColor: v.optional(v.string()),
    plan: v.optional(planValidator),
  },
  returns: v.id("restaurants"),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);

    const { id, ...updates } = args;
    const updateData: Partial<Doc<"restaurants">> = {};

    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.address !== undefined) updateData.address = updates.address;
    if (updates.phone !== undefined) updateData.phone = updates.phone;
    if (updates.currency !== undefined) updateData.currency = updates.currency;
    if (updates.logoStorageId !== undefined) updateData.logoStorageId = updates.logoStorageId;
    if (updates.gstEnabled !== undefined) updateData.gstEnabled = updates.gstEnabled;
    if (updates.gstPercentage !== undefined) updateData.gstPercentage = updates.gstPercentage;
    if (updates.gstNumber !== undefined) updateData.gstNumber = updates.gstNumber;
    if (updates.ownerEmail !== undefined) updateData.ownerEmail = updates.ownerEmail.trim().toLowerCase();
    if (updates.ownerName !== undefined) updateData.ownerName = updates.ownerName.trim();
    if (updates.themeColor !== undefined) updateData.themeColor = updates.themeColor;
    if (updates.plan !== undefined) updateData.plan = updates.plan;

    await ctx.db.patch(id, updateData);
    return id;
  },
});

// Update shop settings (Manager, Owner)
export const updateSettings = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    name: v.optional(v.string()),
    address: v.optional(v.string()),
    phone: v.optional(v.string()),
    gstEnabled: v.optional(v.boolean()),
    gstPercentage: v.optional(v.number()),
    gstNumber: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { plan } = await requireCapability(ctx, args.restaurantId, "settings");

    const { restaurantId, gstEnabled, gstPercentage, gstNumber, ...updates } = args;
    // GST settings belong to the GST plan; on other plans they are left as
    // stored so nothing is lost if the cafe moves back.
    const gstUpdates = planHasGst(plan) ? { gstEnabled, gstPercentage, gstNumber } : {};
    await ctx.db.patch(restaurantId, { ...updates, ...gstUpdates });
    return null;
  },
});

// Delete restaurant (Super Admin only)
export const remove = mutation({
  args: {
    id: v.id("restaurants"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);

    const r = await ctx.db.get(args.id);
    if (r?.logoStorageId) {
      await ctx.storage.delete(r.logoStorageId);
    }

    await ctx.db.delete(args.id);
    return null;
  },
});

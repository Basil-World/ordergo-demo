import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { Doc } from "../_generated/dataModel";
import { getUser, isSuperAdmin, requireAdmin, requireStaff } from "./permissions";

// Create a new restaurant (Super Admin only)
export const create = mutation({
  args: {
    name: v.string(),
    address: v.string(),
    currency: v.string(),
    adminEmail: v.string(),
    adminName: v.string(),
    logoStorageId: v.optional(v.id("_storage")),
  },
  returns: v.id("restaurants"),
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user || !isSuperAdmin(user.email)) {
      throw new Error("Unauthorized: Only super admin can create restaurants");
    }

    const restaurantId = await ctx.db.insert("restaurants", {
      name: args.name,
      address: args.address,
      currency: args.currency,
      logoStorageId: args.logoStorageId,
    });

    // Add the initial admin
    await ctx.db.insert("staff", {
      email: args.adminEmail,
      name: args.adminName,
      restaurantId,
      role: "admin",
    });

    return restaurantId;
  },
});

// List all restaurants (Super Admin only)
export const list = query({
  args: {},
  returns: v.array(v.object({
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
  })),
  handler: async (ctx) => {
    // For demo purposes, we might relax this check or allow "demo view"
    // But strictly, list is for super admin selection
    const user = await getUser(ctx);

    let restaurants: Doc<"restaurants">[] = [];

    // If not super admin, maybe return only the ones they are staff of
    if (user && isSuperAdmin(user.email)) {
      restaurants = await ctx.db.query("restaurants").collect();
    } else if (user) {
      // Find restaurants where user is staff
      const staffRecords = await ctx.db
        .query("staff")
        .withIndex("by_email", q => q.eq("email", user.email))
        .collect();

      const restaurantIds = staffRecords.map(s => s.restaurantId);

      // Fetch all restaurants in parallel (fixed N+1 query)
      const results = await Promise.all(restaurantIds.map(id => ctx.db.get(id)));
      restaurants = results.filter((r): r is NonNullable<typeof r> => r !== null);
    }

    // Optimize: Only generate URLs for restaurants with logos
    const restaurantsWithLogos = restaurants.filter(r => r.logoStorageId);
    const logoUrls = await Promise.all(
      restaurantsWithLogos.map(async (r) => {
        try {
          return {
            id: r._id,
            url: await ctx.storage.getUrl(r.logoStorageId!)
          };
        } catch (error) {
          console.error("Failed to get logo URL for restaurant:", r._id, error);
          return {
            id: r._id,
            url: undefined
          };
        }
      })
    );
    const urlMap = new Map(logoUrls.map(l => [l.id, l.url]));

    return restaurants.map(r => ({
      ...r,
      logoUrl: urlMap.get(r._id) ?? undefined,
    }));
  },
});

// Get single restaurant details
export const get = query({
  args: { id: v.id("restaurants") },
  returns: v.union(
    v.object({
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
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const r = await ctx.db.get(args.id);
    if (!r) return null;
    
    let logoUrl: string | undefined;
    if (r.logoStorageId) {
      try {
        logoUrl = (await ctx.storage.getUrl(r.logoStorageId)) ?? undefined;
      } catch (error) {
        console.error("Failed to get logo URL:", error);
        logoUrl = undefined;
      }
    }
    
    return {
      ...r,
      logoUrl,
    };
  },
});

// Update restaurant (Super Admin only)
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
  },
  returns: v.id("restaurants"),
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user || !isSuperAdmin(user.email)) {
      throw new Error("Unauthorized: Only super admin can update restaurants");
    }

    const { id, ...updates } = args;
    const updateData: any = {};

    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.address !== undefined) updateData.address = updates.address;
    if (updates.phone !== undefined) updateData.phone = updates.phone;
    if (updates.currency !== undefined) updateData.currency = updates.currency;
    if (updates.logoStorageId !== undefined) updateData.logoStorageId = updates.logoStorageId;
    if (updates.gstEnabled !== undefined) updateData.gstEnabled = updates.gstEnabled;
    if (updates.gstPercentage !== undefined) updateData.gstPercentage = updates.gstPercentage;
    if (updates.gstNumber !== undefined) updateData.gstNumber = updates.gstNumber;

    await ctx.db.patch(id, updateData);
    return id;
  },
});

// Update restaurant settings (Restaurant Admin)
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
    await requireAdmin(ctx, args.restaurantId);

    const { restaurantId, ...updates } = args;
    await ctx.db.patch(restaurantId, updates);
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
    const user = await getUser(ctx);
    if (!user || !isSuperAdmin(user.email)) {
      throw new Error("Unauthorized: Only super admin can delete restaurants");
    }

    const r = await ctx.db.get(args.id);
    if (r?.logoStorageId) {
      await ctx.storage.delete(r.logoStorageId);
    }

    await ctx.db.delete(args.id);
    return null;
  },
});

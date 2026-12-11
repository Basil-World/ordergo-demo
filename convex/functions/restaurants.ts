import { ConvexError, v } from "convex/values";
import { mutation, query, QueryCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import { getAccess, getUser, getAccessRole, isSuperAdmin, requireCapability, requireSuperAdmin } from "./permissions";
import { accessRoleValidator } from "./staff";
import { featureKeyValidator, featuresOf, gstEnabledFor, hasFeature, withRequirements } from "../lib/features";
import { dashboardWidgetValidator, normalizeDashboardWidgets } from "../lib/dashboardWidgets";
import { FSSAI_MESSAGE, FSSAI_PATTERN, GSTIN_MESSAGE, GSTIN_PATTERN, normalizeFssai, normalizeGstin } from "../lib/licences";

// Every field of a restaurant as sent to staff screens. Shared with pages.ts
// so a new restaurant field only needs adding here (and in the schema).
export const restaurantFields = {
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
  fssaiNumber: v.optional(v.string()),
  sacCode: v.optional(v.string()),
  ownerEmail: v.optional(v.string()),
  ownerName: v.optional(v.string()),
  ownerUsername: v.optional(v.string()),
  themeColor: v.optional(v.string()),
  timeZone: v.optional(v.string()),
  // Effective features (older cafes get them from their old plan).
  features: v.optional(v.array(featureKeyValidator)),
  dashboardWidgets: v.optional(v.array(dashboardWidgetValidator)),
  plan: v.optional(v.union(v.literal("menu"), v.literal("billing"), v.literal("gst"))),
  showPromoBanners: v.optional(v.boolean()),
  showItemImages: v.optional(v.boolean()),
  suspended: v.optional(v.boolean()),
  suspendedAt: v.optional(v.number()),
  planChangedAt: v.optional(v.number()),
  planRequest: v.optional(
    v.object({ planId: v.string(), withPhotos: v.optional(v.boolean()), requestedAt: v.number(), requestedBy: v.string() })
  ),
};

// Effective features, and gstEnabled as it applies today: off without the
// GST feature, although the stored setting is kept for when GST comes back.
function withEffectiveFeatures<T extends Doc<"restaurants">>(r: T): T {
  return { ...r, features: featuresOf(r), gstEnabled: gstEnabledFor(r) };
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
    phone: v.optional(v.string()),
    currency: v.string(),
    fssaiNumber: v.string(),
    gstNumber: v.optional(v.string()),
    ownerEmail: v.string(),
    ownerName: v.string(),
    logoStorageId: v.optional(v.id("_storage")),
    themeColor: v.optional(v.string()),
    features: v.array(featureKeyValidator),
    dashboardWidgets: v.optional(v.array(dashboardWidgetValidator)),
  },
  returns: v.id("restaurants"),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);
    const fssaiNumber = normalizeFssai(args.fssaiNumber);
    if (!FSSAI_PATTERN.test(fssaiNumber)) throw new ConvexError(FSSAI_MESSAGE);
    const gstNumber = args.gstNumber ? normalizeGstin(args.gstNumber) : "";
    if (gstNumber && !GSTIN_PATTERN.test(gstNumber)) throw new ConvexError(GSTIN_MESSAGE);

    return await ctx.db.insert("restaurants", {
      fssaiNumber,
      gstNumber: gstNumber || undefined,
      features: withRequirements(args.features),
      dashboardWidgets: args.dashboardWidgets ? normalizeDashboardWidgets(args.dashboardWidgets) : undefined,
      name: args.name,
      address: args.address,
      phone: args.phone?.trim() || undefined,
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
        // Suspended shops stay in the list (marked suspended) so owners and
        // staff see why they cannot open them; every other function refuses.
        const myRole = await getAccessRole(ctx, user.email, r._id, true);
        return myRole ? { ...withEffectiveFeatures(r), logoUrl, myRole } : null;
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
    return { ...withEffectiveFeatures(r), logoUrl: await logoUrlOf(ctx, r.logoStorageId) };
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
      // false without QR ordering: the QR menu is view-only.
      canOrder: v.boolean(),
      showPromoBanners: v.boolean(),
      showItemImages: v.boolean(),
      // Guest extras the cafe has: variants & add-ons, notes per dish,
      // call waiter / ask for bill, and ratings.
      itemOptions: v.boolean(),
      itemNotes: v.boolean(),
      serviceCalls: v.boolean(),
      feedback: v.boolean(),
      // Tax details for the guest's receipt (CGST/SGST split), only when
      // the cafe has GST on.
      gstEnabled: v.optional(v.boolean()),
      gstPercentage: v.optional(v.number()),
      gstNumber: v.optional(v.string()),
      sacCode: v.optional(v.string()),
      // The cafe is switched off: the QR page shows only a notice.
      suspended: v.boolean(),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const r = await ctx.db.get(args.id);
    if (!r) return null;
    if (r.suspended) {
      // Only the name, for the "not available" notice.
      return {
        _id: r._id,
        name: r.name,
        address: "",
        currency: r.currency,
        canOrder: false,
        showPromoBanners: false,
        showItemImages: false,
        itemOptions: false,
        itemNotes: false,
        serviceCalls: false,
        feedback: false,
        suspended: true,
      };
    }
    const features = featuresOf(r);
    const gstOn = hasFeature(features, "gst") && !!r.gstEnabled;
    return {
      suspended: false,
      ...(gstOn && {
        gstEnabled: true,
        gstPercentage: r.gstPercentage,
        gstNumber: r.gstNumber,
        sacCode: r.sacCode,
      }),
      itemOptions: hasFeature(features, "itemOptions"),
      itemNotes: hasFeature(features, "itemNotes"),
      serviceCalls: hasFeature(features, "serviceCalls"),
      feedback: hasFeature(features, "feedback"),
      _id: r._id,
      name: r.name,
      address: r.address,
      phone: r.phone,
      currency: r.currency,
      logoUrl: await logoUrlOf(ctx, r.logoStorageId),
      themeColor: r.themeColor,
      canOrder: hasFeature(featuresOf(r), "orders"),
      showPromoBanners: hasFeature(featuresOf(r), "promoBanners"),
      showItemImages: hasFeature(featuresOf(r), "foodPhotos"),
    };
  },
});

// Switch a cafe off or back on (Super Admin only). While suspended, owners
// and staff cannot use Taalbe for it and the QR menu takes no orders;
// nothing is deleted.
export const setSuspended = mutation({
  args: { id: v.id("restaurants"), suspended: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);
    const r = await ctx.db.get(args.id);
    if (!r) throw new Error("Restaurant not found");
    await ctx.db.patch(args.id, {
      suspended: args.suspended || undefined,
      suspendedAt: args.suspended ? Date.now() : undefined,
    });
    return null;
  },
});

// Tells a member of a suspended cafe why they cannot open it. Null when the
// cafe is not suspended or the caller never worked there.
export const suspensionNotice = query({
  args: { id: v.id("restaurants") },
  returns: v.union(v.object({ name: v.string() }), v.null()),
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user?.email) return null;
    const r = await ctx.db.get(args.id);
    if (!r?.suspended) return null;
    const role = await getAccessRole(ctx, user.email, args.id, true);
    return role ? { name: r.name } : null;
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
    features: v.optional(v.array(featureKeyValidator)),
    dashboardWidgets: v.optional(v.array(dashboardWidgetValidator)),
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
    if (updates.ownerEmail !== undefined) {
      const ownerEmail = updates.ownerEmail.trim().toLowerCase();
      // The owner's username belongs to the old owner's account.
      const current = await ctx.db.get(id);
      if (current && current.ownerEmail !== ownerEmail) updateData.ownerUsername = undefined;
      updateData.ownerEmail = ownerEmail;
    }
    if (updates.ownerName !== undefined) updateData.ownerName = updates.ownerName.trim();
    if (updates.themeColor !== undefined) updateData.themeColor = updates.themeColor;
    if (updates.features !== undefined) updateData.features = withRequirements(updates.features);
    if (updates.dashboardWidgets !== undefined) {
      updateData.dashboardWidgets = normalizeDashboardWidgets(updates.dashboardWidgets);
    }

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
    // SAC code for restaurant service on GST bills (default 996331).
    sacCode: v.optional(v.string()),
    fssaiNumber: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "settings");

    const { restaurantId, gstEnabled, gstPercentage, gstNumber, sacCode, fssaiNumber, ...updates } = args;
    const fssai = fssaiNumber !== undefined ? normalizeFssai(fssaiNumber) : undefined;
    if (fssai !== undefined && !FSSAI_PATTERN.test(fssai)) throw new ConvexError(FSSAI_MESSAGE);
    if (gstPercentage !== undefined && (!Number.isFinite(gstPercentage) || gstPercentage < 0 || gstPercentage > 28)) {
      throw new ConvexError("GST rate must be between 0 and 28%");
    }
    const sac = sacCode?.replace(/\s+/g, "");
    if (sac && !/^\d{4,8}$/.test(sac)) throw new ConvexError("SAC code should be 4 to 8 digits");
    // GST settings belong to the GST feature; without it they are left as
    // stored so nothing is lost if the cafe moves back.
    const gstUpdates = hasFeature(features, "gst")
      ? { gstEnabled, gstPercentage, gstNumber, ...(sacCode !== undefined ? { sacCode: sac || undefined } : {}) }
      : {};
    await ctx.db.patch(restaurantId, {
      ...updates,
      ...gstUpdates,
      ...(fssai !== undefined ? { fssaiNumber: fssai } : {}),
    });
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

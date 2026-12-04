import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { Doc } from "../_generated/dataModel";
import {
  getUser,
  getShopAccess,
  isSuperAdmin,
  requireCapability,
  requireCanManageRole,
  requireShopMember,
} from "./permissions";
import { normalizeStaffRole } from "../lib/roles";
import { featureKeyValidator } from "../lib/features";
import { isPlaceholderEmail, placeholderEmail } from "../lib/logins";

export const shopRoleValidator = v.union(
  v.literal("manager"),
  v.literal("cashier"),
  v.literal("waiter"),
  v.literal("kitchen"),
  v.literal("cleaner")
);

export const accessRoleValidator = v.union(
  v.literal("super_admin"),
  v.literal("owner"),
  shopRoleValidator
);

const staffMemberValidator = v.object({
  _id: v.id("staff"),
  _creationTime: v.number(),
  email: v.string(),
  restaurantId: v.id("restaurants"),
  role: shopRoleValidator,
  name: v.string(),
  isActive: v.optional(v.boolean()),
  username: v.optional(v.string()),
});

function toStaffMember(s: Doc<"staff">) {
  return {
    _id: s._id,
    _creationTime: s._creationTime,
    email: s.email,
    restaurantId: s.restaurantId,
    role: normalizeStaffRole(s.role, s.subrole),
    name: s.name,
    isActive: s.isActive,
    username: s.username,
  };
}

// The caller's role in this restaurant, or null if they have no access.
export const myRole = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.union(v.object({ role: accessRoleValidator, features: v.array(featureKeyValidator) }), v.null()),
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user?.email) return null;
    return await getShopAccess(ctx, user.email, args.restaurantId);
  },
});

export const add = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    // Optional: staff who only sign in with a username get a placeholder.
    email: v.optional(v.string()),
    name: v.string(),
    role: shopRoleValidator,
    isActive: v.optional(v.boolean()),
  },
  returns: v.id("staff"),
  handler: async (ctx, args) => {
    await requireCanManageRole(ctx, args.restaurantId, args.role);
    // Sign-up lowercases emails, so store them the same way.
    const email = args.email?.trim().toLowerCase() || null;

    if (email) {
      if (isPlaceholderEmail(email)) throw new Error("Enter a real email address");
      // Staff logins can be given a password by the shop (functions/logins.ts),
      // so an address that already holds higher access must never become a
      // staff row: a super admin or the owner of any shop.
      if (isSuperAdmin(email)) throw new Error("This email cannot be added as staff");
      const ownsShop = await ctx.db
        .query("restaurants")
        .withIndex("by_owner", (q) => q.eq("ownerEmail", email))
        .first();
      if (ownsShop) throw new Error("This email belongs to a cafe owner and cannot be added as staff");
      const existing = await ctx.db
        .query("staff")
        .withIndex("by_email", (q) => q.eq("email", email))
        .filter((q) => q.eq(q.field("restaurantId"), args.restaurantId))
        .first();
      if (existing) {
        throw new Error("Staff already exists in this restaurant");
      }
    }

    const staffId = await ctx.db.insert("staff", {
      email: email ?? "",
      name: args.name.trim(),
      restaurantId: args.restaurantId,
      role: args.role,
      isActive: args.isActive ?? true,
    });
    if (!email) await ctx.db.patch(staffId, { email: placeholderEmail(staffId) });
    return staffId;
  },
});

export const remove = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    staffId: v.id("staff"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const staff = await ctx.db.get(args.staffId);
    if (!staff || staff.restaurantId !== args.restaurantId) {
      throw new Error("Staff not found");
    }
    await requireCanManageRole(ctx, args.restaurantId, normalizeStaffRole(staff.role, staff.subrole));
    await ctx.db.delete(args.staffId);
    return null;
  },
});

export const list = query({
  args: {
    restaurantId: v.id("restaurants"),
    role: v.optional(shopRoleValidator),
  },
  returns: v.array(staffMemberValidator),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "staff");
    const staff = await ctx.db
      .query("staff")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();

    const members = staff.map(toStaffMember);
    return args.role ? members.filter((m) => m.role === args.role) : members;
  },
});

export const update = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    staffId: v.id("staff"),
    name: v.string(),
    role: shopRoleValidator,
    isActive: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const staff = await ctx.db.get(args.staffId);
    if (!staff || staff.restaurantId !== args.restaurantId) {
      throw new Error("Staff not found");
    }

    // Must be allowed to manage both the current and the new role,
    // so a manager can neither edit a manager nor promote someone to manager.
    await requireCanManageRole(ctx, args.restaurantId, normalizeStaffRole(staff.role, staff.subrole));
    await requireCanManageRole(ctx, args.restaurantId, args.role);

    await ctx.db.patch(args.staffId, {
      name: args.name,
      role: args.role,
      subrole: undefined,
      isActive: args.isActive,
    });
    return null;
  },
});

export const count = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.number(),
  handler: async (ctx, args) => {
    await requireShopMember(ctx, args.restaurantId);
    const staff = await ctx.db
      .query("staff")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();
    return staff.length;
  },
});

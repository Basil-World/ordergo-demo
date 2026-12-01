import { QueryCtx } from "../_generated/server";
import { authComponent } from "../auth";
import { Id } from "../_generated/dataModel";
import { SUPER_ADMINS } from "../../super-admin";
import {
  AccessRole,
  Capability,
  ShopRole,
  can,
  canManageRole,
  normalizeStaffRole,
} from "../lib/roles";

export async function getUser(ctx: QueryCtx) {
  try {
    return await authComponent.getAuthUser(ctx);
  } catch (error) {
    return null;
  }
}

export function isSuperAdmin(email: string | undefined | null) {
  if (!email) return false;
  return SUPER_ADMINS.includes(email);
}

// Active staff row for this email in this shop, if any.
export async function getStaffRecord(ctx: QueryCtx, email: string, restaurantId: Id<"restaurants">) {
  const staff = await ctx.db
    .query("staff")
    .withIndex("by_email", (q) => q.eq("email", email))
    .filter((q) => q.eq(q.field("restaurantId"), restaurantId))
    .first();
  if (!staff || staff.isActive === false) return null;
  return staff;
}

// Resolves the caller's role in a shop: super_admin > owner > staff role.
export async function getAccessRole(
  ctx: QueryCtx,
  email: string,
  restaurantId: Id<"restaurants">
): Promise<AccessRole | null> {
  if (isSuperAdmin(email)) return "super_admin";

  const restaurant = await ctx.db.get(restaurantId);
  if (!restaurant) return null;
  if (restaurant.ownerEmail && restaurant.ownerEmail === email) return "owner";

  const staff = await getStaffRecord(ctx, email, restaurantId);
  if (!staff) return null;
  return normalizeStaffRole(staff.role, staff.subrole);
}

export async function getAccess(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const user = await getUser(ctx);
  if (!user?.email) return null;
  const role = await getAccessRole(ctx, user.email, restaurantId);
  if (!role) return null;
  return { user, role };
}

// Any member of the shop (owner, manager or staff).
export async function requireShopMember(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const user = await getUser(ctx);
  if (!user) throw new Error("Unauthorized");
  const role = await getAccessRole(ctx, user.email, restaurantId);
  if (!role) throw new Error("Permission denied: not a member of this restaurant");
  return { user, role };
}

// Caller must hold at least one of the given capabilities in the shop.
export async function requireCapability(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  ...capabilities: Capability[]
) {
  const access = await requireShopMember(ctx, restaurantId);
  if (!capabilities.some((c) => can(access.role, c))) {
    throw new Error("Permission denied: your role cannot do this");
  }
  return access;
}

// Caller may add, edit or remove staff with the given role.
export async function requireCanManageRole(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  target: ShopRole
) {
  const access = await requireCapability(ctx, restaurantId, "staff");
  if (!canManageRole(access.role, target)) {
    throw new Error("Permission denied: only the owner can manage managers");
  }
  return access;
}

export async function requireSuperAdmin(ctx: QueryCtx) {
  const user = await getUser(ctx);
  if (!user) throw new Error("Unauthorized");

  const email = user.email;
  if (!isSuperAdmin(email)) {
    throw new Error("Permission denied: Super admin access required");
  }
  return user;
}

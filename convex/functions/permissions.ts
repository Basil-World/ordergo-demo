import { QueryCtx } from "../_generated/server";
import { authComponent } from "../auth";
import { Id } from "../_generated/dataModel";
import { isSuperAdminEmail } from "../../super-admin";
import { isDemoEmail } from "../lib/demoAccounts";
import { isDemoMode } from "../lib/demoMode";
import {
  AccessRole,
  Capability,
  ShopRole,
  can,
  canManageRole,
  normalizeStaffRole,
} from "../lib/roles";
import { canInShop, canManageRoleInShop, planAllowsRole, planOf, type Plan } from "../lib/plans";

// The signed-in user, or null. Demo accounts count as signed out unless the
// deployment is in demo mode, so their public password grants nothing.
export async function getUser(ctx: QueryCtx) {
  try {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (isDemoEmail(user?.email) && !isDemoMode()) return null;
    return user;
  } catch (error) {
    return null;
  }
}

export function isSuperAdmin(email: string | undefined | null) {
  return isSuperAdminEmail(email, isDemoMode());
}

// Whether this email may create an account: a super admin, a shop owner or
// an active staff member of some shop. Demo emails only in demo mode.
export async function isInvitedEmail(ctx: QueryCtx, rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  if (isDemoEmail(email)) return isDemoMode();
  if (isSuperAdmin(email)) return true;

  const candidates = [...new Set([email, rawEmail.trim()])];
  for (const candidate of candidates) {
    const owned = await ctx.db
      .query("restaurants")
      .withIndex("by_owner", (q) => q.eq("ownerEmail", candidate))
      .first();
    if (owned) return true;

    const staff = await ctx.db
      .query("staff")
      .withIndex("by_email", (q) => q.eq("email", candidate))
      .collect();
    if (staff.some((s) => s.isActive !== false)) return true;
  }
  return false;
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

// Resolves the caller's role in a shop (super_admin > owner > staff role)
// together with the shop's plan. Staff whose role the plan does not include
// (e.g. a waiter at a menu-only cafe) get no access.
export async function getShopAccess(
  ctx: QueryCtx,
  email: string,
  restaurantId: Id<"restaurants">
): Promise<{ role: AccessRole; plan: Plan } | null> {
  const restaurant = await ctx.db.get(restaurantId);
  if (!restaurant) return null;
  const plan = planOf(restaurant);
  if (isSuperAdmin(email)) return { role: "super_admin", plan };
  if (restaurant.ownerEmail && restaurant.ownerEmail === email) return { role: "owner", plan };

  const staff = await getStaffRecord(ctx, email, restaurantId);
  if (!staff) return null;
  const role = normalizeStaffRole(staff.role, staff.subrole);
  if (!planAllowsRole(plan, role)) return null;
  return { role, plan };
}

export async function getAccessRole(
  ctx: QueryCtx,
  email: string,
  restaurantId: Id<"restaurants">
): Promise<AccessRole | null> {
  return (await getShopAccess(ctx, email, restaurantId))?.role ?? null;
}

export async function getAccess(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const user = await getUser(ctx);
  if (!user?.email) return null;
  const access = await getShopAccess(ctx, user.email, restaurantId);
  if (!access) return null;
  return { user, ...access };
}

// Any member of the shop (owner, manager or staff).
export async function requireShopMember(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const user = await getUser(ctx);
  if (!user) throw new Error("Unauthorized");
  const access = await getShopAccess(ctx, user.email, restaurantId);
  if (!access) throw new Error("Permission denied: not a member of this restaurant");
  return { user, ...access };
}

// Caller must hold at least one of the given capabilities in the shop, and
// the shop's plan must include it.
export async function requireCapability(
  ctx: QueryCtx,
  restaurantId: Id<"restaurants">,
  ...capabilities: Capability[]
) {
  const access = await requireShopMember(ctx, restaurantId);
  if (capabilities.some((c) => canInShop(access.role, access.plan, c))) return access;
  if (capabilities.some((c) => can(access.role, c))) {
    throw new Error("This feature is not part of this cafe's plan");
  }
  throw new Error("Permission denied: your role cannot do this");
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
  if (!canManageRoleInShop(access.role, access.plan, target)) {
    throw new Error("This cafe's plan does not include that staff role");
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

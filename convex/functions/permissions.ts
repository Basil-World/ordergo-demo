import { QueryCtx } from "../_generated/server";
import { authComponent } from "../auth";
import { Doc, Id } from "../_generated/dataModel";
import { SUPER_ADMINS } from "../../super-admin";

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

export async function getStaffRole(ctx: QueryCtx, email: string, restaurantId: Id<"restaurants">) {
  if (isSuperAdmin(email)) return { role: "admin" as const, subrole: null };

  const staff = await ctx.db
    .query("staff")
    .withIndex("by_email", (q) => q.eq("email", email))
    .filter((q) => q.eq(q.field("restaurantId"), restaurantId))
    .first();

  if (!staff) return null;
  return { role: staff.role, subrole: staff.subrole ?? null };
}

export async function requireAdmin(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const user = await getUser(ctx);
  if (!user) throw new Error("Unauthorized");

  const email = user.email;
  if (isSuperAdmin(email)) return user;

  const staff = await ctx.db
    .query("staff")
    .withIndex("by_email", (q) => q.eq("email", email))
    .filter((q) => q.eq(q.field("restaurantId"), restaurantId))
    .first();

  if (staff?.role !== "admin") {
    throw new Error("Permission denied: Admin access required");
  }
  return user;
}

export async function requireStaff(ctx: QueryCtx, restaurantId: Id<"restaurants">) {
  const user = await getUser(ctx);
  if (!user) throw new Error("Unauthorized");

  const email = user.email;
  if (isSuperAdmin(email)) return user;

  const staff = await ctx.db
    .query("staff")
    .withIndex("by_email", (q) => q.eq("email", email))
    .filter((q) => q.eq(q.field("restaurantId"), restaurantId))
    .first();

  if (!staff) {
    throw new Error("Permission denied: Staff access required");
  }
  return user;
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

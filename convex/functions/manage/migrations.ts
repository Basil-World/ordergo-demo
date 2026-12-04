import { v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { normalizeStaffRole } from "../../lib/roles";
import { featuresOf } from "../../lib/features";

// One-time migration to the owner/manager role hierarchy:
//   admin              -> manager
//   staff + subrole    -> that subrole (waiter | kitchen | cashier)
//   staff, no subrole  -> waiter
// Owners are not inferred; assign them per shop from the /manage page.
//
// Run once per deployment:
//   npx convex run functions/manage/migrations:migrateStaffRoles
export const migrateStaffRoles = internalMutation({
  args: {},
  returns: v.object({ updated: v.number(), total: v.number() }),
  handler: async (ctx) => {
    const staff = await ctx.db.query("staff").collect();
    let updated = 0;
    for (const s of staff) {
      if (s.role !== "admin" && s.role !== "staff" && s.subrole === undefined) continue;
      await ctx.db.patch(s._id, {
        role: normalizeStaffRole(s.role, s.subrole),
        subrole: undefined,
      });
      updated++;
    }
    return { updated, total: staff.length };
  },
});

// Run with: npx convex run functions/manage/migrations:migrateToFeatures
// Saves each cafe's features from its old plan and banner/photo options
// (see featuresOf). Cafes that already have features are left alone.
export const migrateToFeatures = internalMutation({
  args: {},
  returns: v.object({ migrated: v.number(), alreadyDone: v.number() }),
  handler: async (ctx) => {
    let migrated = 0;
    let alreadyDone = 0;
    for (const restaurant of await ctx.db.query("restaurants").collect()) {
      if (restaurant.features) {
        alreadyDone++;
        continue;
      }
      await ctx.db.patch(restaurant._id, { features: featuresOf(restaurant) });
      migrated++;
    }
    return { migrated, alreadyDone };
  },
});

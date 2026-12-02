import { internalAction, internalMutation } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { v } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import { createAuth } from "../../auth";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, DEMO_SHOP_NAME } from "../../lib/demoAccounts";
import { SHOP_ROLES, type ShopRole } from "../../lib/roles";

const ownerAccount = DEMO_ACCOUNTS.find((a) => a.role === "owner")!;

const DEMO_MENU = [
  {
    name: "Starters",
    items: [
      { name: "Paneer Tikka", description: "Grilled cottage cheese with spices", price: 320, type: "veg" as const },
      { name: "Chicken 65", description: "Spicy fried chicken bites", price: 380, type: "non-veg" as const },
    ],
  },
  {
    name: "Main Course",
    items: [
      { name: "Butter Chicken", description: "Creamy tomato curry with chicken", price: 450, type: "non-veg" as const },
      { name: "Dal Makhani", description: "Slow-cooked black lentils", price: 280, type: "veg" as const },
    ],
  },
  {
    name: "Beverages",
    items: [
      { name: "Mango Lassi", description: "Sweet yogurt drink with mango", price: 80, type: "veg" as const },
      { name: "Masala Chai", description: "Spiced Indian tea", price: 40, type: "veg" as const },
    ],
  },
];

// Creates the demo shop (owned by the demo owner) with a small menu and
// tables, and makes sure each demo staff account has an active staff row.
// Safe to run more than once.
export const ensureDemoShop = internalMutation({
  args: {},
  returns: v.id("restaurants"),
  handler: async (ctx) => {
    let restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_owner", (q) => q.eq("ownerEmail", ownerAccount.email))
      .first();

    if (!restaurant) {
      const restaurantId = await ctx.db.insert("restaurants", {
        name: DEMO_SHOP_NAME,
        address: "Kottayam, Kerala, India",
        phone: "+91-00-00000000",
        currency: "INR",
        ownerEmail: ownerAccount.email,
        ownerName: ownerAccount.name,
      });

      for (const [index, category] of DEMO_MENU.entries()) {
        const categoryId = await ctx.db.insert("menuCategories", {
          name: category.name,
          restaurantId,
          order: index + 1,
        });
        for (const item of category.items) {
          await ctx.db.insert("menuItems", {
            ...item,
            categoryId,
            restaurantId,
            isAvailable: true,
          });
        }
      }

      for (let n = 1; n <= 6; n++) {
        await ctx.db.insert("tables", {
          number: n,
          label: `Table ${n}`,
          restaurantId,
          status: "active",
          cleaningStatus: "clean",
        });
      }

      restaurant = (await ctx.db.get(restaurantId))!;
    }

    const restaurantId = restaurant._id;
    for (const account of DEMO_ACCOUNTS) {
      if (!(SHOP_ROLES as readonly string[]).includes(account.role)) continue;
      const role = account.role as ShopRole;
      const existing = await ctx.db
        .query("staff")
        .withIndex("by_email", (q) => q.eq("email", account.email))
        .filter((q) => q.eq(q.field("restaurantId"), restaurantId))
        .first();
      if (existing) {
        await ctx.db.patch(existing._id, { role, name: account.name, isActive: true, subrole: undefined });
      } else {
        await ctx.db.insert("staff", {
          email: account.email,
          name: account.name,
          restaurantId,
          role,
          isActive: true,
        });
      }
    }

    return restaurantId;
  },
});

// Run with: npx convex run functions/manage/demo:seedDemoAccounts
// Creates the demo shop and one email/password login per role.
export const seedDemoAccounts = internalAction({
  args: {},
  returns: v.object({
    restaurantId: v.id("restaurants"),
    created: v.array(v.string()),
    alreadyExisted: v.array(v.string()),
  }),
  handler: async (
    ctx
  ): Promise<{ restaurantId: Id<"restaurants">; created: string[]; alreadyExisted: string[] }> => {
    const restaurantId: Id<"restaurants"> = await ctx.runMutation(
      internal.functions.manage.demo.ensureDemoShop,
      {}
    );

    const auth = createAuth(ctx);
    const created: string[] = [];
    const alreadyExisted: string[] = [];
    for (const account of DEMO_ACCOUNTS) {
      try {
        await auth.api.signUpEmail({
          body: { email: account.email, password: DEMO_PASSWORD, name: account.name },
        });
        created.push(account.email);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/exist/i.test(message)) {
          alreadyExisted.push(account.email);
        } else {
          throw new Error(`Could not create ${account.email}: ${message}`);
        }
      }
    }

    return { restaurantId, created, alreadyExisted };
  },
});

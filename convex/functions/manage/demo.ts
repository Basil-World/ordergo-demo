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

const DEMO_ORDER_TAG = "Demo guest";
const MIN = 60 * 1000;

// One order per stage so every staff panel has something to show.
// `table` is the table number; table 1 is left free for hand-made test orders.
const DEMO_ORDERS = [
  { table: 2, status: "pending", ago: 2, items: [["Paneer Tikka", 1], ["Masala Chai", 2]] },
  { table: 3, status: "preparing", ago: 9, items: [["Butter Chicken", 2], ["Mango Lassi", 2]] },
  { table: 4, status: "preparing", ago: 4, items: [["Dal Makhani", 1], ["Chicken 65", 1]] },
  { table: 5, status: "ready", ago: 16, items: [["Chicken 65", 2], ["Masala Chai", 1]] },
  { table: 6, status: "served", ago: 28, items: [["Butter Chicken", 1], ["Dal Makhani", 1], ["Mango Lassi", 1]] },
  { table: 2, status: "completed", ago: 55, items: [["Paneer Tikka", 2], ["Mango Lassi", 2]] },
  { table: 3, status: "paid", ago: 90, items: [["Butter Chicken", 1], ["Masala Chai", 2]] },
  { table: 4, status: "cancelled", ago: 120, items: [["Chicken 65", 1]] },
] as const;

type DemoOrderStatus = (typeof DEMO_ORDERS)[number]["status"];

// Stage timestamps a real order would have picked up on its way to `status`.
function stageTimes(status: DemoOrderStatus, createdAt: number) {
  const reached = (s: DemoOrderStatus[]) => s.includes(status);
  return {
    ...(reached(["preparing", "ready", "served", "completed", "paid"]) && {
      startedAt: createdAt + 1 * MIN,
      preparingAt: createdAt + 1 * MIN,
    }),
    ...(reached(["ready", "served", "completed", "paid"]) && { readyAt: createdAt + 12 * MIN }),
    ...(reached(["served", "completed", "paid"]) && { servedAt: createdAt + 15 * MIN }),
    ...(reached(["completed", "paid"]) && { completedAt: createdAt + 40 * MIN }),
    ...(status === "paid" && { paidAt: createdAt + 45 * MIN }),
  };
}

// Run with: npx convex run functions/manage/demo:seedDemoOrders
// Adds sample orders to the demo shop. Skips if they are already there.
export const seedDemoOrders = internalMutation({
  args: {},
  returns: v.object({ created: v.number(), skipped: v.boolean() }),
  handler: async (ctx) => {
    const restaurant = await ctx.db
      .query("restaurants")
      .withIndex("by_owner", (q) => q.eq("ownerEmail", ownerAccount.email))
      .first();
    if (!restaurant) throw new Error("Demo shop not found: run seedDemoAccounts first");
    const restaurantId = restaurant._id;

    const existing = await ctx.db
      .query("orders")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
      .collect();
    if (existing.some((o) => o.customerName?.startsWith(DEMO_ORDER_TAG))) {
      return { created: 0, skipped: true };
    }

    const tables = await ctx.db
      .query("tables")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
      .collect();
    const menu = await ctx.db
      .query("menuItems")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
      .collect();

    // Order numbers continue from today's count, like orders.create does.
    const startOfDay = new Date().setHours(0, 0, 0, 0);
    let orderNumber = existing.filter((o) => o.createdAt >= startOfDay).length;
    const now = Date.now();
    let created = 0;

    // Oldest first so order numbers rise with time.
    for (const [index, demo] of [...DEMO_ORDERS].sort((a, b) => b.ago - a.ago).entries()) {
      const table = tables.find((t) => t.number === demo.table);
      if (!table) continue;

      const items = demo.items.map(([name, quantity]) => {
        const menuItem = menu.find((m) => m.name === name);
        if (!menuItem) throw new Error(`Demo menu item missing: ${name}`);
        return { itemId: menuItem._id, name, price: menuItem.price, quantity };
      });
      const createdAt = now - demo.ago * MIN;

      await ctx.db.insert("orders", {
        restaurantId,
        tableId: table._id,
        status: demo.status,
        items: JSON.stringify(items),
        totalAmount: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
        customerName: `${DEMO_ORDER_TAG} ${index + 1}`,
        createdAt,
        orderNumber: createdAt >= startOfDay ? ++orderNumber : undefined,
        ...stageTimes(demo.status, createdAt),
      });
      created++;

      // Same rule as the app: a paid order leaves the table to clean.
      if (demo.status === "paid") {
        await ctx.db.patch(table._id, { cleaningStatus: "needs_cleaning", cleaningUpdatedAt: now });
      }
    }

    return { created, skipped: false };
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

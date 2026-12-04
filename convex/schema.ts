import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { orderPaymentFields } from "./lib/payments";
import { featureKeyValidator } from "./lib/features";
import { dashboardWidgetValidator } from "./lib/dashboardWidgets";

export default defineSchema({
  restaurants: defineTable({
    name: v.string(),
    address: v.string(),
    phone: v.optional(v.string()),
    currency: v.string(), // e.g., "INR", "USD"
    logoStorageId: v.optional(v.id("_storage")),
    gstEnabled: v.optional(v.boolean()),
    gstPercentage: v.optional(v.number()),
    gstNumber: v.optional(v.string()),
    ownerEmail: v.optional(v.string()),
    ownerName: v.optional(v.string()),
    // Owner's sign-in username, set by a super admin (functions/logins.ts).
    ownerUsername: v.optional(v.string()),
    themeColor: v.optional(v.string()),
    // IANA zone used for "today" (order numbers, daily totals). Defaults to
    // DEFAULT_TIME_ZONE in convex/lib/time.ts when unset.
    timeZone: v.optional(v.string()),
    // Features the super admin switched on for this cafe (convex/lib/features.ts).
    features: v.optional(v.array(featureKeyValidator)),
    // Cards on the owner's Home dashboard (convex/lib/dashboardWidgets.ts).
    // Unset = DEFAULT_DASHBOARD_WIDGETS.
    dashboardWidgets: v.optional(v.array(dashboardWidgetValidator)),
    // Older settings, replaced by `features`. Read only for cafes whose
    // features have not been saved yet (see featuresOf); never written.
    plan: v.optional(v.union(v.literal("menu"), v.literal("billing"), v.literal("gst"))),
    showPromoBanners: v.optional(v.boolean()),
    showItemImages: v.optional(v.boolean()),
    // Switched off by a super admin (e.g. unpaid): owners and staff lose
    // access and the QR menu stops taking orders. Data is kept.
    suspended: v.optional(v.boolean()),
    suspendedAt: v.optional(v.number()),
    // Set when the owner upgraded themselves from Settings: the features
    // before the upgrade, so they can switch back (functions/plans.ts).
    previousFeatures: v.optional(v.array(featureKeyValidator)),
    planChangedAt: v.optional(v.number()),
  }).index("by_owner", ["ownerEmail"]),

  // Monthly prices for cafe features, edited by super admins. One document;
  // until it exists DEFAULT_PRICING in convex/lib/features.ts applies.
  pricing: defineTable({
    currency: v.string(),
    basePrice: v.number(),
    featurePrices: v.record(v.string(), v.number()),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }),

  staff: defineTable({
    email: v.string(),
    restaurantId: v.id("restaurants"),
    role: v.union(
      v.literal("manager"),
      v.literal("cashier"),
      v.literal("waiter"),
      v.literal("kitchen"),
      v.literal("cleaner"),
      // Legacy values, rewritten by functions/manage/migrations:migrateStaffRoles
      v.literal("admin"),
      v.literal("staff")
    ),
    // Legacy: only set on pre-migration "staff" rows
    subrole: v.optional(v.union(v.literal("waiter"), v.literal("kitchen"), v.literal("cashier"))),
    name: v.string(),
    isActive: v.optional(v.boolean()),
    // Username for signing in with username + password, set by the owner or
    // a manager (functions/logins.ts). Copy of the Better Auth user's username.
    username: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_restaurant", ["restaurantId"]),

  menuCategories: defineTable({
    name: v.string(),
    restaurantId: v.id("restaurants"),
    order: v.number(),
  }).index("by_restaurant", ["restaurantId"]),

  menuItems: defineTable({
    name: v.string(),
    description: v.string(),
    price: v.number(),
    categoryId: v.id("menuCategories"),
    restaurantId: v.id("restaurants"),
    imageUrl: v.optional(v.string()), // Legacy URL support
    imageStorageId: v.optional(v.id("_storage")),
    isAvailable: v.boolean(),
    type: v.union(v.literal("veg"), v.literal("non-veg")),
  })
    .index("by_restaurant", ["restaurantId"])
    .index("by_category", ["categoryId"]),

  tables: defineTable({
    number: v.number(),
    label: v.string(),
    restaurantId: v.id("restaurants"),
    status: v.union(v.literal("active"), v.literal("inactive")),
    cleaningStatus: v.optional(v.union(v.literal("clean"), v.literal("needs_cleaning"))),
    cleaningUpdatedAt: v.optional(v.number()),
  }).index("by_restaurant", ["restaurantId"]),

  orders: defineTable({
    restaurantId: v.id("restaurants"),
    tableId: v.id("tables"),
    status: v.union(
      v.literal("pending"),
      v.literal("preparing"),
      v.literal("ready"),
      v.literal("served"),
      v.literal("paid"),
      v.literal("completed"),
      v.literal("cancelled")
    ),
    items: v.string(),
    totalAmount: v.number(),
    customerName: v.optional(v.string()),
    createdAt: v.number(),
    startedAt: v.optional(v.number()),
    preparingAt: v.optional(v.number()),
    readyAt: v.optional(v.number()),
    servedAt: v.optional(v.number()),
    paidAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    ...orderPaymentFields,
    offerId: v.optional(v.id("offers")),
    offerTitle: v.optional(v.string()),
    offerDiscount: v.optional(v.number()),
    orderNumber: v.optional(v.number()),
  })
    .index("by_restaurant", ["restaurantId"])
    .index("by_table", ["tableId"])
    .index("by_restaurant_created", ["restaurantId", "createdAt"])
    // Bounded reads by status; see convex/lib/orderQueries.ts.
    .index("by_restaurant_status_created", ["restaurantId", "status", "createdAt"])
    .index("by_restaurant_status_paid", ["restaurantId", "status", "paidAt"])
    .index("by_restaurant_bill", ["restaurantId", "billNumber"]),

  // Last order number used per shop per local day; orders are numbered
  // 1, 2, 3, ... each day. One document per shop per day.
  orderCounters: defineTable({
    restaurantId: v.id("restaurants"),
    day: v.string(), // "YYYY-MM-DD" in the shop's time zone
    lastOrderNumber: v.number(),
  }).index("by_restaurant_day", ["restaurantId", "day"]),

  // Last bill number used per shop; bills are numbered 1, 2, 3, ... at payment.
  billCounters: defineTable({
    restaurantId: v.id("restaurants"),
    lastBillNumber: v.number(),
  }).index("by_restaurant", ["restaurantId"]),

  expenses: defineTable({
    restaurantId: v.id("restaurants"),
    title: v.string(),
    amount: v.number(),
    category: v.optional(v.string()),
    createdAt: v.number(),
    createdBy: v.optional(v.string()),
  }).index("by_restaurant_created", ["restaurantId", "createdAt"]),

  offers: defineTable({
    restaurantId: v.id("restaurants"),
    kind: v.union(v.literal("offer"), v.literal("combo")),
    title: v.string(),
    description: v.optional(v.string()),
    badgeText: v.optional(v.string()),
    items: v.optional(
      v.array(
        v.object({
          itemId: v.id("menuItems"),
          quantity: v.number(),
        })
      )
    ),
    comboPrice: v.optional(v.number()),
    discountType: v.optional(
      v.union(v.literal("none"), v.literal("percent"), v.literal("fixed"))
    ),
    discountValue: v.optional(v.number()),
    minOrderAmount: v.optional(v.number()),
    imageUrl: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    isActive: v.boolean(),
    createdAt: v.number(),
  }).index("by_restaurant", ["restaurantId"]),
});

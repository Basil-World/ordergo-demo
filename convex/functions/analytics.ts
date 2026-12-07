import { v } from "convex/values";
import { query } from "../_generated/server";
import { requireCapability } from "./permissions";

type OrderItem = {
  itemId: string;
  quantity: number;
  name: string;
  price: number;
  // Dish name without its variant/add-ons (customised lines only).
  baseName?: string;
  // An add-on ordered without its dish: revenue, but not a dish sold.
  addonOnly?: boolean;
};

// Get analytics data for a restaurant - optimized with single-pass aggregation
export const getAnalytics = query({
  args: {
    restaurantId: v.id("restaurants"),
    range: v.union(v.literal("today"), v.literal("week"), v.literal("month")),
  },
  returns: v.object({
    totalRevenue: v.number(),
    revenueChange: v.number(),
    totalOrders: v.number(),
    ordersChange: v.number(),
    averageOrderValue: v.number(),
    averageOrderValueChange: v.number(),
    pendingOrders: v.number(),
    inProgressOrders: v.number(),
    orderStatusCount: v.object({
      pending: v.number(),
      preparing: v.number(),
      ready: v.number(),
      served: v.number(),
      completed: v.number(),
    }),
    revenueTrend: v.array(v.object({ date: v.string(), revenue: v.number(), orders: v.number() })),
    topSellingItems: v.array(v.object({ name: v.string(), quantity: v.number(), revenue: v.number() })),
    peakHours: v.array(v.object({ hour: v.string(), count: v.number(), rank: v.number() })),
  }),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "dashboard");

    // Fetch restaurant to determine timezone based on currency
    const restaurant = await ctx.db.get(args.restaurantId);
    if (!restaurant) {
      throw new Error("Restaurant not found");
    }

    // Determine timezone offset in milliseconds
    // Default to UTC (0)
    // If INR, use IST (+5 hours 30 minutes)
    const timezoneOffsetMs = restaurant.currency === "INR"
      ? (5 * 60 + 30) * 60 * 1000
      : 0;

    const now = Date.now();

    // Calculate "Local" Now by adding the offset
    // This gives us a timestamp that, when treated as UTC, represents the local time
    const localNow = now + timezoneOffsetMs;

    // Get start of today in Local Time
    const localToday = new Date(localNow);
    localToday.setUTCHours(0, 0, 0, 0); // Reset to midnight UTC (which is effectively midnight Local)

    // Convert back to real absolute timestamp
    const startOfTodayUtc = localToday.getTime() - timezoneOffsetMs;

    // Calculate start date based on range
    let startDate: number;
    let days: number;
    switch (args.range) {
      case "today":
        startDate = startOfTodayUtc;
        days = 1;
        break;
      case "week":
        // 7 days ago derived from Local Today
        startDate = startOfTodayUtc - (7 * 24 * 60 * 60 * 1000);
        days = 7;
        break;
      case "month":
        // 30 days ago derived from Local Today
        startDate = startOfTodayUtc - (30 * 24 * 60 * 60 * 1000);
        days = 30;
        break;
    }

    const periodLength = now - startDate;
    const previousStart = startDate - periodLength;

    // Pre-compute date boundaries for trend buckets
    // Timestamps in buckets are REAL ABSOLUTE timestamps
    const buckets: { start: number; end: number; label: string }[] = [];

    if (args.range === "today") {
      // Hourly buckets for today
      // Generate 24 hourly buckets starting from local midnight
      for (let i = 0; i < 24; i++) {
        // Start of hour in Local Time -> Convert to UTC
        const hourStartLocal = new Date(localToday);
        hourStartLocal.setUTCHours(i, 0, 0, 0);
        const hourStartUtc = hourStartLocal.getTime() - timezoneOffsetMs;

        const hourEndUtc = hourStartUtc + (60 * 60 * 1000);

        buckets.push({
          start: hourStartUtc,
          end: hourEndUtc,
          label: `${i.toString().padStart(2, "0")}:00`,
        });
      }
    } else {
      // Daily buckets for week/month
      // Generate buckets going back 'days' from today
      for (let i = days - 1; i >= 0; i--) {
        const dayStartUtc = startOfTodayUtc - (i * 24 * 60 * 60 * 1000);
        const dayEndUtc = dayStartUtc + (24 * 60 * 60 * 1000);

        // Label should reflect the LOCAL date
        const localDate = new Date(dayStartUtc + timezoneOffsetMs);

        buckets.push({
          start: dayStartUtc,
          end: dayEndUtc,
          label: localDate.toUTCString().split(' ').slice(0, 3).join(' '), // e.g. "Mon, 01 Jan"
        });
      }
    }

    // Initialize all aggregation structures
    const bucketRevenue = new Array(buckets.length).fill(0);
    const bucketOrders = new Array(buckets.length).fill(0);
    const itemSales = new Map<string, { name: string; quantity: number; revenue: number }>();
    const hourOrders = new Map<number, number>();
    const orderStatusCount = { pending: 0, preparing: 0, ready: 0, served: 0, completed: 0 };
    let totalRevenue = 0;
    let totalOrders = 0;
    let pendingOrders = 0;
    let inProgressOrders = 0;

    // Fetch current period orders
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_restaurant_created", (q) =>
        q.eq("restaurantId", args.restaurantId).gte("createdAt", startDate)
      )
      .collect();

    // Single pass through orders
    for (const order of orders) {
      totalRevenue += order.totalAmount;
      totalOrders++;

      // Status counts
      if (order.status === "pending") pendingOrders++;
      if (order.status === "preparing") inProgressOrders++;
      if (order.status in orderStatusCount) {
        orderStatusCount[order.status as keyof typeof orderStatusCount]++;
      }

      // Find bucket for revenue trend (binary search would be overkill for <=30 buckets)
      for (let i = 0; i < buckets.length; i++) {
        if (order.createdAt >= buckets[i].start && order.createdAt < buckets[i].end) {
          bucketRevenue[i] += order.totalAmount;
          bucketOrders[i]++;
          break;
        }
      }

      // Peak hours calculated using LOCAL time
      // Shift timestamp to valid local equivalent, then take UTC components
      const localOrderDate = new Date(order.createdAt + timezoneOffsetMs);
      const hour = localOrderDate.getUTCHours();
      hourOrders.set(hour, (hourOrders.get(hour) || 0) + 1);

      // Item sales
      try {
        const items: OrderItem[] = JSON.parse(order.items);
        for (const item of items) {
          const existing = itemSales.get(item.itemId);
          if (existing) {
            existing.quantity += item.addonOnly ? 0 : item.quantity;
            existing.revenue += item.price * item.quantity;
          } else {
            itemSales.set(item.itemId, {
              name: item.baseName ?? item.name,
              quantity: item.addonOnly ? 0 : item.quantity,
              revenue: item.price * item.quantity,
            });
          }
        }
      } catch (e) {
        // Skip malformed items
      }
    }

    // Fetch previous period for comparison
    const previousOrders = await ctx.db
      .query("orders")
      .withIndex("by_restaurant_created", (q) =>
        q
          .eq("restaurantId", args.restaurantId)
          .gte("createdAt", previousStart)
          .lt("createdAt", startDate)
      )
      .collect();

    let previousRevenue = 0;
    let previousOrdersCount = 0;
    for (const order of previousOrders) {
      previousRevenue += order.totalAmount;
      previousOrdersCount++;
    }

    // Calculate changes
    const revenueChange = previousRevenue > 0 ? ((totalRevenue - previousRevenue) / previousRevenue) * 100 : 0;
    const ordersChange = previousOrdersCount > 0 ? ((totalOrders - previousOrdersCount) / previousOrdersCount) * 100 : 0;
    const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const previousAverageOrderValue = previousOrdersCount > 0 ? previousRevenue / previousOrdersCount : 0;
    const averageOrderValueChange = previousAverageOrderValue > 0
      ? ((averageOrderValue - previousAverageOrderValue) / previousAverageOrderValue) * 100
      : 0;

    // Build revenue trend
    const revenueTrend = buckets.map((bucket, i) => ({
      date: bucket.label,
      revenue: bucketRevenue[i],
      orders: bucketOrders[i],
    }));

    // Top selling items
    const topSellingItems = Array.from(itemSales.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Peak hours formatted
    const peakHours = Array.from(hourOrders.entries())
      .map(([hour, count]) => ({
        // Format hour to 12-hour AM/PM format
        hour: `${hour === 0 ? 12 : hour > 12 ? hour - 12 : hour}:00 ${hour < 12 ? "AM" : "PM"}`,
        count,
        rank: 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((item, index) => ({ ...item, rank: index + 1 }));

    return {
      totalRevenue,
      revenueChange,
      totalOrders,
      ordersChange,
      averageOrderValue,
      averageOrderValueChange,
      pendingOrders,
      inProgressOrders,
      orderStatusCount,
      revenueTrend,
      topSellingItems,
      peakHours,
    };
  },
});


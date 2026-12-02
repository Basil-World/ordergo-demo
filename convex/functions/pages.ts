import { v } from "convex/values";
import { query } from "../_generated/server";
import { requireCapability } from "./permissions";
import { tableValidator } from "./tables";

type OrderItem = {
    itemId: string;
    quantity: number;
    name: string;
    price: number;
};

// Consolidated dashboard data query - single fetch for all dashboard needs
export const getDashboardData = query({
    args: {
        restaurantId: v.id("restaurants"),
    },
    returns: v.object({
        today: v.object({
            totalOrders: v.number(),
            ordersChange: v.number(),
            totalRevenue: v.number(),
            revenueChange: v.number(),
            averageOrderValue: v.number(),
            averageOrderValueChange: v.number(),
            pendingOrders: v.number(),
            inProgressOrders: v.number(),
        }),
        week: v.object({
            revenueTrend: v.array(v.object({ date: v.string(), revenue: v.number() })),
            topSellingItems: v.array(v.object({ name: v.string(), quantity: v.number(), revenue: v.number() })),
        }),
    }),
    handler: async (ctx, args) => {
        await requireCapability(ctx, args.restaurantId, "dashboard");
        const now = Date.now();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStart = today.getTime();

        // Week starts 7 days ago
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        const weekStart = weekAgo.getTime();

        // Yesterday for comparisons
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStart = yesterday.getTime();

        // Pre-compute daily buckets for week
        const dailyBuckets: { start: number; end: number; label: string }[] = [];
        for (let i = 6; i >= 0; i--) {
            const dayStart = new Date(today);
            dayStart.setDate(dayStart.getDate() - i);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd = new Date(dayStart);
            dayEnd.setDate(dayEnd.getDate() + 1);
            dailyBuckets.push({
                start: dayStart.getTime(),
                end: dayEnd.getTime(),
                label: dayStart.toLocaleDateString("en", { weekday: "short" }),
            });
        }

        // Single DB fetch for week (includes today)
        const weekOrders = await ctx.db
            .query("orders")
            .withIndex("by_restaurant_created", (q) =>
                q.eq("restaurantId", args.restaurantId).gte("createdAt", weekStart)
            )
            .collect();

        // Fetch yesterday's orders for comparison
        const yesterdayOrders = await ctx.db
            .query("orders")
            .withIndex("by_restaurant_created", (q) =>
                q
                    .eq("restaurantId", args.restaurantId)
                    .gte("createdAt", yesterdayStart)
                    .lt("createdAt", todayStart)
            )
            .collect();

        // Initialize aggregation structures
        const dailyRevenue = new Array(7).fill(0);
        const itemSales = new Map<string, { name: string; quantity: number; revenue: number }>();

        // Today's metrics
        let todayRevenue = 0;
        let todayOrderCount = 0;
        let pendingOrders = 0;
        let inProgressOrders = 0;

        // Single pass through week orders
        for (const order of weekOrders) {
            const isToday = order.createdAt >= todayStart;

            // Today stats
            if (isToday) {
                todayRevenue += order.totalAmount;
                todayOrderCount++;
                if (order.status === "pending") pendingOrders++;
                if (order.status === "preparing") inProgressOrders++;
            }

            // Daily revenue bucket
            for (let i = 0; i < dailyBuckets.length; i++) {
                if (order.createdAt >= dailyBuckets[i].start && order.createdAt < dailyBuckets[i].end) {
                    dailyRevenue[i] += order.totalAmount;
                    break;
                }
            }

            // Item sales for week
            try {
                const items: OrderItem[] = JSON.parse(order.items);
                for (const item of items) {
                    const existing = itemSales.get(item.itemId);
                    if (existing) {
                        existing.quantity += item.quantity;
                        existing.revenue += item.price * item.quantity;
                    } else {
                        itemSales.set(item.itemId, {
                            name: item.name,
                            quantity: item.quantity,
                            revenue: item.price * item.quantity,
                        });
                    }
                }
            } catch (e) {
                // Skip malformed items
            }
        }

        // Yesterday's totals for comparison
        let yesterdayRevenue = 0;
        let yesterdayOrderCount = 0;
        for (const order of yesterdayOrders) {
            yesterdayRevenue += order.totalAmount;
            yesterdayOrderCount++;
        }

        // Calculate changes
        const revenueChange = yesterdayRevenue > 0
            ? ((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100
            : 0;
        const ordersChange = yesterdayOrderCount > 0
            ? ((todayOrderCount - yesterdayOrderCount) / yesterdayOrderCount) * 100
            : 0;
        const todayAvgOrderValue = todayOrderCount > 0 ? todayRevenue / todayOrderCount : 0;
        const yesterdayAvgOrderValue = yesterdayOrderCount > 0 ? yesterdayRevenue / yesterdayOrderCount : 0;
        const avgOrderValueChange = yesterdayAvgOrderValue > 0
            ? ((todayAvgOrderValue - yesterdayAvgOrderValue) / yesterdayAvgOrderValue) * 100
            : 0;

        // Build results
        const revenueTrend = dailyBuckets.map((bucket, i) => ({
            date: bucket.label,
            revenue: dailyRevenue[i],
        }));

        const topSellingItems = Array.from(itemSales.values())
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 5);

        return {
            today: {
                totalOrders: todayOrderCount,
                ordersChange,
                totalRevenue: todayRevenue,
                revenueChange,
                averageOrderValue: todayAvgOrderValue,
                averageOrderValueChange: avgOrderValueChange,
                pendingOrders,
                inProgressOrders,
            },
            week: {
                revenueTrend,
                topSellingItems,
            },
        };
    },
});

// Consolidated Orders page data - single fetch for orders with table info
const orderValidator = v.object({
    _id: v.id("orders"),
    _creationTime: v.number(),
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
    orderNumber: v.optional(v.number()),
    tableNumber: v.number(),
    tableLabel: v.string(),
});

const restaurantValidator = v.object({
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
    ownerEmail: v.optional(v.string()),
    ownerName: v.optional(v.string()),
});

export const getOrdersPageData = query({
    args: { restaurantId: v.id("restaurants") },
    returns: v.object({
        orders: v.array(orderValidator),
        restaurant: v.union(restaurantValidator, v.null()),
        tables: v.array(tableValidator),
    }),
    handler: async (ctx, args) => {
        await requireCapability(ctx, args.restaurantId, "orders", "kitchen", "billing");
        // Parallel fetch all data
        const [orders, restaurant, tables] = await Promise.all([
            ctx.db.query("orders")
                .withIndex("by_restaurant", q => q.eq("restaurantId", args.restaurantId))
                .order("asc")
                .collect(),
            ctx.db.get(args.restaurantId),
            ctx.db.query("tables")
                .withIndex("by_restaurant", q => q.eq("restaurantId", args.restaurantId))
                .collect(),
        ]);

        // Create table map for lookup
        const tableMap = new Map(tables.map(t => [t._id, t]));

        // Get logo URL if exists
        let logoUrl: string | undefined;
        if (restaurant?.logoStorageId) {
            logoUrl = (await ctx.storage.getUrl(restaurant.logoStorageId)) ?? undefined;
        }

        return {
            orders: orders.map(o => {
                const table = tableMap.get(o.tableId);
                return {
                    ...o,
                    tableNumber: table?.number ?? 0,
                    tableLabel: table?.label ?? "Unknown",
                };
            }),
            restaurant: restaurant ? { ...restaurant, logoUrl } : null,
            tables,
        };
    },
});

// Consolidated Billing page data - completed orders + restaurant + tables
export const getBillingPageData = query({
    args: {
        restaurantId: v.id("restaurants"),
        startDate: v.optional(v.number()),
        endDate: v.optional(v.number()),
        tableId: v.optional(v.id("tables")),
    },
    returns: v.object({
        orders: v.array(orderValidator),
        restaurant: v.union(restaurantValidator, v.null()),
        tables: v.array(tableValidator),
    }),
    handler: async (ctx, args) => {
        await requireCapability(ctx, args.restaurantId, "billing");
        // Parallel fetch base data
        const [restaurant, tables] = await Promise.all([
            ctx.db.get(args.restaurantId),
            ctx.db.query("tables")
                .withIndex("by_restaurant", q => q.eq("restaurantId", args.restaurantId))
                .collect(),
        ]);

        // Fetch orders with optional date range
        let orders = await ctx.db
            .query("orders")
            .withIndex("by_restaurant", q => q.eq("restaurantId", args.restaurantId))
            .order("asc")
            .collect();

        // Filter to completed statuses (paid or completed)
        orders = orders.filter(o => o.status === "paid" || o.status === "completed");

        // Filter by date range
        if (args.startDate !== undefined) {
            orders = orders.filter(o => o.createdAt >= args.startDate!);
        }
        if (args.endDate !== undefined) {
            orders = orders.filter(o => o.createdAt <= args.endDate!);
        }

        // Filter by table
        if (args.tableId !== undefined) {
            orders = orders.filter(o => o.tableId === args.tableId);
        }

        // Create table map for lookup
        const tableMap = new Map(tables.map(t => [t._id, t]));

        // Get logo URL
        let logoUrl: string | undefined;
        if (restaurant?.logoStorageId) {
            logoUrl = (await ctx.storage.getUrl(restaurant.logoStorageId)) ?? undefined;
        }

        return {
            orders: orders.map(o => {
                const table = tableMap.get(o.tableId);
                return {
                    ...o,
                    tableNumber: table?.number ?? 0,
                    tableLabel: table?.label ?? "Unknown",
                };
            }),
            restaurant: restaurant ? { ...restaurant, logoUrl } : null,
            tables,
        };
    },
});

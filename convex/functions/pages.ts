import { v } from "convex/values";
import { orderPaymentFields } from "../lib/payments";
import { query } from "../_generated/server";
import { requireCapability } from "./permissions";
import { tableValidator } from "./tables";
import { addDays, restaurantTimeZone, startOfDay } from "../lib/time";
import { featureKeyValidator, featuresOf, gstEnabledFor } from "../lib/features";

type OrderItem = {
    itemId: string;
    quantity: number;
    name: string;
    price: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const methodTotalsValidator = v.object({ count: v.number(), amount: v.number() });

// Consolidated dashboard data query - single fetch for all dashboard needs
export const getDashboardData = query({
    args: {
        restaurantId: v.id("restaurants"),
        from: v.optional(v.number()),
        to: v.optional(v.number()),
    },
    returns: v.object({
        restaurant: v.object({
            name: v.string(),
            currency: v.string(),
            themeColor: v.optional(v.string()),
        }),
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
        tableSnapshot: v.object({
            total: v.number(),
            occupied: v.number(),
            available: v.number(),
            needsCleaning: v.number(),
            tables: v.array(v.object({
                _id: v.id("tables"),
                number: v.number(),
                label: v.string(),
                state: v.union(v.literal("occupied"), v.literal("available"), v.literal("needs_cleaning")),
            })),
        }),
        paymentSplit: v.object({
            bills: v.number(),
            orders: v.number(),
            collected: v.number(),
            discounts: v.number(),
            tips: v.number(),
            cash: methodTotalsValidator,
            upi: methodTotalsValidator,
            card: methodTotalsValidator,
            other: methodTotalsValidator,
            unpaidCount: v.number(),
            unpaidAmount: v.number(),
        }),
        outOfStockItems: v.object({
            totalMenuItems: v.number(),
            items: v.array(v.object({
                _id: v.id("menuItems"),
                name: v.string(),
                price: v.number(),
                type: v.union(v.literal("veg"), v.literal("non-veg")),
            })),
        }),
        menuStock: v.array(v.object({
            _id: v.id("menuItems"),
            name: v.string(),
            price: v.number(),
            type: v.union(v.literal("veg"), v.literal("non-veg")),
            isAvailable: v.boolean(),
        })),
        expenses: v.object({
            total: v.number(),
            items: v.array(v.object({
                _id: v.id("expenses"),
                title: v.string(),
                amount: v.number(),
                category: v.optional(v.string()),
                createdAt: v.number(),
            })),
        }),
    }),
    handler: async (ctx, args) => {
        await requireCapability(ctx, args.restaurantId, "dashboard");
        const timeZone = restaurantTimeZone(await ctx.db.get(args.restaurantId));
        const todayStart = args.from ?? startOfDay(Date.now(), timeZone);
        const todayEnd = args.to ?? (todayStart + 24 * 60 * 60 * 1000);

        // Week starts 7 days ago from todayStart
        const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;

        // Yesterday for comparisons
        const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;

        // Pre-compute daily buckets for week
        const dailyBuckets: { start: number; end: number; label: string }[] = [];
        for (let i = 6; i >= 0; i--) {
            const dayStart = addDays(todayStart, -i, timeZone);
            dailyBuckets.push({
                start: dayStart,
                end: addDays(dayStart, 1, timeZone),
                // Weekday in the shop's zone; the server runs in UTC.
                label: new Date(dayStart).toLocaleDateString("en", { weekday: "short", timeZone }),
            });
        }

        const [restaurant, weekOrders, yesterdayOrders, tables, menuItems, todayExpenses] = await Promise.all([
            ctx.db.get(args.restaurantId),
            ctx.db
                .query("orders")
                .withIndex("by_restaurant_created", (q) =>
                    q.eq("restaurantId", args.restaurantId).gte("createdAt", weekStart)
                )
                .collect(),
            ctx.db
                .query("orders")
                .withIndex("by_restaurant_created", (q) =>
                    q
                        .eq("restaurantId", args.restaurantId)
                        .gte("createdAt", yesterdayStart)
                        .lt("createdAt", todayStart)
                )
                .collect(),
            ctx.db
                .query("tables")
                .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
                .collect(),
            ctx.db
                .query("menuItems")
                .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
                .collect(),
            ctx.db
                .query("expenses")
                .withIndex("by_restaurant_created", (q) =>
                    q
                        .eq("restaurantId", args.restaurantId)
                        .gte("createdAt", todayStart)
                        .lt("createdAt", todayEnd)
                )
                .collect(),
        ]);

        // Initialize aggregation structures
        const dailyRevenue = new Array(7).fill(0);
        const itemSales = new Map<string, { name: string; quantity: number; revenue: number }>();

        // Today's metrics
        let todayRevenue = 0;
        let todayOrderCount = 0;
        let pendingOrders = 0;
        let inProgressOrders = 0;

        // Table occupancy & payment split accumulators
        const occupiedTableIds = new Set<string>();
        const emptyBucket = () => ({ count: 0, amount: 0 });
        const byMethod = { cash: emptyBucket(), upi: emptyBucket(), card: emptyBucket(), other: emptyBucket() };
        const billsSeen = new Set<string>();
        let collected = 0;
        let discounts = 0;
        let tips = 0;
        let paidOrderCount = 0;
        let unpaidCount = 0;
        let unpaidAmount = 0;

        // Single pass through week orders
        for (const order of weekOrders) {
            const isToday = order.createdAt >= todayStart && order.createdAt < todayEnd;

            // Active open orders determine live table occupancy and unpaid open bills
            if (order.status !== "paid" && order.status !== "cancelled") {
                occupiedTableIds.add(order.tableId);
                unpaidCount += 1;
                unpaidAmount = round2(unpaidAmount + order.totalAmount);
            }

            // Paid today by paidAt (matches Day Close)
            if (
                order.status === "paid" &&
                order.paidAt !== undefined &&
                order.paidAt >= todayStart &&
                order.paidAt < todayEnd
            ) {
                paidOrderCount += 1;
                const amount = order.amountPaid ?? order.totalAmount;
                const bucket = byMethod[order.paymentMethod ?? "other"];
                const billKey = order.billNumber !== undefined ? `b${order.billNumber}` : `o${order._id}`;
                if (!billsSeen.has(billKey)) {
                    billsSeen.add(billKey);
                    bucket.count += 1;
                }
                bucket.amount = round2(bucket.amount + amount);
                collected = round2(collected + amount);
                discounts = round2(discounts + (order.discountAmount ?? 0));
                tips = round2(tips + (order.tipAmount ?? 0));
            }

            if (order.status === "cancelled") continue;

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
            } catch {
                // Skip malformed items
            }
        }

        // Yesterday's totals for comparison
        let yesterdayRevenue = 0;
        let yesterdayOrderCount = 0;
        for (const order of yesterdayOrders) {
            if (order.status === "cancelled") continue;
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

        // Table snapshot (active tables sorted by table number)
        const activeTables = tables
            .filter((t) => t.status === "active")
            .sort((a, b) => a.number - b.number)
            .map((t) => {
                const state: "occupied" | "available" | "needs_cleaning" = occupiedTableIds.has(t._id)
                    ? "occupied"
                    : t.cleaningStatus === "needs_cleaning"
                      ? "needs_cleaning"
                      : "available";
                return {
                    _id: t._id,
                    number: t.number,
                    label: t.label,
                    state,
                };
            });

        const occupied = activeTables.filter((t) => t.state === "occupied").length;
        const needsCleaning = activeTables.filter((t) => t.state === "needs_cleaning").length;
        const available = activeTables.length - occupied - needsCleaning;

        // Out of stock menu items + compact menu stock list (out of stock first)
        const outOfStock = menuItems
            .filter((item) => !item.isAvailable)
            .map((item) => ({
                _id: item._id,
                name: item.name,
                price: item.price,
                type: item.type,
            }));

        const menuStock = menuItems
            .slice()
            .sort((a, b) => Number(a.isAvailable) - Number(b.isAvailable) || a.name.localeCompare(b.name))
            .map((item) => ({
                _id: item._id,
                name: item.name,
                price: item.price,
                type: item.type,
                isAvailable: item.isAvailable,
            }));

        // Today's expenses (newest first)
        const sortedExpenses = todayExpenses
            .slice()
            .sort((a, b) => b.createdAt - a.createdAt)
            .map((e) => ({
                _id: e._id,
                title: e.title,
                amount: e.amount,
                category: e.category,
                createdAt: e.createdAt,
            }));
        const totalExpenses = round2(sortedExpenses.reduce((sum, e) => sum + e.amount, 0));

        return {
            restaurant: {
                name: restaurant?.name ?? "Cafe",
                currency: restaurant?.currency ?? "INR",
                themeColor: restaurant?.themeColor,
            },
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
            tableSnapshot: {
                total: activeTables.length,
                occupied,
                available,
                needsCleaning,
                tables: activeTables,
            },
            paymentSplit: {
                bills: billsSeen.size,
                orders: paidOrderCount,
                collected,
                discounts,
                tips,
                ...byMethod,
                unpaidCount,
                unpaidAmount,
            },
            outOfStockItems: {
                totalMenuItems: menuItems.length,
                items: outOfStock,
            },
            menuStock,
            expenses: {
                total: totalExpenses,
                items: sortedExpenses,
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
    ...orderPaymentFields,
    offerId: v.optional(v.id("offers")),
    offerTitle: v.optional(v.string()),
    offerDiscount: v.optional(v.number()),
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
    themeColor: v.optional(v.string()),
    timeZone: v.optional(v.string()),
    features: v.optional(v.array(featureKeyValidator)),
    plan: v.optional(v.union(v.literal("menu"), v.literal("billing"), v.literal("gst"))),
    showPromoBanners: v.optional(v.boolean()),
    showItemImages: v.optional(v.boolean()),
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
            restaurant: restaurant
                ? { ...restaurant, logoUrl, gstEnabled: gstEnabledFor(restaurant), features: featuresOf(restaurant) }
                : null,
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
            restaurant: restaurant
                ? { ...restaurant, logoUrl, gstEnabled: gstEnabledFor(restaurant), features: featuresOf(restaurant) }
                : null,
            tables,
        };
    },
});

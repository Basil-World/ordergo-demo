import { v } from "convex/values";
import { mutation, query, MutationCtx } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import { requireCapability, requireShopMember } from "./permissions";
import { canSetOrderStatus } from "../lib/roles";

// After payment the guests leave, so the table needs cleaning.
async function flagTableForCleaning(ctx: MutationCtx, tableId: Id<"tables">) {
  const table = await ctx.db.get(tableId);
  if (!table) return;
  await ctx.db.patch(tableId, { cleaningStatus: "needs_cleaning", cleaningUpdatedAt: Date.now() });
}

export const create = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    tableId: v.id("tables"),
    items: v.string(), // JSON
    totalAmount: v.number(),
    customerName: v.optional(v.string()),
  },
  returns: v.id("orders"),
  handler: async (ctx, args) => {
    // Calculate daily order number
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const startOfDay = todayStart.getTime();

    const todayOrdersCount = await ctx.db
      .query("orders")
      .withIndex("by_restaurant_created", (q) =>
        q.eq("restaurantId", args.restaurantId).gte("createdAt", startOfDay)
      )
      .collect();

    const orderNumber = todayOrdersCount.length + 1;

    // Publicly accessible
    return await ctx.db.insert("orders", {
      restaurantId: args.restaurantId,
      tableId: args.tableId,
      items: args.items,
      totalAmount: args.totalAmount,
      customerName: args.customerName,
      status: "pending",
      createdAt: Date.now(),
      orderNumber,
    });
  },
});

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
});



export const list = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.array(orderValidator),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "orders", "kitchen", "billing");
    return await ctx.db
      .query("orders")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .order("asc")
      .collect();
  },
});

export const updateStatus = mutation({
  args: {
    orderId: v.id("orders"),
    restaurantId: v.id("restaurants"),
    status: v.union(
      v.literal("pending"),
      v.literal("preparing"),
      v.literal("ready"),
      v.literal("served"),
      v.literal("paid"),
      v.literal("completed"),
      v.literal("cancelled")
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { role } = await requireShopMember(ctx, args.restaurantId);
    if (!canSetOrderStatus(role, args.status)) {
      throw new Error(`Permission denied: your role cannot set orders to "${args.status}"`);
    }
    const order = await ctx.db.get(args.orderId);
    if (!order || order.restaurantId !== args.restaurantId) {
      throw new Error("Order not found");
    }
    const now = Date.now();
    const timestamps: Record<string, number> = {};

    if (args.status === "preparing") {
      timestamps.startedAt = now;
      timestamps.preparingAt = now;
    } else if (args.status === "ready") {
      timestamps.readyAt = now;
    } else if (args.status === "served") {
      timestamps.servedAt = now;
    } else if (args.status === "paid") {
      timestamps.paidAt = now;
    } else if (args.status === "completed") {
      timestamps.completedAt = now;
    }

    await ctx.db.patch(args.orderId, { status: args.status, ...timestamps });
    if (args.status === "paid") {
      await flagTableForCleaning(ctx, order.tableId);
    }
    return null;
  },
});

export const get = query({
  args: { orderId: v.id("orders") },
  returns: v.union(orderValidator, v.null()),
  handler: async (ctx, args) => {
    return await ctx.db.get(args.orderId);
  },
});

// Order with table info for billing
const orderWithTableValidator = v.object({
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

// List completed/paid orders for billing with date and table filters
export const listCompleted = query({
  args: {
    restaurantId: v.id("restaurants"),
    startDate: v.optional(v.number()),
    endDate: v.optional(v.number()),
    tableId: v.optional(v.id("tables")),
  },
  returns: v.array(orderWithTableValidator),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "billing");

    let orders = await ctx.db
      .query("orders")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .order("asc")
      .collect();

    // Filter by completed statuses (paid or completed)
    orders = orders.filter(
      (order) => order.status === "paid" || order.status === "completed"
    );

    // Filter by date range
    if (args.startDate !== undefined) {
      orders = orders.filter((order) => order.createdAt >= args.startDate!);
    }
    if (args.endDate !== undefined) {
      orders = orders.filter((order) => order.createdAt <= args.endDate!);
    }

    // Filter by table
    if (args.tableId !== undefined) {
      orders = orders.filter((order) => order.tableId === args.tableId);
    }

    // Batch fetch tables (eliminates N+1 queries)
    const uniqueTableIds = [...new Set(orders.map(o => o.tableId))];
    const tables = await Promise.all(uniqueTableIds.map(id => ctx.db.get(id)));
    const tableMap = new Map(tables.filter(Boolean).map(t => [t!._id, t!]));

    return orders.map(order => {
      const table = tableMap.get(order.tableId);
      return {
        ...order,
        tableNumber: table?.number ?? 0,
        tableLabel: table?.label ?? "Unknown",
      };
    });
  },
});

export const getOrdersForBilling = query({
  args: {
    restaurantId: v.id("restaurants"),
    dateRange: v.string(),
  },
  returns: v.array(orderWithTableValidator),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "billing");

    const now = new Date();
    let startDate = 0;
    let endDate = Infinity;

    const getStartOfDay = (d: Date) => {
      const newD = new Date(d);
      newD.setHours(0, 0, 0, 0);
      return newD.getTime();
    };

    switch (args.dateRange) {
      case "today":
        startDate = getStartOfDay(now);
        break;
      case "yesterday":
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        startDate = getStartOfDay(yesterday);
        endDate = getStartOfDay(now);
        break;
      case "week":
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay());
        startDate = getStartOfDay(weekStart);
        break;
      case "month":
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        startDate = monthStart.getTime();
        break;
      case "all":
        startDate = 0;
        break;
    }

    let orders = await ctx.db
      .query("orders")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .order("desc") // Latest first is usually better for lists
      .collect();

    // Filter status: completed or paid
    orders = orders.filter(
      (order) => order.status === "completed" || order.status === "paid"
    );

    if (startDate > 0) {
      orders = orders.filter((order) => order.createdAt >= startDate);
    }
    if (endDate !== Infinity) {
      orders = orders.filter((order) => order.createdAt < endDate);
    }

    // Fetch tables
    const uniqueTableIds = [...new Set(orders.map(o => o.tableId))];
    const tables = await Promise.all(uniqueTableIds.map(id => ctx.db.get(id)));
    const tableMap = new Map(tables.filter(Boolean).map(t => [t!._id, t!]));

    return orders.map((order) => {
      const table = tableMap.get(order.tableId);
      return {
        ...order,
        tableNumber: table?.number ?? 0,
        tableLabel: table?.label ?? "Unknown",
      };
    });
  },
});

export const markOrderPaid = mutation({
  args: {
    orderId: v.id("orders"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    await requireCapability(ctx, order.restaurantId, "billing");

    await ctx.db.patch(args.orderId, { status: "paid", paidAt: Date.now() });
    await flagTableForCleaning(ctx, order.tableId);
    return null;
  },
});

export const undoOrderPaid = mutation({
  args: {
    orderId: v.id("orders"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    await requireCapability(ctx, order.restaurantId, "billing");

    await ctx.db.patch(args.orderId, { status: "completed" });
    return null;
  },
});

import { v } from "convex/values";
import { orderPaymentFields, paymentMethodValidator } from "../lib/payments";
import { mutation, query, MutationCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import { requireCapability, requireShopMember } from "./permissions";
import { canSetOrderStatus } from "../lib/roles";

// Limits for public orders from the QR menu.
const MAX_ORDER_LINES = 50;
const MAX_ITEM_QUANTITY = 99;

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
    items: v.string(), // JSON: [{ itemId, quantity, ... }]
    // Ignored: the total is worked out from menu prices below. Kept so
    // older clients that still send it keep working.
    totalAmount: v.optional(v.number()),
    customerName: v.optional(v.string()),
  },
  returns: v.id("orders"),
  handler: async (ctx, args) => {
    // Public endpoint: trust only item ids and quantities from the client.
    // Names and prices come from the menu, so a customer cannot change them.
    const table = await ctx.db.get(args.tableId);
    if (!table || table.restaurantId !== args.restaurantId || table.status !== "active") {
      throw new Error("This table is not taking orders");
    }

    let requested: unknown;
    try {
      requested = JSON.parse(args.items);
    } catch {
      throw new Error("Invalid order items");
    }
    if (!Array.isArray(requested) || requested.length === 0 || requested.length > MAX_ORDER_LINES) {
      throw new Error("Invalid order items");
    }

    const quantities = new Map<string, number>();
    for (const line of requested) {
      const itemId = (line as { itemId?: unknown })?.itemId;
      const quantity = (line as { quantity?: unknown })?.quantity;
      if (typeof itemId !== "string" || !Number.isInteger(quantity) || (quantity as number) < 1) {
        throw new Error("Invalid order items");
      }
      const total = (quantities.get(itemId) ?? 0) + (quantity as number);
      if (total > MAX_ITEM_QUANTITY) throw new Error("Quantity too large");
      quantities.set(itemId, total);
    }

    const lines: { itemId: Id<"menuItems">; name: string; price: number; quantity: number }[] = [];
    for (const [rawId, quantity] of quantities) {
      const itemId = ctx.db.normalizeId("menuItems", rawId);
      const item = itemId ? await ctx.db.get(itemId) : null;
      if (!item || item.restaurantId !== args.restaurantId) {
        throw new Error("An item in your order is no longer on the menu");
      }
      if (!item.isAvailable) {
        throw new Error(`${item.name} is not available right now`);
      }
      lines.push({ itemId: item._id, name: item.name, price: item.price, quantity });
    }
    const totalAmount =
      Math.round(lines.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100;
    const customerName = args.customerName?.trim().slice(0, 60) || undefined;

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

    return await ctx.db.insert("orders", {
      restaurantId: args.restaurantId,
      tableId: args.tableId,
      items: JSON.stringify(lines),
      totalAmount,
      customerName,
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
  ...orderPaymentFields,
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
      // Keep the original start when the kitchen undoes "ready", so the
      // cooking timer doesn't reset.
      if (order.status !== "ready" || order.preparingAt === undefined) {
        timestamps.startedAt = now;
        timestamps.preparingAt = now;
      }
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
  ...orderPaymentFields,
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

const round2 = (n: number) => Math.round(n * 100) / 100;

// Next bill number for a shop (1, 2, 3, ...).
async function nextBillNumber(ctx: MutationCtx, restaurantId: Id<"restaurants">) {
  const counter = await ctx.db
    .query("billCounters")
    .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
    .first();
  const next = (counter?.lastBillNumber ?? 0) + 1;
  if (counter) await ctx.db.patch(counter._id, { lastBillNumber: next });
  else await ctx.db.insert("billCounters", { restaurantId, lastBillNumber: next });
  return next;
}

// Pay one or more completed orders as a single bill (a table's orders can be
// merged). The discount is a rupee amount off the combined item total, split
// across the orders in proportion to their totals; the tip is recorded on the
// first order. GST is added on top, as on the printed receipt.
export const payOrders = mutation({
  args: {
    orderIds: v.array(v.id("orders")),
    paymentMethod: paymentMethodValidator,
    discountAmount: v.optional(v.number()),
    tipAmount: v.optional(v.number()),
    cashReceived: v.optional(v.number()),
  },
  returns: v.object({ billNumber: v.number(), amountPaid: v.number() }),
  handler: async (ctx, args) => {
    if (args.orderIds.length === 0) throw new Error("No orders to pay");
    const loaded = await Promise.all(args.orderIds.map((id) => ctx.db.get(id)));
    const restaurantId = loaded[0]?.restaurantId;
    if (!restaurantId) throw new Error("Order not found");
    const bill: Doc<"orders">[] = [];
    for (const order of loaded) {
      if (!order || order.restaurantId !== restaurantId) throw new Error("Order not found");
      if (order.status !== "completed") throw new Error("Only completed orders can be paid");
      bill.push(order);
    }
    await requireCapability(ctx, restaurantId, "billing");

    const restaurant = await ctx.db.get(restaurantId);
    const gstPercentage = restaurant?.gstEnabled ? restaurant.gstPercentage ?? 0 : 0;

    const originals = bill.map((o) => o.originalAmount ?? o.totalAmount);
    const itemTotal = round2(originals.reduce((sum, n) => sum + n, 0));
    const discount = round2(Math.min(Math.max(args.discountAmount ?? 0, 0), itemTotal));
    const tip = round2(Math.max(args.tipAmount ?? 0, 0));
    const discounted = round2(itemTotal - discount);
    const amountPaid = round2(discounted + discounted * (gstPercentage / 100) + tip);

    if (args.paymentMethod === "cash" && args.cashReceived !== undefined && args.cashReceived < amountPaid) {
      throw new Error("Cash received is less than the bill");
    }

    // Re-paying an undone bill keeps its number; otherwise take the next one.
    const existing = bill[0].billNumber;
    const billNumber =
      existing !== undefined && bill.every((o) => o.billNumber === existing)
        ? existing
        : await nextBillNumber(ctx, restaurantId);

    const now = Date.now();
    let discountLeft = discount;
    for (const [i, order] of bill.entries()) {
      const isLast = i === bill.length - 1;
      const share = isLast ? discountLeft : round2(itemTotal > 0 ? (discount * originals[i]) / itemTotal : 0);
      discountLeft = round2(discountLeft - share);
      const orderTotal = round2(originals[i] - share);
      const orderTip = i === 0 ? tip : 0;
      await ctx.db.patch(order._id, {
        status: "paid",
        paidAt: now,
        paymentMethod: args.paymentMethod,
        billNumber,
        originalAmount: originals[i],
        totalAmount: orderTotal,
        discountAmount: share,
        tipAmount: orderTip,
        amountPaid: round2(orderTotal + orderTotal * (gstPercentage / 100) + orderTip),
        cashReceived: i === 0 && args.paymentMethod === "cash" ? args.cashReceived : undefined,
      });
      await flagTableForCleaning(ctx, order.tableId);
    }

    return { billNumber, amountPaid };
  },
});

// Undo a payment. Undoes the whole bill (every order paid with it), puts the
// original totals back and records who undid it. The bill number is kept, so
// paying again reuses it.
export const undoOrderPaid = mutation({
  args: {
    orderId: v.id("orders"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    const { user } = await requireCapability(ctx, order.restaurantId, "billing");

    const bill =
      order.billNumber === undefined
        ? [order]
        : (
            await ctx.db
              .query("orders")
              .withIndex("by_restaurant", (q) => q.eq("restaurantId", order.restaurantId))
              .collect()
          ).filter((o) => o.billNumber === order.billNumber && o.status === "paid");

    const now = Date.now();
    for (const o of bill) {
      await ctx.db.patch(o._id, {
        status: "completed",
        totalAmount: o.originalAmount ?? o.totalAmount,
        paidAt: undefined,
        paymentMethod: undefined,
        originalAmount: undefined,
        discountAmount: undefined,
        tipAmount: undefined,
        amountPaid: undefined,
        cashReceived: undefined,
        paymentUndoneBy: user.email,
        paymentUndoneAt: now,
      });
    }
    return null;
  },
});

const methodTotalsValidator = v.object({ count: v.number(), amount: v.number() });

// Day close: what was collected between `from` and `to` (the client sends its
// own local day bounds), by payment method, plus what is still unpaid.
export const getDayClose = query({
  args: { restaurantId: v.id("restaurants"), from: v.number(), to: v.number() },
  returns: v.object({
    bills: v.number(),
    orders: v.number(),
    collected: v.number(),
    discounts: v.number(),
    tips: v.number(),
    cash: methodTotalsValidator,
    upi: methodTotalsValidator,
    card: methodTotalsValidator,
    other: methodTotalsValidator, // paid before methods were recorded
    unpaidCount: v.number(),
    unpaidAmount: v.number(),
  }),
  handler: async (ctx, args) => {
    await requireCapability(ctx, args.restaurantId, "billing");
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .collect();

    const paid = orders.filter(
      (o) => o.status === "paid" && o.paidAt !== undefined && o.paidAt >= args.from && o.paidAt < args.to
    );
    const empty = () => ({ count: 0, amount: 0 });
    const byMethod = { cash: empty(), upi: empty(), card: empty(), other: empty() };
    const billsSeen = new Set<string>();
    let collected = 0;
    let discounts = 0;
    let tips = 0;

    for (const o of paid) {
      const amount = o.amountPaid ?? o.totalAmount;
      const bucket = byMethod[o.paymentMethod ?? "other"];
      // A merged bill counts once.
      const billKey = o.billNumber !== undefined ? `b${o.billNumber}` : `o${o._id}`;
      if (!billsSeen.has(billKey)) {
        billsSeen.add(billKey);
        bucket.count += 1;
      }
      bucket.amount = round2(bucket.amount + amount);
      collected = round2(collected + amount);
      discounts = round2(discounts + (o.discountAmount ?? 0));
      tips = round2(tips + (o.tipAmount ?? 0));
    }

    const unpaid = orders.filter((o) => o.status === "completed");
    return {
      bills: billsSeen.size,
      orders: paid.length,
      collected,
      discounts,
      tips,
      ...byMethod,
      unpaidCount: unpaid.length,
      unpaidAmount: round2(unpaid.reduce((sum, o) => sum + o.totalAmount, 0)),
    };
  },
});

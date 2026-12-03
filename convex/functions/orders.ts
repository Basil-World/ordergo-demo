import { ConvexError, v } from "convex/values";
import { rateLimiter } from "../lib/rateLimits";
import { orderPaymentFields, paymentMethodValidator } from "../lib/payments";
import { mutation, query, MutationCtx } from "../_generated/server";
import { Doc, Id } from "../_generated/dataModel";
import { requireCapability, requireShopMember } from "./permissions";
import { canSetOrderStatus } from "../lib/roles";
import { featuresOf, gstEnabledFor, hasFeature } from "../lib/features";
import { addDays, dayKey, restaurantTimeZone, startOfDay } from "../lib/time";

// Limits for public orders from the QR menu.
const MAX_ORDER_LINES = 50;
const MAX_ITEM_QUANTITY = 99;

// Next order number for the shop's current local day. Kept in one counter
// document so two orders placed at the same moment cannot get the same
// number (Convex retries one of the two conflicting mutations).
async function nextOrderNumber(ctx: MutationCtx, restaurantId: Id<"restaurants">, now: number) {
  const restaurant = await ctx.db.get(restaurantId);
  const timeZone = restaurantTimeZone(restaurant);
  const day = dayKey(now, timeZone);

  const counter = await ctx.db
    .query("orderCounters")
    .withIndex("by_restaurant_day", (q) => q.eq("restaurantId", restaurantId).eq("day", day))
    .unique();
  if (counter) {
    const next = counter.lastOrderNumber + 1;
    await ctx.db.patch(counter._id, { lastOrderNumber: next });
    return next;
  }

  // First order of the day under the counter. Carry on from orders already
  // numbered today (shops that took orders before counters existed).
  const todaysOrders = await ctx.db
    .query("orders")
    .withIndex("by_restaurant_created", (q) =>
      q.eq("restaurantId", restaurantId).gte("createdAt", startOfDay(now, timeZone))
    )
    .collect();
  const next = Math.max(0, ...todaysOrders.map((o) => o.orderNumber ?? 0)) + 1;
  await ctx.db.insert("orderCounters", { restaurantId, day, lastOrderNumber: next });
  return next;
}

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
    items: v.string(), // JSON: [{ itemId, quantity, kind?: "item" | "combo" }]
    // Ignored: the total is worked out from menu prices below. Kept so
    // older clients that still send it keep working.
    totalAmount: v.optional(v.number()),
    customerName: v.optional(v.string()),
    offerId: v.optional(v.id("offers")),
  },
  returns: v.id("orders"),
  handler: async (ctx, args) => {
    // Public endpoint: trust only item ids and quantities from the client.
    // Names and prices come from the menu/offers, so a customer cannot change them.
    const restaurant = await ctx.db.get(args.restaurantId);
    const features = featuresOf(restaurant);
    if (!restaurant || !hasFeature(features, "orders")) {
      throw new ConvexError("This menu is view-only. Please order with a member of staff.");
    }
    const table = await ctx.db.get(args.tableId);
    if (!table || table.restaurantId !== args.restaurantId || table.status !== "active") {
      throw new ConvexError("This table is not taking orders");
    }

    let requested: unknown;
    try {
      requested = JSON.parse(args.items);
    } catch {
      throw new ConvexError("Invalid order items");
    }
    if (!Array.isArray(requested) || requested.length === 0 || requested.length > MAX_ORDER_LINES) {
      throw new ConvexError("Invalid order items");
    }

    const itemQuantities = new Map<string, number>();
    const comboQuantities = new Map<string, number>();
    for (const line of requested) {
      const itemId = (line as { itemId?: unknown })?.itemId;
      const quantity = (line as { quantity?: unknown })?.quantity;
      const kind = (line as { kind?: unknown })?.kind;
      if (typeof itemId !== "string" || !Number.isInteger(quantity) || (quantity as number) < 1) {
        throw new ConvexError("Invalid order items");
      }
      const targetMap = kind === "combo" ? comboQuantities : itemQuantities;
      const total = (targetMap.get(itemId) ?? 0) + (quantity as number);
      if (total > MAX_ITEM_QUANTITY) throw new ConvexError("Quantity too large");
      targetMap.set(itemId, total);
    }

    const lines: { itemId: string; name: string; price: number; quantity: number }[] = [];
    for (const [rawId, quantity] of itemQuantities) {
      const itemId = ctx.db.normalizeId("menuItems", rawId);
      const item = itemId ? await ctx.db.get(itemId) : null;
      if (!item || item.restaurantId !== args.restaurantId) {
        throw new ConvexError("An item in your order is no longer on the menu");
      }
      if (!item.isAvailable) {
        throw new ConvexError(`${item.name} is not available right now`);
      }
      lines.push({ itemId: item._id, name: item.name, price: item.price, quantity });
    }

    if (comboQuantities.size > 0 && !hasFeature(features, "offers")) {
      throw new ConvexError("Combos are not available right now");
    }
    for (const [rawId, quantity] of comboQuantities) {
      const comboId = ctx.db.normalizeId("offers", rawId);
      const combo = comboId ? await ctx.db.get(comboId) : null;
      if (
        !combo ||
        combo.restaurantId !== args.restaurantId ||
        combo.kind !== "combo" ||
        !combo.isActive ||
        combo.comboPrice === undefined
      ) {
        throw new ConvexError("A combo in your order is no longer available");
      }
      const componentNames: string[] = [];
      for (const entry of combo.items ?? []) {
        const component = await ctx.db.get(entry.itemId);
        if (!component || component.restaurantId !== args.restaurantId || !component.isAvailable) {
          throw new ConvexError(`${combo.title} is not available right now`);
        }
        componentNames.push(entry.quantity > 1 ? `${entry.quantity}× ${component.name}` : component.name);
      }
      const displayName =
        componentNames.length > 0 ? `${combo.title} (${componentNames.join(" + ")})` : combo.title;
      lines.push({ itemId: combo._id, name: displayName, price: combo.comboPrice, quantity });
    }

    const subtotal =
      Math.round(lines.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100;

    let offerId: Id<"offers"> | undefined;
    let offerTitle: string | undefined;
    let offerDiscount: number | undefined;
    let totalAmount = subtotal;

    if (args.offerId) {
      if (!hasFeature(features, "offers")) throw new ConvexError("This offer is no longer active");
      const offer = await ctx.db.get(args.offerId);
      if (!offer || offer.restaurantId !== args.restaurantId || offer.kind !== "offer" || !offer.isActive) {
        throw new ConvexError("This offer is no longer active");
      }
      if (offer.minOrderAmount !== undefined && subtotal < offer.minOrderAmount) {
        throw new ConvexError(`Add more items to meet the minimum order for "${offer.title}"`);
      }
      if (offer.discountType === "percent" && offer.discountValue) {
        offerDiscount = Math.round(subtotal * (offer.discountValue / 100) * 100) / 100;
      } else if (offer.discountType === "fixed" && offer.discountValue) {
        offerDiscount = Math.round(Math.min(subtotal, offer.discountValue) * 100) / 100;
      }
      if (offerDiscount !== undefined && offerDiscount > 0) {
        offerId = offer._id;
        offerTitle = offer.title;
        totalAmount = Math.round(Math.max(0, subtotal - offerDiscount) * 100) / 100;
      }
    }

    const customerName = args.customerName?.trim().slice(0, 60) || undefined;

    // Checked last, so rejected requests do not use up the allowance.
    for (const [name, key] of [
      ["qrOrderPerTable", args.tableId],
      ["qrOrderPerShop", args.restaurantId],
    ] as const) {
      const status = await rateLimiter.limit(ctx, name, { key });
      if (!status.ok) {
        const minutes = Math.max(1, Math.ceil(status.retryAfter / 60000));
        throw new ConvexError(
          `Too many orders right now. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}, or ask a waiter.`
        );
      }
    }

    const now = Date.now();
    const orderNumber = await nextOrderNumber(ctx, args.restaurantId, now);

    return await ctx.db.insert("orders", {
      restaurantId: args.restaurantId,
      tableId: args.tableId,
      items: JSON.stringify(lines),
      totalAmount,
      offerId,
      offerTitle,
      offerDiscount,
      customerName,
      status: "pending",
      createdAt: now,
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
  offerId: v.optional(v.id("offers")),
  offerTitle: v.optional(v.string()),
  offerDiscount: v.optional(v.number()),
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
    const { role, features } = await requireShopMember(ctx, args.restaurantId);
    if (!hasFeature(features, "orders")) {
      throw new Error("This feature is not part of this cafe's plan");
    }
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

// Public: the customer's order tracking page. Only the fields that page
// shows, and only when the order belongs to the table in the link.
export const get = query({
  args: { orderId: v.id("orders"), tableId: v.id("tables") },
  returns: v.union(
    v.object({
      _id: v.id("orders"),
      status: orderValidator.fields.status,
      items: v.string(),
      totalAmount: v.number(),
      customerName: v.optional(v.string()),
      offerTitle: v.optional(v.string()),
      offerDiscount: v.optional(v.number()),
      orderNumber: v.optional(v.number()),
      createdAt: v.number(),
      preparingAt: v.optional(v.number()),
      readyAt: v.optional(v.number()),
      servedAt: v.optional(v.number()),
      paidAt: v.optional(v.number()),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order || order.tableId !== args.tableId) return null;
    return {
      _id: order._id,
      status: order.status,
      items: order.items,
      totalAmount: order.totalAmount,
      customerName: order.customerName,
      offerTitle: order.offerTitle,
      offerDiscount: order.offerDiscount,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      preparingAt: order.preparingAt,
      readyAt: order.readyAt,
      servedAt: order.servedAt,
      paidAt: order.paidAt,
    };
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
  offerId: v.optional(v.id("offers")),
  offerTitle: v.optional(v.string()),
  offerDiscount: v.optional(v.number()),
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

    // Day boundaries in the shop's own time zone, not the server's (UTC).
    const timeZone = restaurantTimeZone(await ctx.db.get(args.restaurantId));
    const todayStart = startOfDay(Date.now(), timeZone);
    const [year, month, day] = dayKey(todayStart, timeZone).split("-").map(Number);
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = Sunday
    let startDate = 0;
    let endDate = Infinity;

    switch (args.dateRange) {
      case "today":
        startDate = todayStart;
        break;
      case "yesterday":
        startDate = addDays(todayStart, -1, timeZone);
        endDate = todayStart;
        break;
      case "week":
        startDate = addDays(todayStart, -weekday, timeZone);
        break;
      case "month":
        startDate = addDays(todayStart, 1 - day, timeZone);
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
    const gstPercentage = gstEnabledFor(restaurant) ? restaurant?.gstPercentage ?? 0 : 0;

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

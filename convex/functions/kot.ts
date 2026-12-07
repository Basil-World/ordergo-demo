// Kitchen order tickets (KOT).
//
// Two ways a ticket reaches the kitchen besides the kitchen display:
// 1. Thermal printing: the browser prints it (src/lib/printing). `claimPrint`
//    makes sure only one device prints each ticket automatically.
// 2. The cafe's existing KOT/POS system: every accepted order is POSTed to
//    the cafe's webhook as JSON, signed with HMAC-SHA256 (`sendTicket`).
import { ConvexError, v } from "convex/values";
import { action, internalAction, internalMutation, internalQuery, mutation, MutationCtx, query } from "../_generated/server";
import { internal } from "../_generated/api";
import { Doc, Id } from "../_generated/dataModel";
import { featuresOf, hasFeature } from "../lib/features";
import { requireCapability, requireShopMember } from "./permissions";

// ---- Printing ---------------------------------------------------------------

// A device with auto-print on asks before printing a new ticket. True for
// the first device only, so two kitchen tablets never print it twice.
// `reprint` always succeeds (the "Print KOT" button).
export const claimPrint = mutation({
  args: { restaurantId: v.id("restaurants"), orderId: v.id("orders"), reprint: v.optional(v.boolean()) },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    await requireShopMember(ctx, args.restaurantId);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.restaurantId !== args.restaurantId) throw new Error("Order not found");
    if (order.kotPrintedAt && !args.reprint) return false;
    if (!order.kotPrintedAt) await ctx.db.patch(args.orderId, { kotPrintedAt: Date.now() });
    return true;
  },
});

// ---- The cafe's own KOT system ------------------------------------------------

const MAX_URL = 500;

function validWebhookUrl(url: string) {
  try {
    const u = new URL(url);
    return (u.protocol === "https:" || u.protocol === "http:") && url.length <= MAX_URL;
  } catch {
    return false;
  }
}

function newSecret() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return "kot_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function integrationOf(ctx: { db: MutationCtx["db"] }, restaurantId: Id<"restaurants">) {
  return await ctx.db
    .query("kotIntegrations")
    .withIndex("by_restaurant", (q) => q.eq("restaurantId", restaurantId))
    .first();
}

// Settings screen: the webhook without its secret.
export const getIntegration = query({
  args: { restaurantId: v.id("restaurants") },
  returns: v.union(
    v.object({
      url: v.string(),
      enabled: v.boolean(),
      lastStatus: v.optional(v.string()),
      lastAt: v.optional(v.number()),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "settings");
    if (!hasFeature(features, "kotIntegration")) return null;
    const row = await ctx.db
      .query("kotIntegrations")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .first();
    return row ? { url: row.url, enabled: row.enabled, lastStatus: row.lastStatus, lastAt: row.lastAt } : null;
  },
});

// Save the webhook. Returns the signing secret when it is new (first save,
// or `newSecret`), so the owner can copy it into their KOT system once.
export const saveIntegration = mutation({
  args: {
    restaurantId: v.id("restaurants"),
    url: v.string(),
    enabled: v.boolean(),
    newSecret: v.optional(v.boolean()),
  },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "settings");
    if (!hasFeature(features, "kotIntegration")) throw new ConvexError("External KOT is not part of this cafe's plan");
    const url = args.url.trim();
    if (!validWebhookUrl(url)) throw new ConvexError("Enter the full web address of your KOT system, starting with https://");

    const existing = await integrationOf(ctx, args.restaurantId);
    if (existing) {
      const secret = args.newSecret ? newSecret() : undefined;
      await ctx.db.patch(existing._id, { url, enabled: args.enabled, ...(secret ? { secret } : {}) });
      return secret ?? null;
    }
    const secret = newSecret();
    await ctx.db.insert("kotIntegrations", { restaurantId: args.restaurantId, url, secret, enabled: args.enabled });
    return secret;
  },
});

// Queue a ticket for the cafe's own KOT system, if it has one switched on.
// Call when an order is accepted (or entered by a waiter).
export async function queueKot(ctx: MutationCtx, order: Doc<"orders">) {
  if (order.kotSentAt) return;
  const restaurant = await ctx.db.get(order.restaurantId);
  if (!hasFeature(featuresOf(restaurant), "kotIntegration")) return;
  const integration = await integrationOf(ctx, order.restaurantId);
  if (!integration?.enabled) return;
  await ctx.scheduler.runAfter(0, internal.functions.kot.sendTicket, { orderId: order._id, attempt: 1 });
}

const ticketValidator = v.object({
  url: v.string(),
  secret: v.string(),
  body: v.string(),
});

type TicketLine = {
  itemId: string;
  name: string;
  baseName?: string;
  variant?: string;
  addons?: string[];
  addonOnly?: boolean;
  quantity: number;
  note?: string;
};

// The ticket as JSON, plus where to send it. Null when there is nothing to send.
export const ticketFor = internalQuery({
  args: { orderId: v.id("orders") },
  returns: v.union(ticketValidator, v.null()),
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) return null;
    const integration = await ctx.db
      .query("kotIntegrations")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", order.restaurantId))
      .first();
    if (!integration?.enabled) return null;
    const [restaurant, table] = await Promise.all([ctx.db.get(order.restaurantId), ctx.db.get(order.tableId)]);
    let lines: TicketLine[] = [];
    try {
      lines = JSON.parse(order.items);
    } catch {
      lines = [];
    }
    const body = JSON.stringify({
      event: "kot.created",
      ticketId: order._id,
      orderNumber: order.orderNumber ?? null,
      restaurant: { id: order.restaurantId, name: restaurant?.name ?? "" },
      table: { id: order.tableId, label: table?.label ?? "", number: table?.number ?? null },
      source: order.source ?? "qr",
      takenBy: order.takenBy ?? null,
      customerName: order.customerName ?? null,
      createdAt: new Date(order.createdAt).toISOString(),
      acceptedAt: order.preparingAt ? new Date(order.preparingAt).toISOString() : null,
      items: lines.map((l) => ({
        itemId: l.itemId,
        name: l.baseName ?? l.name,
        variant: l.variant ?? null,
        addons: l.addons ?? [],
        // True when only the add-on was ordered, not the dish.
        addonOnly: l.addonOnly ?? false,
        quantity: l.quantity,
        note: l.note ?? null,
        label: l.name,
      })),
    });
    return { url: integration.url, secret: integration.secret, body };
  },
});

async function sign(secret: string, body: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function post(url: string, secret: string, body: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Taalbe-KOT/1.0",
        "X-Taalbe-Event": "kot.created",
        "X-Taalbe-Signature": `sha256=${await sign(secret, body)}`,
      },
      body,
      signal: controller.signal,
    });
    return res.ok ? { ok: true as const, status: `HTTP ${res.status}` } : { ok: false as const, status: `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false as const, status: e instanceof Error && e.name === "AbortError" ? "Timed out" : "Could not connect" };
  } finally {
    clearTimeout(timer);
  }
}

const RETRY_DELAYS = [15_000, 60_000, 5 * 60_000];

export const sendTicket = internalAction({
  args: { orderId: v.id("orders"), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const ticket = await ctx.runQuery(internal.functions.kot.ticketFor, { orderId: args.orderId });
    if (!ticket) return null;
    const result = await post(ticket.url, ticket.secret, ticket.body);
    await ctx.runMutation(internal.functions.kot.recordDelivery, {
      orderId: args.orderId,
      ok: result.ok,
      status: result.status,
    });
    // A few retries with growing gaps, then give up (staff see the error).
    if (!result.ok && args.attempt <= RETRY_DELAYS.length) {
      await ctx.scheduler.runAfter(RETRY_DELAYS[args.attempt - 1], internal.functions.kot.sendTicket, {
        orderId: args.orderId,
        attempt: args.attempt + 1,
      });
    }
    return null;
  },
});

export const recordDelivery = internalMutation({
  args: { orderId: v.id("orders"), ok: v.boolean(), status: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) return null;
    const now = Date.now();
    await ctx.db.patch(args.orderId, args.ok ? { kotSentAt: now, kotError: undefined } : { kotError: args.status });
    const integration = await integrationOf(ctx, order.restaurantId);
    if (integration) await ctx.db.patch(integration._id, { lastStatus: args.ok ? "ok" : args.status, lastAt: now });
    return null;
  },
});

// Settings: send a sample ticket to check the connection.
export const testIntegration = action({
  args: { restaurantId: v.id("restaurants") },
  returns: v.object({ ok: v.boolean(), status: v.string() }),
  handler: async (ctx, args): Promise<{ ok: boolean; status: string }> => {
    const target = await ctx.runQuery(internal.functions.kot.testTarget, { restaurantId: args.restaurantId });
    if (!target) throw new ConvexError("Save your KOT system's address first");
    const body = JSON.stringify({
      event: "kot.test",
      ticketId: "test",
      orderNumber: 0,
      restaurant: { id: args.restaurantId, name: target.name },
      table: { id: null, label: "Test table", number: 0 },
      source: "staff",
      takenBy: null,
      customerName: null,
      createdAt: new Date().toISOString(),
      acceptedAt: new Date().toISOString(),
      items: [{ itemId: "test", name: "Test item", variant: null, addons: [], quantity: 1, note: "This is a test ticket", label: "Test item" }],
    });
    return await post(target.url, target.secret, body);
  },
});

// Who may test, and where to. Checks the caller's access.
export const testTarget = internalQuery({
  args: { restaurantId: v.id("restaurants") },
  returns: v.union(v.object({ url: v.string(), secret: v.string(), name: v.string() }), v.null()),
  handler: async (ctx, args) => {
    const { features } = await requireCapability(ctx, args.restaurantId, "settings");
    if (!hasFeature(features, "kotIntegration")) return null;
    const row = await ctx.db
      .query("kotIntegrations")
      .withIndex("by_restaurant", (q) => q.eq("restaurantId", args.restaurantId))
      .first();
    const restaurant = await ctx.db.get(args.restaurantId);
    return row ? { url: row.url, secret: row.secret, name: restaurant?.name ?? "" } : null;
  },
});

import { v } from "convex/values";

// Extra order fields: who placed it, kitchen ticket (KOT) delivery and
// table moves. Spread into the orders schema and every validator that
// returns a whole order, so they stay in sync.
export const orderMetaFields = {
  // The guest's QR menu (unset = QR) or a waiter.
  source: v.optional(v.union(v.literal("qr"), v.literal("staff"))),
  takenBy: v.optional(v.string()),
  // First thermal KOT print, and delivery to the cafe's own KOT system
  // (kotError = last failed attempt).
  kotPrintedAt: v.optional(v.number()),
  kotSentAt: v.optional(v.number()),
  kotError: v.optional(v.string()),
  // Table the order was moved from (change / merge tables).
  movedFromTableId: v.optional(v.id("tables")),
};

import { v } from "convex/values";

// How a customer paid, recorded when billing marks an order paid.
// Shared by the Convex schema/functions and the billing UI.
export const PAYMENT_METHODS = ["cash", "upi", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
};

export const paymentMethodValidator = v.union(
  v.literal("cash"),
  v.literal("upi"),
  v.literal("card")
);

// Payment fields stored on an order. Spread into the orders table schema and
// into every validator that returns a full order, so they stay in sync.
//
// Amounts: `originalAmount` is the item total before any discount;
// `totalAmount` (on the order itself) becomes the discounted item total, so
// revenue reports that sum totalAmount stay correct. `amountPaid` is what was
// collected: discounted total + GST + tip.
export const orderPaymentFields = {
  paymentMethod: v.optional(paymentMethodValidator),
  billNumber: v.optional(v.number()), // shared by orders paid together
  originalAmount: v.optional(v.number()),
  discountAmount: v.optional(v.number()),
  tipAmount: v.optional(v.number()),
  amountPaid: v.optional(v.number()),
  cashReceived: v.optional(v.number()),
  paymentUndoneBy: v.optional(v.string()), // email of whoever last undid a payment
  paymentUndoneAt: v.optional(v.number()),
};

const round2 = (n: number) => Math.round(n * 100) / 100;

// Default SAC code for restaurant service on GST bills.
export const DEFAULT_SAC = "996331";

// Within a state GST is split equally into CGST and SGST.
export function splitGst(gst: number, rate: number) {
  const cgst = round2(gst / 2);
  return { cgst, sgst: round2(gst - cgst), halfRate: Math.round((rate / 2) * 1000) / 1000 };
}

// Amount to collect for a bill. GST is added on top of the item total, the
// same way the printed receipt does it.
export function billTotals(
  itemTotal: number,
  discount: number,
  tip: number,
  gstPercentage: number
) {
  const discounted = round2(Math.max(0, itemTotal - discount));
  const gst = round2(discounted * (gstPercentage / 100));
  return { discounted, gst, toCollect: round2(discounted + gst + tip) };
}

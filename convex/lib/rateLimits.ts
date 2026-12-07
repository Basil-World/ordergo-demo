import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";

// Limits for public, unauthenticated actions (the QR menu). Generous enough
// for a busy table or shop, tight enough that a script cannot flood a
// kitchen with fake orders.
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  // Per table: a burst of 5 orders, then one more every 2 minutes.
  qrOrderPerTable: { kind: "token bucket", rate: 5, period: 10 * MINUTE, capacity: 5 },
  // Per shop: up to 300 QR orders an hour, bursts of 60.
  qrOrderPerShop: { kind: "token bucket", rate: 300, period: HOUR, capacity: 60 },
  // "Call waiter" / "Ask for bill": a few per table, then one every 2 minutes.
  serviceCallPerTable: { kind: "token bucket", rate: 5, period: 10 * MINUTE, capacity: 3 },
  // Ratings: a handful per table an hour.
  feedbackPerTable: { kind: "token bucket", rate: 6, period: HOUR, capacity: 4 },
  // "Get started" cafe requests: a few per email a day, and a cap overall
  // so a script cannot flood the super admin's queue.
  cafeApplicationPerEmail: { kind: "fixed window", rate: 3, period: 24 * HOUR },
  cafeApplicationGlobal: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
});

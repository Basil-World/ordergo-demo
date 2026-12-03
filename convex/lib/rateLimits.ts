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
});

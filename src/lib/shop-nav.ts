import { Id } from "@/../convex/_generated/dataModel";
import { type AccessRole, type Capability } from "@/../convex/lib/roles";
import { canInShop, shopHomePage, type Plan } from "@/../convex/lib/plans";

// Operational pages, in the order they appear in the staff tab bar.
export const OPS_PAGES: { label: string; segment: string; capability: Capability }[] = [
  { label: "Waiter", segment: "orders", capability: "orders" },
  { label: "Kitchen", segment: "kitchen", capability: "kitchen" },
  { label: "Billing", segment: "billing", capability: "billing" },
  { label: "Cleaning", segment: "cleaning", capability: "cleaning" },
];

// Operational pages this role can open in a cafe on this plan (none on the
// menu-only plan).
export function opsPagesFor(role: AccessRole | null | undefined, plan: Plan | undefined) {
  if (!plan) return [];
  return OPS_PAGES.filter((p) => canInShop(role, plan, p.capability));
}

// First operational page the role can open (orders for managers and up).
export function opsHref(restaurantId: Id<"restaurants">, role: AccessRole | null | undefined, plan: Plan | undefined) {
  const first = opsPagesFor(role, plan)[0];
  return `/manage/${restaurantId}/${first?.segment ?? "orders"}`;
}

export function homeHref(restaurantId: Id<"restaurants">, role: AccessRole, plan: Plan) {
  return `/manage/${restaurantId}/${shopHomePage(role, plan)}`;
}

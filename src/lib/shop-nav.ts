import { Id } from "@/../convex/_generated/dataModel";
import { type AccessRole, type Capability } from "@/../convex/lib/roles";
import { canInShop, shopHomePage, type FeatureKey } from "@/../convex/lib/features";

// Operational pages, in the order they appear in the staff tab bar.
export const OPS_PAGES: { label: string; segment: string; capability: Capability }[] = [
  { label: "Waiter", segment: "orders", capability: "orders" },
  { label: "Kitchen", segment: "kitchen", capability: "kitchen" },
  { label: "Billing", segment: "billing", capability: "billing" },
  { label: "Cleaning", segment: "cleaning", capability: "cleaning" },
];

// Operational pages this role can open in a cafe with these features.
export function opsPagesFor(role: AccessRole | null | undefined, features: readonly FeatureKey[] | undefined) {
  if (!features) return [];
  return OPS_PAGES.filter((p) => canInShop(role, features, p.capability));
}

// First operational page the role can open (orders for managers and up).
export function opsHref(
  restaurantId: Id<"restaurants">,
  role: AccessRole | null | undefined,
  features: readonly FeatureKey[] | undefined
) {
  const first = opsPagesFor(role, features)[0];
  return `/manage/${restaurantId}/${first?.segment ?? "orders"}`;
}

export function homeHref(restaurantId: Id<"restaurants">, role: AccessRole, features: readonly FeatureKey[]) {
  return `/manage/${restaurantId}/${shopHomePage(role, features)}`;
}

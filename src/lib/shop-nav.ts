import { Id } from "@/../convex/_generated/dataModel";
import { can, homePage, type AccessRole, type Capability } from "@/../convex/lib/roles";

// Operational pages, in the order they appear in the staff tab bar.
export const OPS_PAGES: { label: string; segment: string; capability: Capability }[] = [
  { label: "Waiter", segment: "orders", capability: "orders" },
  { label: "Kitchen", segment: "kitchen", capability: "kitchen" },
  { label: "Billing", segment: "billing", capability: "billing" },
  { label: "Cleaning", segment: "cleaning", capability: "cleaning" },
];

export function opsPagesFor(role: AccessRole | null | undefined) {
  return OPS_PAGES.filter((p) => can(role, p.capability));
}

// First operational page the role can open (orders for managers and up).
export function opsHref(restaurantId: Id<"restaurants">, role: AccessRole | null | undefined) {
  const first = opsPagesFor(role)[0];
  return `/manage/${restaurantId}/${first?.segment ?? "orders"}`;
}

export function homeHref(restaurantId: Id<"restaurants">, role: AccessRole) {
  return `/manage/${restaurantId}/${homePage(role)}`;
}

// Subscription plans a super admin assigns to each cafe. Shared by Convex
// functions and the Next.js UI, so keep it free of Convex server imports.
//
//   menu     customers can only view the menu; owner and managers keep the
//            menu, offers, tables/QR codes, staff (managers) and settings
//   billing  everything: QR ordering, staff roles, dashboard, billing
//   gst      billing plus GST on bills
//
// Moving a cafe to a smaller plan hides features but keeps their data.
import { v } from "convex/values";
import {
  SHOP_ROLES,
  can,
  canManageRole,
  homePage,
  type AccessRole,
  type Capability,
  type ShopRole,
} from "./roles";

export const PLANS = ["menu", "billing", "gst"] as const;
export type Plan = (typeof PLANS)[number];

export const planValidator = v.union(v.literal("menu"), v.literal("billing"), v.literal("gst"));

// Cafes created before plans existed have no plan stored and use this.
export const DEFAULT_PLAN: Plan = "billing";

export const PLAN_LABELS: Record<Plan, string> = {
  menu: "Menu only",
  billing: "Billing",
  gst: "GST billing",
};

export const PLAN_DESCRIPTIONS: Record<Plan, string> = {
  menu: "Customers scan and view the menu. No ordering, staff roles or billing.",
  billing: "QR ordering, waiter, kitchen, cashier and cleaner roles, dashboard and billing.",
  gst: "Everything in Billing, plus GST on bills and receipts.",
};

const ALL_CAPABILITIES: readonly Capability[] = [
  "dashboard",
  "orders",
  "kitchen",
  "billing",
  "cleaning",
  "menu",
  "tables",
  "staff",
  "settings",
];

const PLAN_CAPABILITIES: Record<Plan, readonly Capability[]> = {
  menu: ["menu", "tables", "staff", "settings"],
  billing: ALL_CAPABILITIES,
  gst: ALL_CAPABILITIES,
};

// Staff roles a cafe on this plan can have. Owners and super admins always
// have access.
const PLAN_STAFF_ROLES: Record<Plan, readonly ShopRole[]> = {
  menu: ["manager"],
  billing: SHOP_ROLES,
  gst: SHOP_ROLES,
};

export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && (PLANS as readonly string[]).includes(value);
}

export function planOf(restaurant: { plan?: string | null } | null | undefined): Plan {
  const plan = restaurant?.plan;
  return isPlan(plan) ? plan : DEFAULT_PLAN;
}

export function planIncludes(plan: Plan, capability: Capability): boolean {
  return PLAN_CAPABILITIES[plan].includes(capability);
}

export function planAllowsRole(plan: Plan, role: AccessRole): boolean {
  if (role === "super_admin" || role === "owner") return true;
  return PLAN_STAFF_ROLES[plan].includes(role);
}

// Customers can place orders from the QR menu.
export function planHasOrdering(plan: Plan): boolean {
  return plan !== "menu";
}

export function planHasGst(plan: Plan): boolean {
  return plan === "gst";
}

// GST applies only on the GST plan and when the cafe has switched it on.
// Their GST settings stay stored on other plans, just unused.
export function gstEnabledFor(restaurant: { plan?: string | null; gstEnabled?: boolean } | null | undefined): boolean {
  return !!restaurant?.gstEnabled && planHasGst(planOf(restaurant));
}

// The role allows it and the cafe's plan includes it.
export function canInShop(
  role: AccessRole | null | undefined,
  plan: Plan,
  capability: Capability
): boolean {
  return !!role && planAllowsRole(plan, role) && can(role, capability) && planIncludes(plan, capability);
}

export function canManageRoleInShop(
  actor: AccessRole | null | undefined,
  plan: Plan,
  target: ShopRole
): boolean {
  return canManageRole(actor, target) && PLAN_STAFF_ROLES[plan].includes(target);
}

// Page each role lands on in this cafe. Menu-only cafes have no dashboard,
// so everyone starts on the menu.
export function shopHomePage(role: AccessRole, plan: Plan): string {
  const page = homePage(role);
  if (page === "dashboard" && !planIncludes(plan, "dashboard")) return "menu";
  return page;
}

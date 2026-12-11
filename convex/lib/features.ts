// Features a super admin switches on per cafe. Shared by Convex functions and
// the Next.js UI, so keep it free of Convex server imports.
//
// Every cafe always has the base: menu editor, tables and QR codes, the
// customer QR menu, cafe settings and the owner login. Everything else is a
// feature below. Access is "the role allows it and the cafe has the feature".
// Removing a feature hides it but keeps its data.
import { v } from "convex/values";
import { can, canManageRole, homePage, type AccessRole, type Capability, type ShopRole } from "./roles";

export const FEATURE_KEYS = [
  "offers",
  "promoBanners",
  "foodPhotos",
  "itemOptions",
  "orders",
  "itemNotes",
  "serviceCalls",
  "staffOrdering",
  "tableTransfer",
  "kitchen",
  "kotIntegration",
  "billing",
  "gst",
  "thermalPrinting",
  "dashboard",
  "expenses",
  "staff",
  "cleaning",
  "feedback",
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const featureKeyValidator = v.union(
  v.literal("offers"),
  v.literal("promoBanners"),
  v.literal("foodPhotos"),
  v.literal("itemOptions"),
  v.literal("orders"),
  v.literal("itemNotes"),
  v.literal("serviceCalls"),
  v.literal("staffOrdering"),
  v.literal("tableTransfer"),
  v.literal("kotIntegration"),
  v.literal("thermalPrinting"),
  v.literal("kitchen"),
  v.literal("billing"),
  v.literal("gst"),
  v.literal("dashboard"),
  v.literal("expenses"),
  v.literal("staff"),
  v.literal("cleaning"),
  v.literal("feedback")
);

export type FeatureGroup = "Customer menu" | "Ordering" | "Billing" | "Insights" | "Team";

export type FeatureInfo = {
  key: FeatureKey;
  label: string;
  description: string;
  group: FeatureGroup;
  // Features that must also be on for this one to work.
  requires: readonly FeatureKey[];
};

export const FEATURES: readonly FeatureInfo[] = [
  {
    key: "offers",
    label: "Offers & combos",
    description: "Offers & Combos page; offers and combos on the customer menu.",
    group: "Customer menu",
    requires: [],
  },
  {
    key: "promoBanners",
    label: "Promo banners",
    description: "Offers strip and featured-dish banner above the food list.",
    group: "Customer menu",
    requires: [],
  },
  {
    key: "foodPhotos",
    label: "Food photos",
    description: "Dish photos on the customer menu, order and tracking screens.",
    group: "Customer menu",
    requires: [],
  },
  {
    key: "itemOptions",
    label: "Variants & add-ons",
    description: "Half/Full or sizes with their own prices, and paid extras like extra cheese.",
    group: "Customer menu",
    requires: [],
  },
  {
    key: "orders",
    label: "QR ordering & order board",
    description: "Customers order from their phone and track it; waiter board to accept and serve.",
    group: "Ordering",
    requires: [],
  },
  {
    key: "itemNotes",
    label: "Special instructions",
    description: "Guests add a note per dish (\"less spicy\") from suggestions or their own words.",
    group: "Ordering",
    requires: ["orders"],
  },
  {
    key: "serviceCalls",
    label: "Call waiter & ask for bill",
    description: "Guests call a waiter or ask for the bill from their phone; staff see it on the order board.",
    group: "Ordering",
    requires: ["orders"],
  },
  {
    key: "staffOrdering",
    label: "Waiter order taking",
    description: "Waiters take orders at the table on their phone, including straight from a guest's call.",
    group: "Ordering",
    requires: ["orders"],
  },
  {
    key: "tableTransfer",
    label: "Change & merge tables",
    description: "Move a table's open orders to another table, or merge two tables into one bill.",
    group: "Ordering",
    requires: ["orders"],
  },
  {
    key: "kitchen",
    label: "Kitchen display",
    description: "Kitchen screen to mark orders preparing and ready.",
    group: "Ordering",
    requires: ["orders"],
  },
  {
    key: "kotIntegration",
    label: "External KOT system",
    description: "Send every accepted order as a kitchen ticket (KOT) to the cafe's existing KOT/POS system.",
    group: "Ordering",
    requires: ["orders"],
  },
  {
    key: "billing",
    label: "Billing & payments",
    description: "Cash/UPI/card payments, bill numbers, receipts, day close and export.",
    group: "Billing",
    requires: ["orders"],
  },
  {
    key: "gst",
    label: "GST billing",
    description: "CGST + SGST split, HSN/SAC codes, GST invoices and GST settings.",
    group: "Billing",
    requires: ["billing"],
  },
  {
    key: "thermalPrinting",
    label: "Thermal printing (ESC/POS)",
    description: "Print bills and kitchen tickets (KOT) on 58/80 mm thermal printers over USB or Bluetooth.",
    group: "Billing",
    requires: ["orders"],
  },
  {
    key: "dashboard",
    label: "Dashboard & analytics",
    description: "Home dashboard, daily report and analytics.",
    group: "Insights",
    requires: ["billing"],
  },
  {
    key: "expenses",
    label: "Expenses",
    description: "Record expenses and see profit on the dashboard.",
    group: "Insights",
    requires: ["dashboard"],
  },
  {
    key: "staff",
    label: "Staff management",
    description: "Staff page and logins for managers and the staff roles below.",
    group: "Team",
    requires: [],
  },
  {
    key: "cleaning",
    label: "Table cleaning",
    description: "Cleaning board for marking tables clean.",
    group: "Team",
    requires: [],
  },
  {
    key: "feedback",
    label: "Feedback & ratings",
    description: "Guests rate their visit from the QR menu; owners see ratings and comments.",
    group: "Insights",
    requires: [],
  },
];

export const FEATURE_GROUPS: readonly FeatureGroup[] = ["Customer menu", "Ordering", "Billing", "Insights", "Team"];

const FEATURE_BY_KEY = Object.fromEntries(FEATURES.map((f) => [f.key, f])) as Record<FeatureKey, FeatureInfo>;

export function featureInfo(key: FeatureKey): FeatureInfo {
  return FEATURE_BY_KEY[key];
}

export function isFeatureKey(value: unknown): value is FeatureKey {
  return typeof value === "string" && (FEATURE_KEYS as readonly string[]).includes(value);
}

// ---- Choosing features ------------------------------------------------------

// Adds what the chosen features need and returns them in a stable order.
export function withRequirements(features: Iterable<FeatureKey>): FeatureKey[] {
  const chosen = new Set<FeatureKey>();
  const add = (key: FeatureKey) => {
    if (chosen.has(key)) return;
    chosen.add(key);
    FEATURE_BY_KEY[key].requires.forEach(add);
  };
  for (const key of features) add(key);
  return FEATURE_KEYS.filter((k) => chosen.has(k));
}

// Turning one feature on or off, keeping the set consistent: on also turns
// on what it needs; off also turns off everything that needs it.
export function toggleFeature(current: readonly FeatureKey[], key: FeatureKey, on: boolean): FeatureKey[] {
  if (on) return withRequirements([...current, key]);
  const removed = new Set<FeatureKey>([key]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of FEATURES) {
      if (!removed.has(f.key) && f.requires.some((r) => removed.has(r))) {
        removed.add(f.key);
        changed = true;
      }
    }
  }
  return FEATURE_KEYS.filter((k) => current.includes(k) && !removed.has(k));
}

// Features that would also go if `key` were switched off.
export function dependents(key: FeatureKey): FeatureKey[] {
  const remaining = toggleFeature(FEATURE_KEYS, key, false);
  return FEATURE_KEYS.filter((k) => k !== key && !remaining.includes(k));
}

// Optional extras chosen on top of any plan ("with or without photos"),
// priced on their own. Plans never include them.
export const PLAN_ADDONS: readonly FeatureKey[] = ["foodPhotos"];
const PLAN_FEATURES = FEATURE_KEYS.filter((k) => !PLAN_ADDONS.includes(k));

export const PRESETS: readonly { id: string; label: string; features: readonly FeatureKey[] }[] = [
  { id: "menu", label: "Basic", features: ["offers", "promoBanners", "itemOptions", "feedback"] },
  { id: "billing", label: "Elite", features: PLAN_FEATURES.filter((k) => k !== "gst") },
  { id: "all", label: "Business", features: PLAN_FEATURES },
];

// ---- Plan upgrades ----------------------------------------------------------

type Plan = { id: string; label: string; features: FeatureKey[] };

// The biggest preset the cafe fully has, or "Custom" when it has none.
export function currentPlanLabel(features: readonly FeatureKey[]): string {
  let label = "Custom";
  for (const preset of PRESETS) {
    if (preset.features.every((k) => features.includes(k))) label = preset.label;
  }
  return label;
}

export function planById(id: string) {
  return PRESETS.find((p) => p.id === id) ?? null;
}

// The cafe's features after moving to a plan, optionally with food photos.
// Features the cafe already has are always kept, so an upgrade never takes
// anything away (choosing "without photos" keeps photos it already has).
export function featuresAfterUpgrade(
  features: readonly FeatureKey[],
  planId: string,
  withPhotos = false
): FeatureKey[] {
  const plan = planById(planId);
  return withRequirements([
    ...features,
    ...(plan?.features ?? []),
    ...(withPhotos ? (["foodPhotos"] as FeatureKey[]) : []),
  ]);
}

// Whether this choice would add something (plans only go up:
// Basic -> Elite -> Business). Staying on the current plan and adding
// photos counts.
export function isUpgrade(features: readonly FeatureKey[], planId: string, withPhotos = false): boolean {
  if (!planById(planId)) return false;
  return featuresAfterUpgrade(features, planId, withPhotos).some((k) => !features.includes(k));
}

// Every plan with where the cafe stands on it, for the owner's plan picker.
export function planLadder(features: readonly FeatureKey[]): (Plan & { status: "current" | "included" | "upgrade" })[] {
  const current = currentPlanLabel(features);
  return PRESETS.map((p) => ({
    id: p.id,
    label: p.label,
    features: featuresAfterUpgrade(features, p.id),
    status: p.label === current ? "current" : isUpgrade(features, p.id) ? "upgrade" : "included",
  }));
}

// ---- A cafe's features ------------------------------------------------------

type RestaurantFeatureFields = {
  features?: readonly string[] | null;
  // Older settings, read only when `features` has not been saved yet.
  plan?: string | null;
  showPromoBanners?: boolean | null;
  showItemImages?: boolean | null;
};

// The cafe's features. Cafes saved before features existed get them from
// their old plan: menu only, billing (everything but GST), or GST billing.
export function featuresOf(restaurant: RestaurantFeatureFields | null | undefined): FeatureKey[] {
  if (!restaurant) return [];
  if (restaurant.features) return withRequirements(restaurant.features.filter(isFeatureKey));

  const legacy: FeatureKey[] =
    restaurant.plan === "menu"
      ? ["offers", "promoBanners", "foodPhotos"]
      : restaurant.plan === "gst"
        ? [...FEATURE_KEYS]
        : FEATURE_KEYS.filter((k) => k !== "gst");
  return withRequirements(
    legacy.filter(
      (k) =>
        !(k === "promoBanners" && restaurant.showPromoBanners === false) &&
        !(k === "foodPhotos" && restaurant.showItemImages === false)
    )
  );
}

export function hasFeature(features: readonly FeatureKey[], key: FeatureKey): boolean {
  return features.includes(key);
}

// GST applies only with the GST feature and GST switched on in settings.
// Their GST settings stay stored without the feature, just unused.
export function gstEnabledFor(restaurant: (RestaurantFeatureFields & { gstEnabled?: boolean }) | null | undefined) {
  return !!restaurant?.gstEnabled && hasFeature(featuresOf(restaurant), "gst");
}

// ---- Access -----------------------------------------------------------------

// Feature needed for each role capability; null = part of the base.
const CAPABILITY_FEATURE: Record<Capability, FeatureKey | null> = {
  dashboard: "dashboard",
  orders: "orders",
  kitchen: "kitchen",
  billing: "billing",
  cleaning: "cleaning",
  menu: null,
  // Stock goes down when orders are accepted, so it needs QR ordering.
  stock: "orders",
  tables: null,
  staff: "staff",
  settings: null,
  service: "serviceCalls",
  takeOrders: "staffOrdering",
  moveTables: "tableTransfer",
  feedback: "feedback",
};

// Features a staff role needs to be usable at a cafe. Every staff login
// comes from the Staff page, so all of them need Staff management.
const ROLE_FEATURES: Record<ShopRole, readonly FeatureKey[]> = {
  manager: ["staff"],
  waiter: ["staff", "orders"],
  kitchen: ["staff", "kitchen"],
  cashier: ["staff", "billing"],
  cleaner: ["staff", "cleaning"],
};

export function capabilityAvailable(features: readonly FeatureKey[], capability: Capability): boolean {
  const needed = CAPABILITY_FEATURE[capability];
  return needed === null || features.includes(needed);
}

export function roleAvailable(features: readonly FeatureKey[], role: AccessRole): boolean {
  if (role === "super_admin" || role === "owner") return true;
  return ROLE_FEATURES[role].every((f) => features.includes(f));
}

// The role allows it and the cafe has the feature for it.
export function canInShop(
  role: AccessRole | null | undefined,
  features: readonly FeatureKey[],
  capability: Capability
): boolean {
  return !!role && roleAvailable(features, role) && can(role, capability) && capabilityAvailable(features, capability);
}

export function canManageRoleInShop(
  actor: AccessRole | null | undefined,
  features: readonly FeatureKey[],
  target: ShopRole
): boolean {
  return canManageRole(actor, target) && canInShop(actor, features, "staff") && roleAvailable(features, target);
}

// Page each role lands on. Without the dashboard, owners and managers start
// on the order board if the cafe has one, otherwise on the menu.
export function shopHomePage(role: AccessRole, features: readonly FeatureKey[]): string {
  const page = homePage(role);
  if (page !== "dashboard" || features.includes("dashboard")) return page;
  return features.includes("orders") ? "orders" : "menu";
}

// ---- Pricing ----------------------------------------------------------------

// Starting monthly prices (INR) until a super admin saves their own on the
// Pricing screen (functions/pricing.ts).
export const DEFAULT_BASE_PRICE = 499;
export const DEFAULT_FEATURE_PRICES: Record<FeatureKey, number> = {
  offers: 99,
  promoBanners: 49,
  foodPhotos: 49,
  itemOptions: 99,
  orders: 499,
  itemNotes: 49,
  serviceCalls: 99,
  staffOrdering: 199,
  tableTransfer: 49,
  kotIntegration: 199,
  thermalPrinting: 149,
  kitchen: 199,
  billing: 399,
  gst: 199,
  dashboard: 299,
  expenses: 99,
  staff: 199,
  cleaning: 99,
  feedback: 99,
};

// Fixed monthly price of each plan (keyed by PRESETS id). A cafe on a plan
// pays this plus the feature price of anything it has beyond the plan.
export const DEFAULT_PLAN_PRICES: Record<string, number> = { menu: 499, billing: 1999, all: 2499 };

export type Pricing = {
  currency: string;
  basePrice: number;
  featurePrices: Record<FeatureKey, number>;
  planPrices: Record<string, number>;
};

export const DEFAULT_PRICING: Pricing = {
  currency: "INR",
  basePrice: DEFAULT_BASE_PRICE,
  featurePrices: DEFAULT_FEATURE_PRICES,
  planPrices: DEFAULT_PLAN_PRICES,
};

// The biggest plan the cafe fully has costs its fixed price, plus extras
// (like food photos). With no full plan: base price plus each feature.
export function monthlyPrice(features: readonly FeatureKey[], pricing: Pricing): number {
  let plan: (typeof PRESETS)[number] | null = null;
  for (const preset of PRESETS) {
    if (preset.features.every((k) => features.includes(k))) plan = preset;
  }
  const planPrice = plan ? pricing.planPrices[plan.id] : undefined;
  if (!plan || planPrice === undefined) {
    return features.reduce((sum, key) => sum + (pricing.featurePrices[key] ?? 0), pricing.basePrice);
  }
  const covered = withRequirements(plan.features);
  return features
    .filter((key) => !covered.includes(key))
    .reduce((sum, key) => sum + (pricing.featurePrices[key] ?? 0), planPrice);
}

// The plans with their monthly price, for the public landing page. Only plan
// totals are shown there, not the price of each feature.
export function planPrices(pricing: Pricing) {
  return PRESETS.map((p) => {
    const features = withRequirements(p.features);
    return { id: p.id, label: p.label, monthlyPrice: monthlyPrice(features, pricing), features };
  });
}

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
  "orders",
  "kitchen",
  "billing",
  "gst",
  "dashboard",
  "expenses",
  "staff",
  "cleaning",
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const featureKeyValidator = v.union(
  v.literal("offers"),
  v.literal("promoBanners"),
  v.literal("foodPhotos"),
  v.literal("orders"),
  v.literal("kitchen"),
  v.literal("billing"),
  v.literal("gst"),
  v.literal("dashboard"),
  v.literal("expenses"),
  v.literal("staff"),
  v.literal("cleaning")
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
    key: "orders",
    label: "QR ordering & order board",
    description: "Customers order from their phone and track it; waiter board to accept and serve.",
    group: "Ordering",
    requires: [],
  },
  {
    key: "kitchen",
    label: "Kitchen display",
    description: "Kitchen screen to mark orders preparing and ready.",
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
    description: "GST on bills and receipts, GST invoices and GST settings.",
    group: "Billing",
    requires: ["billing"],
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

export const PRESETS: readonly { id: string; label: string; features: readonly FeatureKey[] }[] = [
  { id: "menu", label: "Menu only", features: ["offers", "promoBanners", "foodPhotos"] },
  { id: "billing", label: "Billing", features: FEATURE_KEYS.filter((k) => k !== "gst") },
  { id: "all", label: "Everything", features: FEATURE_KEYS },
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

// The next preset up (Menu only -> Billing -> Everything). Features the cafe
// already has are always kept, so an upgrade never takes anything away.
// Null when the cafe already has everything.
export function nextPlan(features: readonly FeatureKey[]): Plan | null {
  for (const preset of PRESETS) {
    if (preset.features.every((k) => features.includes(k))) continue;
    return { id: preset.id, label: preset.label, features: withRequirements([...features, ...preset.features]) };
  }
  return null;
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
  tables: null,
  staff: "staff",
  settings: null,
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
  orders: 499,
  kitchen: 199,
  billing: 399,
  gst: 199,
  dashboard: 299,
  expenses: 99,
  staff: 199,
  cleaning: 99,
};

export type Pricing = { currency: string; basePrice: number; featurePrices: Record<FeatureKey, number> };

export const DEFAULT_PRICING: Pricing = {
  currency: "INR",
  basePrice: DEFAULT_BASE_PRICE,
  featurePrices: DEFAULT_FEATURE_PRICES,
};

export function monthlyPrice(features: readonly FeatureKey[], pricing: Pricing): number {
  return features.reduce((sum, key) => sum + (pricing.featurePrices[key] ?? 0), pricing.basePrice);
}

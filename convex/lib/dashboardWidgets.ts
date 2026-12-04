// Cards an owner sees on the Home dashboard, chosen per cafe at onboarding
// (and later by a super admin). Shared by Convex functions and the Next.js
// UI, so keep it free of Convex server imports.
//
// The hero card (today's revenue, Live Orders, Daily Report) is always shown.
// A widget that needs a feature the cafe does not have stays hidden even if
// it was chosen, and comes back when the feature is switched on.
import { v } from "convex/values";
import type { FeatureKey } from "./features";

export const DASHBOARD_WIDGET_KEYS = [
  "revenue",
  "orders",
  "avgOrderValue",
  "outOfStock",
  "expenses",
  "payments",
  "tables",
  "salesAnalytics",
] as const;
export type DashboardWidgetKey = (typeof DASHBOARD_WIDGET_KEYS)[number];

export const dashboardWidgetValidator = v.union(
  v.literal("revenue"),
  v.literal("orders"),
  v.literal("avgOrderValue"),
  v.literal("outOfStock"),
  v.literal("expenses"),
  v.literal("payments"),
  v.literal("tables"),
  v.literal("salesAnalytics")
);

export type DashboardWidgetInfo = {
  key: DashboardWidgetKey;
  label: string;
  description: string;
  // Cafe feature this widget needs, if any.
  requires?: FeatureKey;
};

export const DASHBOARD_WIDGETS: readonly DashboardWidgetInfo[] = [
  { key: "revenue", label: "Today's revenue", description: "Money collected today." },
  { key: "orders", label: "Orders today", description: "Order count and how many are still active." },
  { key: "avgOrderValue", label: "Average order value", description: "Average bill size today." },
  {
    key: "outOfStock",
    label: "Out of stock",
    description: "Items marked unavailable, with a quick in/out of stock switch.",
  },
  {
    key: "expenses",
    label: "Expense tracker",
    description: "Today's expenses and net balance, with a log to add and remove expenses.",
    requires: "expenses",
  },
  {
    key: "payments",
    label: "Payments",
    description: "Collected vs unpaid, and the cash / UPI / card split.",
  },
  { key: "tables", label: "Table occupancy", description: "Occupied, free and to-clean tables." },
  {
    key: "salesAnalytics",
    label: "Sales analytics",
    description: "Weekly revenue chart, top-selling items and daily orders.",
  },
];

const WIDGET_BY_KEY = Object.fromEntries(DASHBOARD_WIDGETS.map((w) => [w.key, w])) as Record<
  DashboardWidgetKey,
  DashboardWidgetInfo
>;

export function dashboardWidgetInfo(key: DashboardWidgetKey): DashboardWidgetInfo {
  return WIDGET_BY_KEY[key];
}

function isDashboardWidgetKey(value: unknown): value is DashboardWidgetKey {
  return typeof value === "string" && (DASHBOARD_WIDGET_KEYS as readonly string[]).includes(value);
}

// What a cafe gets when nobody has chosen yet: everything except the
// average order value, which is what the dashboard showed before widgets.
export const DEFAULT_DASHBOARD_WIDGETS: readonly DashboardWidgetKey[] = DASHBOARD_WIDGET_KEYS.filter(
  (k) => k !== "avgOrderValue"
);

// The widgets chosen for a cafe, in display order.
export function chosenDashboardWidgets(
  restaurant: { dashboardWidgets?: readonly string[] | null } | null | undefined
): DashboardWidgetKey[] {
  const saved = restaurant?.dashboardWidgets;
  if (!saved) return [...DEFAULT_DASHBOARD_WIDGETS];
  return DASHBOARD_WIDGET_KEYS.filter((k) => saved.includes(k));
}

// Chosen widgets the cafe can show with its current features.
export function visibleDashboardWidgets(
  chosen: readonly DashboardWidgetKey[],
  features: readonly FeatureKey[]
): DashboardWidgetKey[] {
  return chosen.filter((k) => {
    const needs = WIDGET_BY_KEY[k].requires;
    return !needs || features.includes(needs);
  });
}

// Cleans a list from a form or mutation: known keys only, display order.
export function normalizeDashboardWidgets(widgets: readonly string[]): DashboardWidgetKey[] {
  return DASHBOARD_WIDGET_KEYS.filter((k) => widgets.some((w) => isDashboardWidgetKey(w) && w === k));
}

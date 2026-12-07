import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRICING,
  FEATURE_KEYS,
  PRESETS,
  canInShop,
  canManageRoleInShop,
  dependents,
  featuresOf,
  gstEnabledFor,
  monthlyPrice,
  roleAvailable,
  shopHomePage,
  toggleFeature,
  withRequirements,
  type FeatureKey,
} from "../convex/lib/features";
import { SHOP_ROLES } from "../convex/lib/roles";

const ALL = [...FEATURE_KEYS];
const preset = (id: string) => [...PRESETS.find((p) => p.id === id)!.features];

describe("dependencies", () => {
  it("adds what a feature needs", () => {
    expect(withRequirements(["gst"])).toEqual(["orders", "billing", "gst"]);
    expect(withRequirements(["expenses"])).toEqual(["orders", "billing", "dashboard", "expenses"]);
    expect(withRequirements(["kitchen"])).toEqual(["orders", "kitchen"]);
  });

  it("turning a feature on adds its requirements", () => {
    expect(toggleFeature([], "kitchen", true)).toEqual(["orders", "kitchen"]);
  });

  it("turning a feature off removes what needs it", () => {
    expect(toggleFeature(ALL, "billing", false)).not.toContain("gst");
    expect(toggleFeature(ALL, "billing", false)).not.toContain("dashboard");
    expect(toggleFeature(ALL, "billing", false)).not.toContain("expenses");
    expect(toggleFeature(ALL, "billing", false)).toContain("kitchen");
    expect(dependents("orders").sort()).toEqual(["billing", "dashboard", "expenses", "gst", "itemNotes", "kitchen", "kotIntegration", "serviceCalls", "staffOrdering", "tableTransfer", "thermalPrinting"].sort());
    expect(dependents("staff")).toEqual([]);
  });

  it("every preset is already consistent", () => {
    for (const p of PRESETS) expect(withRequirements(p.features)).toEqual([...p.features]);
  });
});

describe("featuresOf", () => {
  it("uses saved features, adding anything they need", () => {
    expect(featuresOf({ features: ["gst"] })).toEqual(["orders", "billing", "gst"]);
    expect(featuresOf({ features: ["not-a-feature", "staff"] })).toEqual(["staff"]);
  });

  it("maps cafes saved before features from their old plan", () => {
    expect(featuresOf({ plan: "menu" })).toEqual(["offers", "promoBanners", "foodPhotos"]);
    expect(featuresOf({ plan: "gst" })).toEqual(ALL);
    expect(featuresOf({})).toEqual(ALL.filter((k) => k !== "gst")); // no plan = Billing
    expect(featuresOf({ plan: "billing", showPromoBanners: false })).not.toContain("promoBanners");
    expect(featuresOf({ plan: "menu", showItemImages: false })).toEqual(["offers", "promoBanners"]);
    expect(featuresOf(null)).toEqual([]);
  });

  it("charges GST only with the GST feature and GST switched on", () => {
    expect(gstEnabledFor({ features: ["gst"], gstEnabled: true })).toBe(true);
    expect(gstEnabledFor({ features: ["billing"], gstEnabled: true })).toBe(false);
    expect(gstEnabledFor({ features: ["gst"], gstEnabled: false })).toBe(false);
  });
});

describe("access", () => {
  const menuOnly = preset("menu") as FeatureKey[];

  it("always allows the base: menu, tables, settings", () => {
    for (const c of ["menu", "tables", "settings"] as const) {
      expect(canInShop("owner", [], c)).toBe(true);
      expect(canInShop("manager", ["staff"], c)).toBe(true);
    }
  });

  it("ties each page to its feature", () => {
    expect(canInShop("owner", menuOnly, "orders")).toBe(false);
    expect(canInShop("owner", menuOnly, "dashboard")).toBe(false);
    expect(canInShop("owner", ["orders"], "orders")).toBe(true);
    expect(canInShop("owner", ["orders"], "kitchen")).toBe(false);
    expect(canInShop("owner", ["orders", "kitchen"], "kitchen")).toBe(true);
    expect(canInShop("owner", ["staff"], "staff")).toBe(true);
    expect(canInShop("owner", [], "staff")).toBe(false);
  });

  it("gives staff roles access only with Staff management and their own feature", () => {
    expect(roleAvailable(ALL, "waiter")).toBe(true);
    expect(roleAvailable(ALL.filter((k) => k !== "staff"), "waiter")).toBe(false);
    expect(roleAvailable(["staff"], "waiter")).toBe(false);
    expect(roleAvailable(["staff", "orders"], "waiter")).toBe(true);
    expect(roleAvailable(["staff", "orders", "billing"], "cashier")).toBe(true);
    expect(roleAvailable(["staff", "cleaning"], "cleaner")).toBe(true);
    expect(roleAvailable(["staff"], "manager")).toBe(true);
    expect(roleAvailable([], "owner")).toBe(true);
    expect(canInShop("waiter", ["orders"], "orders")).toBe(false); // no Staff management
  });

  it("lets owners add only the roles the cafe's features cover", () => {
    const features: FeatureKey[] = ["staff", "orders", "kitchen"];
    const allowed = SHOP_ROLES.filter((r) => canManageRoleInShop("owner", features, r));
    expect(allowed).toEqual(["manager", "waiter", "kitchen"]);
    expect(SHOP_ROLES.filter((r) => canManageRoleInShop("owner", menuOnly, r))).toEqual([]);
  });

  it("sends owners to the dashboard, the order board or the menu", () => {
    expect(shopHomePage("owner", ALL)).toBe("dashboard");
    expect(shopHomePage("owner", ["orders"])).toBe("orders");
    expect(shopHomePage("manager", menuOnly)).toBe("menu");
    expect(shopHomePage("kitchen", ALL)).toBe("kitchen");
  });
});

describe("pricing", () => {
  it("adds the base price and each feature's price", () => {
    const pricing = { ...DEFAULT_PRICING, basePrice: 500, featurePrices: { ...DEFAULT_PRICING.featurePrices, offers: 100, staff: 200 } };
    expect(monthlyPrice([], pricing)).toBe(500);
    expect(monthlyPrice(["offers", "staff"], pricing)).toBe(800);
  });
});

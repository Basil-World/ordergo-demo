import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLAN,
  canInShop,
  canManageRoleInShop,
  gstEnabledFor,
  planAllowsRole,
  planHasGst,
  planHasOrdering,
  planOf,
  shopHomePage,
} from "../convex/lib/plans";
import { SHOP_ROLES, type Capability } from "../convex/lib/roles";

const MENU_PLAN_CAPABILITIES: Capability[] = ["menu", "tables", "staff", "settings"];
const ORDER_CAPABILITIES: Capability[] = ["dashboard", "orders", "kitchen", "billing", "cleaning"];

describe("planOf", () => {
  it("puts cafes without a plan on Billing", () => {
    expect(DEFAULT_PLAN).toBe("billing");
    expect(planOf({})).toBe("billing");
    expect(planOf(null)).toBe("billing");
    expect(planOf({ plan: "something-else" })).toBe("billing");
    expect(planOf({ plan: "menu" })).toBe("menu");
  });
});

describe("menu-only plan", () => {
  it("gives owners and managers only menu, tables, staff and settings", () => {
    for (const role of ["owner", "manager", "super_admin"] as const) {
      for (const c of MENU_PLAN_CAPABILITIES) expect(canInShop(role, "menu", c)).toBe(true);
      for (const c of ORDER_CAPABILITIES) expect(canInShop(role, "menu", c)).toBe(false);
    }
  });

  it("has no waiter, kitchen, cashier or cleaner access", () => {
    for (const role of ["waiter", "kitchen", "cashier", "cleaner"] as const) {
      expect(planAllowsRole("menu", role)).toBe(false);
      for (const c of [...MENU_PLAN_CAPABILITIES, ...ORDER_CAPABILITIES]) {
        expect(canInShop(role, "menu", c)).toBe(false);
      }
    }
  });

  it("lets owners add managers only", () => {
    for (const target of SHOP_ROLES) {
      expect(canManageRoleInShop("owner", "menu", target)).toBe(target === "manager");
    }
    expect(canManageRoleInShop("manager", "menu", "waiter")).toBe(false);
  });

  it("takes no orders, charges no GST and starts on the menu page", () => {
    expect(planHasOrdering("menu")).toBe(false);
    expect(planHasGst("menu")).toBe(false);
    expect(shopHomePage("owner", "menu")).toBe("menu");
    expect(shopHomePage("manager", "menu")).toBe("menu");
  });
});

describe("billing and GST plans", () => {
  it("keep every role's usual access", () => {
    for (const plan of ["billing", "gst"] as const) {
      expect(planHasOrdering(plan)).toBe(true);
      expect(canInShop("waiter", plan, "orders")).toBe(true);
      expect(canInShop("kitchen", plan, "kitchen")).toBe(true);
      expect(canInShop("cashier", plan, "billing")).toBe(true);
      expect(canInShop("cleaner", plan, "cleaning")).toBe(true);
      expect(canInShop("manager", plan, "dashboard")).toBe(true);
      expect(canInShop("waiter", plan, "billing")).toBe(false);
      expect(shopHomePage("manager", plan)).toBe("dashboard");
      expect(shopHomePage("kitchen", plan)).toBe("kitchen");
      for (const target of SHOP_ROLES.filter((r) => r !== "manager")) {
        expect(canManageRoleInShop("manager", plan, target)).toBe(true);
      }
    }
  });

  it("charge GST only on the GST plan with GST switched on", () => {
    expect(gstEnabledFor({ plan: "gst", gstEnabled: true })).toBe(true);
    expect(gstEnabledFor({ plan: "gst", gstEnabled: false })).toBe(false);
    expect(gstEnabledFor({ plan: "billing", gstEnabled: true })).toBe(false);
    expect(gstEnabledFor({ gstEnabled: true })).toBe(false); // no plan = Billing
    expect(gstEnabledFor({ plan: "menu", gstEnabled: true })).toBe(false);
  });
});

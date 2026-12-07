import { describe, expect, it } from "vitest";
import {
  SHOP_ROLES,
  can,
  canManageRole,
  canSetOrderStatus,
  homePage,
  normalizeStaffRole,
  type AccessRole,
  type Capability,
} from "../convex/lib/roles";

const CAPABILITIES: Capability[] = [
  "dashboard", "orders", "kitchen", "billing", "cleaning", "menu", "stock", "tables", "staff", "settings",
];

// Expected access per role. Changing a role's powers should mean changing
// this table on purpose.
const EXPECTED: Record<Exclude<AccessRole, "super_admin" | "owner">, Capability[]> = {
  manager: CAPABILITIES,
  waiter: ["orders"],
  kitchen: ["kitchen", "stock"],
  cashier: ["billing"],
  cleaner: ["cleaning"],
};

describe("can", () => {
  it("gives super admins and owners every capability", () => {
    for (const role of ["super_admin", "owner"] as const) {
      for (const capability of CAPABILITIES) expect(can(role, capability)).toBe(true);
    }
  });

  it.each(Object.entries(EXPECTED))("gives %s exactly its own capabilities", (role, allowed) => {
    for (const capability of CAPABILITIES) {
      expect(can(role as AccessRole, capability)).toBe(allowed.includes(capability));
    }
  });

  it("gives no access without a role", () => {
    for (const capability of CAPABILITIES) {
      expect(can(null, capability)).toBe(false);
      expect(can(undefined, capability)).toBe(false);
    }
  });
});

describe("canManageRole", () => {
  it("lets only owners and super admins manage managers", () => {
    expect(canManageRole("owner", "manager")).toBe(true);
    expect(canManageRole("super_admin", "manager")).toBe(true);
    expect(canManageRole("manager", "manager")).toBe(false);
  });

  it("lets managers manage the other shop roles", () => {
    for (const target of SHOP_ROLES.filter((r) => r !== "manager")) {
      expect(canManageRole("manager", target)).toBe(true);
    }
  });

  it("does not let day-to-day staff manage anyone", () => {
    for (const actor of ["cashier", "waiter", "kitchen", "cleaner"] as const) {
      for (const target of SHOP_ROLES) expect(canManageRole(actor, target)).toBe(false);
    }
    expect(canManageRole(null, "waiter")).toBe(false);
  });
});

describe("canSetOrderStatus", () => {
  it("keeps kitchen to preparing and ready", () => {
    expect(canSetOrderStatus("kitchen", "preparing")).toBe(true);
    expect(canSetOrderStatus("kitchen", "ready")).toBe(true);
    expect(canSetOrderStatus("kitchen", "paid")).toBe(false);
    expect(canSetOrderStatus("kitchen", "cancelled")).toBe(false);
  });

  it("lets only cashiers, managers and above mark orders paid", () => {
    expect(canSetOrderStatus("cashier", "paid")).toBe(true);
    expect(canSetOrderStatus("manager", "paid")).toBe(true);
    expect(canSetOrderStatus("owner", "paid")).toBe(true);
    expect(canSetOrderStatus("waiter", "paid")).toBe(false);
  });

  it("gives cleaners no order actions", () => {
    for (const status of ["pending", "preparing", "ready", "served", "paid", "completed", "cancelled"] as const) {
      expect(canSetOrderStatus("cleaner", status)).toBe(false);
    }
  });
});

describe("homePage", () => {
  it("lands each role on a page it can use", () => {
    expect(homePage("waiter")).toBe("orders");
    expect(homePage("kitchen")).toBe("kitchen");
    expect(homePage("cashier")).toBe("billing");
    expect(homePage("cleaner")).toBe("cleaning");
    expect(homePage("manager")).toBe("dashboard");
  });
});

describe("normalizeStaffRole", () => {
  it("maps legacy roles", () => {
    expect(normalizeStaffRole("admin")).toBe("manager");
    expect(normalizeStaffRole("staff", "kitchen")).toBe("kitchen");
    expect(normalizeStaffRole("staff")).toBe("waiter");
    expect(normalizeStaffRole("cashier")).toBe("cashier");
  });
});

// Role model shared by Convex functions and the Next.js UI.
// Keep this file free of Convex server imports so the client can import it.
//
// Hierarchy:
//   super_admin (dev)            - everything, creates owners and shops
//   owner                        - every shop where restaurants.ownerEmail matches
//   manager                      - runs one shop, manages non-manager staff
//   cashier | waiter | kitchen | cleaner - day-to-day roles in one shop

export const SHOP_ROLES = ["manager", "cashier", "waiter", "kitchen", "cleaner"] as const;
export type ShopRole = (typeof SHOP_ROLES)[number];
export type AccessRole = "super_admin" | "owner" | ShopRole;

// Roles stored before the hierarchy change. Kept readable until the
// migrateStaffRoles migration has run on every deployment.
export type LegacyStaffRole = "admin" | "staff";
export type LegacySubrole = "waiter" | "kitchen" | "cashier";

export const ROLE_LABELS: Record<AccessRole, string> = {
  super_admin: "Super Admin",
  owner: "Owner",
  manager: "Manager",
  cashier: "Cashier",
  waiter: "Waiter",
  kitchen: "Kitchen",
  cleaner: "Cleaner",
};

export type Capability =
  | "dashboard" // dashboard + analytics
  | "orders" // waiter order board
  | "kitchen" // kitchen display
  | "billing" // billing, mark paid
  | "cleaning" // table cleaning board
  | "menu" // edit menu
  | "stock" // stock page: limited-stock counts
  | "tables" // create/delete tables, QR codes
  | "staff" // manage staff
  | "settings" // shop settings (name, GST, ...)
  | "service" // guests' "call waiter" / "ask for bill" requests
  | "takeOrders" // waiter enters an order for a table
  | "moveTables" // change or merge a table's orders
  | "feedback"; // guests' ratings and comments

const CAPABILITIES: Record<Capability, readonly ShopRole[]> = {
  dashboard: ["manager"],
  orders: ["manager", "waiter"],
  kitchen: ["manager", "kitchen"],
  billing: ["manager", "cashier"],
  cleaning: ["manager", "cleaner"],
  menu: ["manager"],
  stock: ["manager", "kitchen"],
  tables: ["manager"],
  staff: ["manager"],
  settings: ["manager"],
  service: ["manager", "waiter", "cashier"],
  takeOrders: ["manager", "waiter"],
  moveTables: ["manager", "waiter", "cashier"],
  feedback: ["manager"],
};

const isAboveShop = (role: AccessRole) => role === "super_admin" || role === "owner";

export function can(role: AccessRole | null | undefined, capability: Capability): boolean {
  if (!role) return false;
  if (isAboveShop(role)) return true;
  return CAPABILITIES[capability].includes(role);
}

// Managers handle cashier/waiter/kitchen/cleaner; only owners (and the
// super admin) appoint or change managers.
export function canManageRole(actor: AccessRole | null | undefined, target: ShopRole): boolean {
  if (!actor) return false;
  if (isAboveShop(actor)) return true;
  return actor === "manager" && target !== "manager";
}

export type OrderStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "served"
  | "paid"
  | "completed"
  | "cancelled";

// Which statuses each role may move an order to (undo included).
const ORDER_STATUS_BY_ROLE: Record<ShopRole, readonly OrderStatus[]> = {
  manager: ["pending", "preparing", "ready", "served", "paid", "completed", "cancelled"],
  waiter: ["pending", "preparing", "ready", "served", "completed", "cancelled"],
  kitchen: ["preparing", "ready"],
  cashier: ["completed", "paid"],
  cleaner: [],
};

export function canSetOrderStatus(role: AccessRole | null | undefined, status: OrderStatus): boolean {
  if (!role) return false;
  if (isAboveShop(role)) return true;
  return ORDER_STATUS_BY_ROLE[role].includes(status);
}

// Page each role lands on inside /manage/[restaurantId].
const HOME_PAGE: Record<AccessRole, string> = {
  super_admin: "dashboard",
  owner: "dashboard",
  manager: "dashboard",
  waiter: "orders",
  kitchen: "kitchen",
  cashier: "billing",
  cleaner: "cleaning",
};

export function homePage(role: AccessRole): string {
  return HOME_PAGE[role];
}

// Route segment under /manage/[restaurantId] -> capability needed.
// Segments not listed (settings, contact, support, profile) are open to every shop member.
export const PAGE_CAPABILITY: Record<string, Capability> = {
  dashboard: "dashboard",
  analytics: "dashboard",
  orders: "orders",
  kitchen: "kitchen",
  billing: "billing",
  cleaning: "cleaning",
  menu: "menu",
  offers: "menu",
  stock: "stock",
  staff: "staff",
  "qr-codes": "tables",
  feedback: "feedback",
};

export function normalizeStaffRole(
  role: ShopRole | LegacyStaffRole,
  subrole?: LegacySubrole | null
): ShopRole {
  if (role === "admin") return "manager";
  if (role === "staff") return subrole ?? "waiter";
  return role;
}

// Demo sign-in accounts, one per role. Shared by the Convex seed
// (functions/manage/demo:seedDemoAccounts) and the /login page.
// Keep this file free of Convex server imports so the client can import it.
//
// These credentials are public on purpose: they exist so the app can be
// tried without Google OAuth. They only work while demo mode is on:
// DEMO_MODE=true on the Convex deployment (sign-in, sign-up and access) and
// NEXT_PUBLIC_DEMO_MODE=true in Next.js (shows the demo buttons on /login).
// Never turn demo mode on for a production deployment.
import type { AccessRole } from "./roles";

export const DEMO_EMAIL_DOMAIN = "@ordergo.demo";

export function isDemoEmail(email: string | null | undefined) {
  return !!email && email.trim().toLowerCase().endsWith(DEMO_EMAIL_DOMAIN);
}

export const DEMO_PASSWORD = "ordergo-demo";

export const DEMO_SHOP_NAME = "OrderGo Demo Cafe";

export type DemoAccount = {
  role: AccessRole;
  email: string;
  name: string;
};

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { role: "super_admin", email: "superadmin@ordergo.demo", name: "Demo Super Admin" },
  { role: "owner", email: "owner@ordergo.demo", name: "Demo Owner" },
  { role: "manager", email: "manager@ordergo.demo", name: "Demo Manager" },
  { role: "cashier", email: "cashier@ordergo.demo", name: "Demo Cashier" },
  { role: "waiter", email: "waiter@ordergo.demo", name: "Demo Waiter" },
  { role: "kitchen", email: "kitchen@ordergo.demo", name: "Demo Kitchen" },
  { role: "cleaner", email: "cleaner@ordergo.demo", name: "Demo Cleaner" },
];

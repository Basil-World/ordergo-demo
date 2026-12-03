// Real super admins. Only these emails get super admin access in production.
export const SUPER_ADMINS: string[] = [
  "noelmcv7@gmail.com",
  "muhammedbasilpv@gmail.com",
];

// Demo super admin login (see convex/lib/demoAccounts.ts). Counts as a super
// admin only while demo mode is on (DEMO_MODE on Convex,
// NEXT_PUBLIC_DEMO_MODE in Next.js).
export const DEMO_SUPER_ADMIN = "superadmin@ordergo.demo";

export function isSuperAdminEmail(email: string | null | undefined, demoMode: boolean) {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (SUPER_ADMINS.includes(normalized)) return true;
  return demoMode && normalized === DEMO_SUPER_ADMIN;
}

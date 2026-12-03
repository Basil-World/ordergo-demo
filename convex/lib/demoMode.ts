// Demo mode lets the public demo accounts (convex/lib/demoAccounts.ts) sign
// up, sign in and use the app. Set it per deployment:
//   npx convex env set DEMO_MODE true
// Leave it unset on production.
export function isDemoMode() {
  return process.env.DEMO_MODE === "true";
}

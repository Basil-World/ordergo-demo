// Super admins: full access to every cafe. Only these emails, and only after
// they sign up and confirm the address. To change the list, edit it here and
// redeploy; there is deliberately no screen for it.
export const SUPER_ADMINS: string[] = [
  "noelmcv7@gmail.com",
  "muhammedbasilpv@gmail.com",
  "ordergocorporate@gmail.com",
  "taalbecorporate@gmail.com",
];

export function isSuperAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  return SUPER_ADMINS.includes(email.trim().toLowerCase());
}

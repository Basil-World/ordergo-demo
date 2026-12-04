// Username + password logins that an owner or manager sets up for staff (and
// a super admin for owners). Shared by Convex functions and the Next.js UI,
// so keep it free of Convex server imports.
//
// Access is still decided by email (staff.email / restaurants.ownerEmail).
// A staff member without an email gets a placeholder address on our own
// domain so their account and staff row can still be matched up.

export const MIN_PASSWORD_LENGTH = 8;
export const USERNAME_HINT = "3-30 characters: letters, numbers, dot or underscore.";

// Same rules as Better Auth's username plugin (it lowercases usernames).
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function usernameProblem(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (username.length < 3) return "Username must be at least 3 characters.";
  if (username.length > 30) return "Username must be at most 30 characters.";
  if (!/^[a-z0-9_.]+$/.test(username)) return "Use only letters, numbers, dot or underscore.";
  return null;
}

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password.length > 128) return "Password is too long.";
  return null;
}

const PLACEHOLDER_EMAIL_DOMAIN = "no-email.ordergo.app";

export function placeholderEmail(staffId: string): string {
  return `staff-${staffId}@${PLACEHOLDER_EMAIL_DOMAIN}`.toLowerCase();
}

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);
}

// Whether an owner or manager may change the username/password of an account
// that already exists for this email. Only the login made by this flow for
// this staff row: a placeholder address (nobody else can own it), or the
// account whose username is the one saved on the staff row. Anything else
// is someone's own account and must not be taken over.
export function mayChangeExistingLogin(
  email: string,
  savedUsername: string | null | undefined,
  accountUsername: string | null | undefined
): boolean {
  if (isPlaceholderEmail(email)) return true;
  return !!savedUsername && accountUsername === savedUsername;
}

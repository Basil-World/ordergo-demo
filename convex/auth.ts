import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { components, internal } from "./_generated/api";
import { DataModel } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { username } from "better-auth/plugins";
import authConfig from "./auth.config";
import { isInvitedEmail } from "./functions/permissions";
import { sendEmail } from "./lib/email";
import { isSuperAdminEmail } from "../super-admin";

const siteUrl = process.env.SITE_URL!;

// Other site addresses allowed to sign in besides SITE_URL, comma-separated,
// e.g. when the live site and localhost share one Convex deployment:
//   npx convex env set TRUSTED_ORIGINS "http://localhost:3000,https://taalbe.vercel.app"
const trustedOrigins = (process.env.TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean);

// Google sign-in turns on when both credentials are set on the deployment:
//   npx convex env set GOOGLE_CLIENT_ID ...
//   npx convex env set GOOGLE_CLIENT_SECRET ...
// Authorized redirect URI in Google Cloud: <SITE_URL>/api/auth/callback/google
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

// Rate limits are per IP, but sign-in goes through the Next.js server, so
// Convex only sees that server's IP and every visitor would share one limit.
// Next.js passes the visitor's IP in a header whose name contains
// AUTH_PROXY_SECRET (set the same value on Convex and in Next.js). Nobody
// else knows the name, so it cannot be faked; direct callers fall back to
// x-forwarded-for, which Convex sets to the real connecting IP.
const authProxySecret = process.env.AUTH_PROXY_SECRET;
if (authProxySecret && !/^[A-Za-z0-9_-]{16,}$/.test(authProxySecret)) {
    console.error("AUTH_PROXY_SECRET must be 16+ letters, digits, '-' or '_'; ignoring it.");
}
const clientIpHeader =
    authProxySecret && /^[A-Za-z0-9_-]{16,}$/.test(authProxySecret)
        ? `x-taalbe-client-ip-${authProxySecret.toLowerCase()}`
        : null;

// The /superadmin sign-in route (Next.js) marks its requests with this
// header, whose name contains AUTH_PROXY_SECRET, so the super admin can sign
// in from any address the site is served on (preview links, a new domain).
// Only that one request skips the site-address check; username and password
// are still checked.
const superAdminHeader = clientIpHeader ? `x-taalbe-superadmin-${authProxySecret!.toLowerCase()}` : null;

export const authComponent = createClient<DataModel>(components.betterAuth);

async function canSignUp(ctx: GenericCtx<DataModel>, email: string) {
    if ("db" in ctx) return isInvitedEmail(ctx, email);
    return ctx.runQuery(internal.functions.authz.canSignUp, { email });
}

export const createAuth = (ctx: GenericCtx<DataModel>) => {
    return betterAuth({
        // Accounts are invite-only: a user can only be created for an email
        // that a super admin, owner or manager has already added somewhere.
        // This runs for every sign-up method (email/password and OAuth).
        databaseHooks: {
            user: {
                create: {
                    before: async (user, endpoint) => {
                        // Super admin accounts are made only from the server
                        // (functions/manage/set_super_admin_password.ts), never
                        // through sign-up, so their email needs no confirming.
                        if (isSuperAdminEmail(user.email)) {
                            if (endpoint) {
                                throw new APIError("BAD_REQUEST", {
                                    code: "SUPER_ADMIN_SIGN_UP",
                                    message: "This account is set up by Taalbe. Sign in on the super admin page instead.",
                                });
                            }
                            return { data: { ...user, email: user.email.trim().toLowerCase(), emailVerified: true } };
                        }
                        if (!(await canSignUp(ctx, user.email))) {
                            // Not 403: with email verification on, Better Auth
                            // swaps a 403 for a fake "check your email" reply,
                            // which would leave the person waiting for nothing.
                            throw new APIError("BAD_REQUEST", {
                                code: "EMAIL_NOT_INVITED",
                                message:
                                    "This email has not been invited to Taalbe. Ask your restaurant owner or manager to add you first.",
                            });
                        }
                        return { data: { ...user, email: user.email.trim().toLowerCase() } };
                    },
                },
            },
        },
        // Super admins sign in without confirming their email: their accounts
        // can't be made through sign-up (see above), so the inbox check adds
        // nothing. The password is still checked as usual.
        hooks: {
            before: createAuthMiddleware(async (c) => {
                if (c.path !== "/sign-in/email") return;
                const email = typeof c.body?.email === "string" ? c.body.email.trim().toLowerCase() : "";
                if (!isSuperAdminEmail(email)) return;
                const found = await c.context.internalAdapter.findUserByEmail(email);
                if (found && !found.user.emailVerified) {
                    await c.context.internalAdapter.updateUser(found.user.id, { emailVerified: true });
                }
            }),
        },
        baseURL: siteUrl,
        trustedOrigins: async (request) => {
            const origin = request?.headers.get("origin");
            if (
                origin &&
                superAdminHeader &&
                request?.headers.get(superAdminHeader) === "1" &&
                new URL(request.url).pathname.endsWith("/sign-in/email")
            ) {
                return [...trustedOrigins, origin];
            }
            return trustedOrigins;
        },
        database: authComponent.adapter(ctx),
        session: {
            expiresIn: 60 * 60 * 24 * 7, // 7 days
            updateAge: 60 * 60 * 24, // 1 day - update expiration every day when used
        },
        emailAndPassword: {
            enabled: true,
            minPasswordLength: 8,
            // Invites go by email, so whoever signs up must prove they own
            // that inbox before they get the role attached to it.
            requireEmailVerification: true,
            revokeSessionsOnPasswordReset: true,
            resetPasswordTokenExpiresIn: 60 * 60, // 1 hour
            sendResetPassword: async ({ user, url }) => {
                await sendEmail({
                    to: user.email,
                    subject: "Reset your Taalbe password",
                    heading: "Reset your password",
                    body: "Someone asked to reset the password for your Taalbe account. The link works for one hour.",
                    actionLabel: "Choose a new password",
                    actionUrl: url,
                });
            },
        },
        emailVerification: {
            sendOnSignUp: true,
            sendOnSignIn: true,
            autoSignInAfterVerification: true,
            expiresIn: 60 * 60 * 24, // 1 day
            sendVerificationEmail: async ({ user, url }) => {
                await sendEmail({
                    to: user.email,
                    subject: "Confirm your email for Taalbe",
                    heading: "Confirm your email",
                    body: "Confirm this address to finish setting up your Taalbe account.",
                    actionLabel: "Confirm email",
                    actionUrl: url,
                });
            },
        },
        socialProviders:
            googleClientId && googleClientSecret
                ? {
                      google: {
                          clientId: googleClientId,
                          clientSecret: googleClientSecret,
                          prompt: "select_account",
                      },
                  }
                : {},
        account: {
            // Lets an invited person who first set a password later sign in
            // with Google on the same (verified) email, and the other way round.
            accountLinking: { enabled: true, trustedProviders: ["google"] },
        },
        // Stored in the database because Convex functions keep no memory
        // between requests. Limits are per IP address and per minute.
        advanced: {
            ipAddress: {
                ipAddressHeaders: clientIpHeader ? [clientIpHeader, "x-forwarded-for"] : ["x-forwarded-for"],
            },
        },
        rateLimit: {
            enabled: true,
            storage: "database",
            window: 60,
            max: 100,
            customRules: {
                "/sign-in/email": { window: 60, max: 10 },
                "/sign-in/username": { window: 60, max: 10 },
                "/sign-up/email": { window: 60, max: 5 },
                "/request-password-reset": { window: 60, max: 3 },
                "/send-verification-email": { window: 60, max: 3 },
            },
        },
        plugins: [
            convex({ authConfig }),
            // Sign in with a username + password that an owner or manager set
            // up on the Staff page (functions/logins.ts). Usernames are lowercased.
            username({ minUsernameLength: 3, maxUsernameLength: 30 }),
        ],
    });
};

export const getCurrentUser = query({
    args: {},
    handler: async (ctx) => {
        // safeGetAuthUser returns undefined instead of throwing while the
        // client is still attaching its token, which would crash the page.
        const user = await authComponent.safeGetAuthUser(ctx);
        return user ?? null;
    },
});

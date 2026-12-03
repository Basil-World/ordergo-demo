import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { components, internal } from "./_generated/api";
import { DataModel } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import authConfig from "./auth.config";
import { isDemoEmail } from "./lib/demoAccounts";
import { isDemoMode } from "./lib/demoMode";
import { isInvitedEmail } from "./functions/permissions";
import { sendEmail } from "./lib/email";

const siteUrl = process.env.SITE_URL!;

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
        ? `x-ordergo-client-ip-${authProxySecret.toLowerCase()}`
        : null;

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
                    before: async (user) => {
                        if (!(await canSignUp(ctx, user.email))) {
                            // Not 403: with email verification on, Better Auth
                            // swaps a 403 for a fake "check your email" reply,
                            // which would leave the person waiting for nothing.
                            throw new APIError("BAD_REQUEST", {
                                code: "EMAIL_NOT_INVITED",
                                message:
                                    "This email has not been invited to OrderGo. Ask your restaurant owner or manager to add you first.",
                            });
                        }
                        return { data: { ...user, email: user.email.trim().toLowerCase() } };
                    },
                },
            },
        },
        // Demo accounts have a public password, so refuse them outright
        // unless this deployment is in demo mode.
        hooks: {
            before: createAuthMiddleware(async (hookCtx) => {
                if (hookCtx.path !== "/sign-in/email" && hookCtx.path !== "/sign-up/email") return;
                const email = (hookCtx.body as { email?: unknown } | undefined)?.email;
                if (typeof email === "string" && isDemoEmail(email) && !isDemoMode()) {
                    throw new APIError("FORBIDDEN", { message: "Demo accounts are turned off." });
                }
            }),
        },
        baseURL: siteUrl,
        database: authComponent.adapter(ctx),
        session: {
            expiresIn: 60 * 60 * 24 * 7, // 7 days
            updateAge: 60 * 60 * 24, // 1 day - update expiration every day when used
        },
        emailAndPassword: {
            enabled: true,
            minPasswordLength: 8,
            // Invites go by email, so whoever signs up must prove they own
            // that inbox before they get the role attached to it. Demo
            // accounts use made-up addresses, so demo mode skips this.
            requireEmailVerification: !isDemoMode(),
            revokeSessionsOnPasswordReset: true,
            resetPasswordTokenExpiresIn: 60 * 60, // 1 hour
            sendResetPassword: async ({ user, url }) => {
                await sendEmail({
                    to: user.email,
                    subject: "Reset your OrderGo password",
                    heading: "Reset your password",
                    body: "Someone asked to reset the password for your OrderGo account. The link works for one hour.",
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
                    subject: "Confirm your email for OrderGo",
                    heading: "Confirm your email",
                    body: "Confirm this address to finish setting up your OrderGo account.",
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
                "/sign-up/email": { window: 60, max: 5 },
                "/request-password-reset": { window: 60, max: 3 },
                "/send-verification-email": { window: 60, max: 3 },
            },
        },
        plugins: [
            convex({ authConfig }),
        ],
    });
};

export const getCurrentUser = query({
    args: {},
    handler: async (ctx) => {
        // safeGetAuthUser returns undefined instead of throwing while the
        // client is still attaching its token, which would crash the page.
        const user = await authComponent.safeGetAuthUser(ctx);
        if (!user || (isDemoEmail(user.email) && !isDemoMode())) return null;
        return user;
    },
});

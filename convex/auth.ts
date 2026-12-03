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

const siteUrl = process.env.SITE_URL!;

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
                            throw new APIError("FORBIDDEN", {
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
        // Google OAuth is switched off for now; sign-in uses the demo
        // email/password accounts in convex/lib/demoAccounts.ts.
        emailAndPassword: {
            enabled: true,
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

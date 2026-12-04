// Username + password logins set up by someone else: an owner or manager for
// their staff (Staff page), a super admin for a cafe's owner (cafe edit
// dialog). The person then signs in on /login with that username.
//
// The Better Auth account is matched to the staff row / cafe owner by email,
// as for every other sign-in method, so access rules do not change.
import { ConvexError, v } from "convex/values";
import { action, internalMutation, internalQuery, type ActionCtx } from "../_generated/server";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { createAuth } from "../auth";
import { requireCanManageRole, requireSuperAdmin } from "./permissions";
import { normalizeStaffRole } from "../lib/roles";
import { mayChangeExistingLogin, normalizeUsername, passwordProblem, usernameProblem } from "../lib/logins";
import { isSuperAdminEmail } from "../../super-admin";
import { shopRoleValidator } from "./staff";

type LoginTarget = { email: string; name: string; currentUsername?: string };

// Creates the account if needed, then sets its username and (if given) its
// password. The account's email counts as confirmed: the owner or manager
// vouches for it, and placeholder addresses cannot receive mail anyway.
//
// `trustedCaller` is true only for super admins. Anyone else (an owner or
// manager) may change an existing account only when it is the login this
// flow made for this staff row: a placeholder address, or an account whose
// username is the one saved on the row. Otherwise a manager could add
// someone else's email as staff and reset that person's password.
async function setLogin(
  ctx: ActionCtx,
  target: LoginTarget,
  rawUsername: string,
  password: string | undefined,
  trustedCaller = false
): Promise<string> {
  if (isSuperAdminEmail(target.email)) {
    throw new ConvexError("Logins cannot be set up for this email.");
  }
  const usernameError = usernameProblem(rawUsername);
  if (usernameError) throw new ConvexError(usernameError);
  if (password !== undefined) {
    const error = passwordProblem(password);
    if (error) throw new ConvexError(error);
  }
  const username = normalizeUsername(rawUsername);

  const auth = createAuth(ctx);
  const authCtx = await auth.$context;

  const found = await authCtx.internalAdapter.findUserByEmail(target.email);
  const taken = await authCtx.adapter.findOne<{ id: string }>({
    model: "user",
    where: [{ field: "username", value: username }],
  });
  if (taken && taken.id !== found?.user.id) {
    throw new ConvexError("That username is already taken. Try another one.");
  }

  if (found && !trustedCaller) {
    const existingUsername = (found.user as { username?: string | null }).username;
    if (!mayChangeExistingLogin(target.email, target.currentUsername, existingUsername)) {
      throw new ConvexError(
        "This person already has their own OrderGo account. They can sign in with their email and password."
      );
    }
  }

  let userId: string;
  if (!found) {
    if (password === undefined) throw new ConvexError("Set a password for the new login.");
    const user = await authCtx.internalAdapter.createUser({
      email: target.email,
      name: target.name,
      emailVerified: true,
      username,
      displayUsername: rawUsername.trim(),
    }, { method: "admin" });
    userId = user.id;
  } else {
    userId = found.user.id;
    await authCtx.internalAdapter.updateUser(userId, {
      username,
      displayUsername: rawUsername.trim(),
      emailVerified: true,
    });
  }

  if (password !== undefined) {
    const hash = await authCtx.password.hash(password);
    const accounts = await authCtx.internalAdapter.findAccounts(userId);
    if (accounts.some((a) => a.providerId === "credential")) {
      await authCtx.internalAdapter.updatePassword(userId, hash);
      // A new password signs the person out everywhere else.
      await authCtx.internalAdapter.deleteUserSessions(userId);
    } else {
      await authCtx.internalAdapter.linkAccount({
        userId,
        providerId: "credential",
        accountId: userId,
        password: hash,
      });
    }
  } else if (!found) {
    throw new ConvexError("Set a password for the new login.");
  }
  return username;
}

// ---- Staff (owner / manager) ------------------------------------------------

export const staffLoginTarget = internalQuery({
  args: { restaurantId: v.id("restaurants"), staffId: v.id("staff") },
  returns: v.object({ email: v.string(), name: v.string(), currentUsername: v.optional(v.string()) }),
  handler: async (ctx, args) => {
    const staff = await ctx.db.get(args.staffId);
    if (!staff || staff.restaurantId !== args.restaurantId) throw new ConvexError("Staff not found");
    // Managers can set logins for the roles they manage; only owners for managers.
    await requireCanManageRole(ctx, args.restaurantId, normalizeStaffRole(staff.role, staff.subrole));
    return { email: staff.email, name: staff.name, currentUsername: staff.username };
  },
});

export const saveStaffUsername = internalMutation({
  args: { staffId: v.id("staff"), username: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.staffId, { username: args.username });
    return null;
  },
});

// Sets or changes a staff member's username, and their password if given.
export const setStaffLogin = action({
  args: {
    restaurantId: v.id("restaurants"),
    staffId: v.id("staff"),
    username: v.string(),
    password: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const target = await ctx.runQuery(internal.functions.logins.staffLoginTarget, {
      restaurantId: args.restaurantId,
      staffId: args.staffId,
    });
    const username = await setLogin(ctx, target, args.username, args.password || undefined);
    await ctx.runMutation(internal.functions.logins.saveStaffUsername, { staffId: args.staffId, username });
    return null;
  },
});

// Adds a staff member and their username login in one go. If the login
// cannot be created (say the username is taken), the staff row is removed
// again so nothing half-made is left behind.
export const addStaffWithLogin = action({
  args: {
    restaurantId: v.id("restaurants"),
    name: v.string(),
    email: v.optional(v.string()),
    role: shopRoleValidator,
    username: v.string(),
    password: v.string(),
  },
  returns: v.id("staff"),
  handler: async (ctx, args): Promise<Id<"staff">> => {
    // Fail fast on bad input before anything is written.
    const usernameError = usernameProblem(args.username);
    if (usernameError) throw new ConvexError(usernameError);
    const error = passwordProblem(args.password);
    if (error) throw new ConvexError(error);

    const staffId: Id<"staff"> = await ctx.runMutation(api.functions.staff.add, {
      restaurantId: args.restaurantId,
      name: args.name,
      email: args.email,
      role: args.role,
      isActive: true,
    });
    try {
      const target = await ctx.runQuery(internal.functions.logins.staffLoginTarget, {
        restaurantId: args.restaurantId,
        staffId,
      });
      const username = await setLogin(ctx, target, args.username, args.password);
      await ctx.runMutation(internal.functions.logins.saveStaffUsername, { staffId, username });
    } catch (e) {
      await ctx.runMutation(api.functions.staff.remove, { restaurantId: args.restaurantId, staffId });
      throw e;
    }
    return staffId;
  },
});

// ---- Owner (super admin) ----------------------------------------------------

export const ownerLoginTarget = internalQuery({
  args: { restaurantId: v.id("restaurants") },
  returns: v.object({ email: v.string(), name: v.string(), currentUsername: v.optional(v.string()) }),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);
    const restaurant = await ctx.db.get(args.restaurantId);
    if (!restaurant) throw new ConvexError("Cafe not found");
    if (!restaurant.ownerEmail) throw new ConvexError("Add the owner's email first.");
    return {
      email: restaurant.ownerEmail,
      name: restaurant.ownerName || "Owner",
      currentUsername: restaurant.ownerUsername,
    };
  },
});

export const saveOwnerUsername = internalMutation({
  args: { restaurantId: v.id("restaurants"), username: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.restaurantId, { ownerUsername: args.username });
    return null;
  },
});

// Sets or changes the owner's username, and their password if given.
export const setOwnerLogin = action({
  args: {
    restaurantId: v.id("restaurants"),
    username: v.string(),
    password: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const target = await ctx.runQuery(internal.functions.logins.ownerLoginTarget, {
      restaurantId: args.restaurantId,
    });
    // ownerLoginTarget allows super admins only.
    const username = await setLogin(ctx, target, args.username, args.password || undefined, true);
    await ctx.runMutation(internal.functions.logins.saveOwnerUsername, {
      restaurantId: args.restaurantId,
      username,
    });
    return null;
  },
});

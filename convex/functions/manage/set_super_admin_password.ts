// Set a super admin's password from the terminal. Internal only: it runs
// from the Convex CLI or dashboard, never from the site. Creates the account
// if that email has none yet, marks its email as confirmed (sign-in is
// refused until it is) and signs it out everywhere else. Example (PowerShell):
//   npx convex run functions/manage/set_super_admin_password:setSuperAdminPassword '{\"email\":\"you@example.com\",\"password\":\"...\"}'
// Add --prod to change it on the production deployment.
import { v } from "convex/values";
import { internalAction } from "../../_generated/server";
import { createAuth } from "../../auth";
import { passwordProblem } from "../../lib/logins";
import { isSuperAdminEmail } from "../../../super-admin";

export const setSuperAdminPassword = internalAction({
  args: { email: v.string(), password: v.string() },
  returns: v.string(),
  handler: async (ctx, { email, password }) => {
    const address = email.trim().toLowerCase();
    if (!isSuperAdminEmail(address)) throw new Error("That email is not a super admin.");
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);

    const authCtx = await createAuth(ctx).$context;
    const found = await authCtx.internalAdapter.findUserByEmail(address);
    let userId: string;
    if (found) {
      userId = found.user.id;
      if (!found.user.emailVerified) {
        await authCtx.internalAdapter.updateUser(userId, { emailVerified: true });
      }
    } else {
      const user = await authCtx.internalAdapter.createUser(
        { email: address, name: "Taalbe Admin", emailVerified: true },
        { method: "admin" }
      );
      userId = user.id;
    }
    const hash = await authCtx.password.hash(password);
    const accounts = await authCtx.internalAdapter.findAccounts(userId);
    if (accounts.some((a) => a.providerId === "credential")) {
      await authCtx.internalAdapter.updatePassword(userId, hash);
    } else {
      await authCtx.internalAdapter.linkAccount({
        userId,
        providerId: "credential",
        accountId: userId,
        password: hash,
      });
    }
    await authCtx.internalAdapter.deleteUserSessions(userId);
    return `Password changed for ${address}. Sign in again on /superadmin.`;
  },
});

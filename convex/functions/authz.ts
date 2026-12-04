import { internalQuery } from "../_generated/server";
import { v } from "convex/values";
import { isInvitedEmail } from "./permissions";

// Used by the Better Auth sign-up hook (convex/auth.ts), which runs in an
// action context and cannot read the database directly.
export const canSignUp = internalQuery({
  args: { email: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    return await isInvitedEmail(ctx, args.email);
  },
});

// New cafes joining Taalbe.
//
// 1. A cafe fills in the public "Get started" page (`submit`). Nothing is
//    created yet: the request waits in `cafeApplications`.
// 2. A super admin reviews it on the cafe list and approves (`approve`,
//    which creates the cafe with the chosen features) or rejects it.
// 3. On approval the owner's email is invited, so they can create their
//    account on /signup, and we email them to say so.
import { ConvexError, v } from "convex/values";
import { internalAction, mutation, query } from "../_generated/server";
import { internal } from "../_generated/api";
import { Doc } from "../_generated/dataModel";
import { featureKeyValidator, withRequirements } from "../lib/features";
import { dashboardWidgetValidator, normalizeDashboardWidgets } from "../lib/dashboardWidgets";
import { RESTAURANT_THEMES } from "../lib/themes";
import { rateLimiter } from "../lib/rateLimits";
import { sendEmail } from "../lib/email";
import { requireSuperAdmin } from "./permissions";
import { FSSAI_MESSAGE, FSSAI_PATTERN, GSTIN_MESSAGE, GSTIN_PATTERN, normalizeFssai, normalizeGstin } from "../lib/licences";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SAR"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: string | undefined, label: string, min: number, max: number) {
  const t = (value ?? "").trim().replace(/\s+/g, " ");
  if (t.length < min) throw new ConvexError(`Enter the ${label}`);
  if (t.length > max) throw new ConvexError(`The ${label} is too long`);
  return t;
}

export const submit = mutation({
  args: {
    name: v.string(),
    address: v.string(),
    city: v.optional(v.string()),
    phone: v.string(),
    fssaiNumber: v.string(),
    gstNumber: v.optional(v.string()),
    currency: v.string(),
    tables: v.optional(v.number()),
    ownerName: v.string(),
    ownerEmail: v.string(),
    themeColor: v.optional(v.string()),
    features: v.array(featureKeyValidator),
    dashboardWidgets: v.optional(v.array(dashboardWidgetValidator)),
    message: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const ownerEmail = args.ownerEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(ownerEmail) || ownerEmail.length > 120) throw new ConvexError("Enter a valid email");

    const perEmail = await rateLimiter.limit(ctx, "cafeApplicationPerEmail", { key: ownerEmail });
    if (!perEmail.ok) throw new ConvexError("We already have your request. We'll be in touch soon.");
    const global = await rateLimiter.limit(ctx, "cafeApplicationGlobal");
    if (!global.ok) throw new ConvexError("Too many requests right now. Please try again in a few minutes.");

    const phone = text(args.phone, "phone number", 7, 20);
    if (!/^[+\d][\d\s-]{6,19}$/.test(phone)) throw new ConvexError("Enter a valid phone number");
    const fssaiNumber = normalizeFssai(args.fssaiNumber);
    if (!FSSAI_PATTERN.test(fssaiNumber)) throw new ConvexError(FSSAI_MESSAGE);
    const gstNumber = args.gstNumber ? normalizeGstin(args.gstNumber) : "";
    if (gstNumber && !GSTIN_PATTERN.test(gstNumber)) throw new ConvexError(GSTIN_MESSAGE);
    if (!CURRENCIES.includes(args.currency)) throw new ConvexError("Choose a currency");
    if (args.tables !== undefined && (!Number.isInteger(args.tables) || args.tables < 1 || args.tables > 500)) {
      throw new ConvexError("Number of tables should be between 1 and 500");
    }

    const existing = await ctx.db
      .query("restaurants")
      .withIndex("by_owner", (q) => q.eq("ownerEmail", ownerEmail))
      .first();
    if (existing) throw new ConvexError("This email already has a cafe on Taalbe. Sign in instead.");

    const row = {
      name: text(args.name, "cafe name", 2, 80),
      address: text(args.address, "address", 5, 300),
      city: args.city?.trim() ? text(args.city, "city", 2, 60) : undefined,
      phone,
      fssaiNumber,
      gstNumber: gstNumber || undefined,
      currency: args.currency,
      tables: args.tables,
      ownerName: text(args.ownerName, "your name", 2, 80),
      ownerEmail,
      themeColor: RESTAURANT_THEMES.some((t) => t.id === args.themeColor) ? args.themeColor : undefined,
      features: withRequirements(args.features),
      dashboardWidgets: args.dashboardWidgets ? normalizeDashboardWidgets(args.dashboardWidgets) : undefined,
      message: args.message?.trim().slice(0, 1000) || undefined,
    };

    // Sending again while still waiting updates the same request.
    const pending = await ctx.db
      .query("cafeApplications")
      .withIndex("by_email_status", (q) => q.eq("ownerEmail", ownerEmail).eq("status", "pending"))
      .first();
    if (pending) await ctx.db.patch(pending._id, row);
    else await ctx.db.insert("cafeApplications", { ...row, status: "pending", createdAt: Date.now() });
    return null;
  },
});

const applicationValidator = v.object({
  _id: v.id("cafeApplications"),
  _creationTime: v.number(),
  name: v.string(),
  address: v.string(),
  city: v.optional(v.string()),
  phone: v.string(),
  fssaiNumber: v.optional(v.string()),
  gstNumber: v.optional(v.string()),
  currency: v.string(),
  tables: v.optional(v.number()),
  ownerName: v.string(),
  ownerEmail: v.string(),
  themeColor: v.optional(v.string()),
  features: v.array(featureKeyValidator),
  dashboardWidgets: v.optional(v.array(dashboardWidgetValidator)),
  message: v.optional(v.string()),
  status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
  createdAt: v.number(),
  reviewedAt: v.optional(v.number()),
  reviewedBy: v.optional(v.string()),
  rejectReason: v.optional(v.string()),
  restaurantId: v.optional(v.id("restaurants")),
});

const statusValidator = v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"));

// Requests by status: waiting ones oldest first, handled ones newest first.
export const list = query({
  args: { status: statusValidator },
  returns: v.array(applicationValidator),
  handler: async (ctx, args) => {
    await requireSuperAdmin(ctx);
    return await ctx.db
      .query("cafeApplications")
      .withIndex("by_status_created", (q) => q.eq("status", args.status))
      .order(args.status === "pending" ? "asc" : "desc")
      .take(100);
  },
});

// Count for the "New onboardings" badge.
export const pendingCount = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    await requireSuperAdmin(ctx);
    const rows = await ctx.db
      .query("cafeApplications")
      .withIndex("by_status_created", (q) => q.eq("status", "pending"))
      .take(100);
    return rows.length;
  },
});

export const approve = mutation({
  args: {
    applicationId: v.id("cafeApplications"),
    // The super admin may change the features before approving.
    features: v.optional(v.array(featureKeyValidator)),
  },
  returns: v.id("restaurants"),
  handler: async (ctx, args) => {
    const admin = await requireSuperAdmin(ctx);
    const app = await ctx.db.get(args.applicationId);
    if (!app || app.status !== "pending") throw new ConvexError("This request was already handled");
    const taken = await ctx.db
      .query("restaurants")
      .withIndex("by_owner", (q) => q.eq("ownerEmail", app.ownerEmail))
      .first();
    if (taken) throw new ConvexError(`${app.ownerEmail} already owns ${taken.name}`);

    const restaurantId = await ctx.db.insert("restaurants", {
      name: app.name,
      address: app.city ? `${app.address}, ${app.city}` : app.address,
      phone: app.phone,
      fssaiNumber: app.fssaiNumber,
      gstNumber: app.gstNumber,
      currency: app.currency,
      ownerEmail: app.ownerEmail,
      ownerName: app.ownerName,
      themeColor: app.themeColor,
      features: withRequirements(args.features ?? app.features),
      dashboardWidgets: app.dashboardWidgets,
    });
    await ctx.db.patch(app._id, {
      status: "approved",
      reviewedAt: Date.now(),
      reviewedBy: admin.email,
      restaurantId,
    });
    await ctx.scheduler.runAfter(0, internal.functions.applications.notify, {
      to: app.ownerEmail,
      cafe: app.name,
      approved: true,
    });
    return restaurantId;
  },
});

export const reject = mutation({
  args: { applicationId: v.id("cafeApplications"), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireSuperAdmin(ctx);
    const app = await ctx.db.get(args.applicationId);
    if (!app || app.status !== "pending") throw new ConvexError("This request was already handled");
    const reason = args.reason?.trim().slice(0, 500) || undefined;
    await ctx.db.patch(app._id, { status: "rejected", reviewedAt: Date.now(), reviewedBy: admin.email, rejectReason: reason });
    await ctx.scheduler.runAfter(0, internal.functions.applications.notify, {
      to: app.ownerEmail,
      cafe: app.name,
      approved: false,
      reason,
    });
    return null;
  },
});

// Tells the owner the outcome. Without email set up it is only logged.
export const notify = internalAction({
  args: { to: v.string(), cafe: v.string(), approved: v.boolean(), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (_ctx, args) => {
    const site = process.env.SITE_URL ?? "";
    await sendEmail(
      args.approved
        ? {
            to: args.to,
            subject: `${args.cafe} is approved on Taalbe`,
            heading: "Your cafe is approved",
            body: `Welcome to Taalbe! ${args.cafe} is ready. Create your account with this email (${args.to}) to set up your menu and tables.`,
            actionLabel: "Create your account",
            actionUrl: `${site}/signup`,
          }
        : {
            to: args.to,
            subject: `About your Taalbe request for ${args.cafe}`,
            heading: "We couldn't approve your request",
            body: `Thanks for your interest in Taalbe. We couldn't approve ${args.cafe} right now.${
              args.reason ? ` Reason: ${args.reason}` : ""
            } Reply to this email or send a new request any time.`,
            actionLabel: "Visit Taalbe",
            actionUrl: `${site}/`,
          }
    );
    return null;
  },
});

export type CafeApplication = Doc<"cafeApplications">;

/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as functions_analytics from "../functions/analytics.js";
import type * as functions_authz from "../functions/authz.js";
import type * as functions_expenses from "../functions/expenses.js";
import type * as functions_manage_cleanup_images from "../functions/manage/cleanup_images.js";
import type * as functions_manage_demo from "../functions/manage/demo.js";
import type * as functions_manage_migrations from "../functions/manage/migrations.js";
import type * as functions_manage_reset from "../functions/manage/reset.js";
import type * as functions_manage_restraunts_foodstory from "../functions/manage/restraunts/foodstory.js";
import type * as functions_manage_seed from "../functions/manage/seed.js";
import type * as functions_menu from "../functions/menu.js";
import type * as functions_offers from "../functions/offers.js";
import type * as functions_orders from "../functions/orders.js";
import type * as functions_pages from "../functions/pages.js";
import type * as functions_permissions from "../functions/permissions.js";
import type * as functions_restaurants from "../functions/restaurants.js";
import type * as functions_staff from "../functions/staff.js";
import type * as functions_storage from "../functions/storage.js";
import type * as functions_tables from "../functions/tables.js";
import type * as http from "../http.js";
import type * as lib_demoAccounts from "../lib/demoAccounts.js";
import type * as lib_demoMode from "../lib/demoMode.js";
import type * as lib_email from "../lib/email.js";
import type * as lib_payments from "../lib/payments.js";
import type * as lib_plans from "../lib/plans.js";
import type * as lib_rateLimits from "../lib/rateLimits.js";
import type * as lib_roles from "../lib/roles.js";
import type * as lib_themes from "../lib/themes.js";
import type * as lib_time from "../lib/time.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  "functions/analytics": typeof functions_analytics;
  "functions/authz": typeof functions_authz;
  "functions/expenses": typeof functions_expenses;
  "functions/manage/cleanup_images": typeof functions_manage_cleanup_images;
  "functions/manage/demo": typeof functions_manage_demo;
  "functions/manage/migrations": typeof functions_manage_migrations;
  "functions/manage/reset": typeof functions_manage_reset;
  "functions/manage/restraunts/foodstory": typeof functions_manage_restraunts_foodstory;
  "functions/manage/seed": typeof functions_manage_seed;
  "functions/menu": typeof functions_menu;
  "functions/offers": typeof functions_offers;
  "functions/orders": typeof functions_orders;
  "functions/pages": typeof functions_pages;
  "functions/permissions": typeof functions_permissions;
  "functions/restaurants": typeof functions_restaurants;
  "functions/staff": typeof functions_staff;
  "functions/storage": typeof functions_storage;
  "functions/tables": typeof functions_tables;
  http: typeof http;
  "lib/demoAccounts": typeof lib_demoAccounts;
  "lib/demoMode": typeof lib_demoMode;
  "lib/email": typeof lib_email;
  "lib/payments": typeof lib_payments;
  "lib/plans": typeof lib_plans;
  "lib/rateLimits": typeof lib_rateLimits;
  "lib/roles": typeof lib_roles;
  "lib/themes": typeof lib_themes;
  "lib/time": typeof lib_time;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};

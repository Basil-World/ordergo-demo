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
import type * as functions_applications from "../functions/applications.js";
import type * as functions_authz from "../functions/authz.js";
import type * as functions_demo from "../functions/demo.js";
import type * as functions_expenses from "../functions/expenses.js";
import type * as functions_feedback from "../functions/feedback.js";
import type * as functions_kot from "../functions/kot.js";
import type * as functions_logins from "../functions/logins.js";
import type * as functions_manage_cleanup_images from "../functions/manage/cleanup_images.js";
import type * as functions_manage_delete_restaurant from "../functions/manage/delete_restaurant.js";
import type * as functions_manage_migrations from "../functions/manage/migrations.js";
import type * as functions_manage_reset from "../functions/manage/reset.js";
import type * as functions_manage_restraunts_foodstory from "../functions/manage/restraunts/foodstory.js";
import type * as functions_manage_seed_demo from "../functions/manage/seed_demo.js";
import type * as functions_manage_set_super_admin_password from "../functions/manage/set_super_admin_password.js";
import type * as functions_menu from "../functions/menu.js";
import type * as functions_offers from "../functions/offers.js";
import type * as functions_orders from "../functions/orders.js";
import type * as functions_pages from "../functions/pages.js";
import type * as functions_permissions from "../functions/permissions.js";
import type * as functions_plans from "../functions/plans.js";
import type * as functions_pricing from "../functions/pricing.js";
import type * as functions_restaurants from "../functions/restaurants.js";
import type * as functions_service from "../functions/service.js";
import type * as functions_staff from "../functions/staff.js";
import type * as functions_stock from "../functions/stock.js";
import type * as functions_storage from "../functions/storage.js";
import type * as functions_tables from "../functions/tables.js";
import type * as http from "../http.js";
import type * as lib_dashboardWidgets from "../lib/dashboardWidgets.js";
import type * as lib_email from "../lib/email.js";
import type * as lib_features from "../lib/features.js";
import type * as lib_itemOptions from "../lib/itemOptions.js";
import type * as lib_licences from "../lib/licences.js";
import type * as lib_logins from "../lib/logins.js";
import type * as lib_orderMeta from "../lib/orderMeta.js";
import type * as lib_orderQueries from "../lib/orderQueries.js";
import type * as lib_ownership from "../lib/ownership.js";
import type * as lib_payments from "../lib/payments.js";
import type * as lib_rateLimits from "../lib/rateLimits.js";
import type * as lib_roles from "../lib/roles.js";
import type * as lib_stock from "../lib/stock.js";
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
  "functions/applications": typeof functions_applications;
  "functions/authz": typeof functions_authz;
  "functions/demo": typeof functions_demo;
  "functions/expenses": typeof functions_expenses;
  "functions/feedback": typeof functions_feedback;
  "functions/kot": typeof functions_kot;
  "functions/logins": typeof functions_logins;
  "functions/manage/cleanup_images": typeof functions_manage_cleanup_images;
  "functions/manage/delete_restaurant": typeof functions_manage_delete_restaurant;
  "functions/manage/migrations": typeof functions_manage_migrations;
  "functions/manage/reset": typeof functions_manage_reset;
  "functions/manage/restraunts/foodstory": typeof functions_manage_restraunts_foodstory;
  "functions/manage/seed_demo": typeof functions_manage_seed_demo;
  "functions/manage/set_super_admin_password": typeof functions_manage_set_super_admin_password;
  "functions/menu": typeof functions_menu;
  "functions/offers": typeof functions_offers;
  "functions/orders": typeof functions_orders;
  "functions/pages": typeof functions_pages;
  "functions/permissions": typeof functions_permissions;
  "functions/plans": typeof functions_plans;
  "functions/pricing": typeof functions_pricing;
  "functions/restaurants": typeof functions_restaurants;
  "functions/service": typeof functions_service;
  "functions/staff": typeof functions_staff;
  "functions/stock": typeof functions_stock;
  "functions/storage": typeof functions_storage;
  "functions/tables": typeof functions_tables;
  http: typeof http;
  "lib/dashboardWidgets": typeof lib_dashboardWidgets;
  "lib/email": typeof lib_email;
  "lib/features": typeof lib_features;
  "lib/itemOptions": typeof lib_itemOptions;
  "lib/licences": typeof lib_licences;
  "lib/logins": typeof lib_logins;
  "lib/orderMeta": typeof lib_orderMeta;
  "lib/orderQueries": typeof lib_orderQueries;
  "lib/ownership": typeof lib_ownership;
  "lib/payments": typeof lib_payments;
  "lib/rateLimits": typeof lib_rateLimits;
  "lib/roles": typeof lib_roles;
  "lib/stock": typeof lib_stock;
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

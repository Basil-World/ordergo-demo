"use client";

import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import type { AccessRole } from "@/../convex/lib/roles";
import type { FeatureKey } from "@/../convex/lib/features";

export type ShopAccess = { role: AccessRole; features: FeatureKey[] };

/**
 * The signed-in user's role in a restaurant and that restaurant's features.
 * undefined while loading, null when the user has no access.
 */
export function useShopAccess(restaurantId: Id<"restaurants"> | undefined): ShopAccess | null | undefined {
  return useQuery(api.functions.staff.myRole, restaurantId ? { restaurantId } : "skip");
}

/** Just the role; see useShopAccess for the features. */
export function useShopRole(restaurantId: Id<"restaurants"> | undefined): AccessRole | null | undefined {
  const access = useShopAccess(restaurantId);
  if (access === undefined) return undefined;
  return access?.role ?? null;
}

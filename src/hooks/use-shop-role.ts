"use client";

import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import type { AccessRole } from "@/../convex/lib/roles";

/**
 * The signed-in user's role in a restaurant.
 * undefined while loading, null when the user has no access.
 */
export function useShopRole(restaurantId: Id<"restaurants"> | undefined): AccessRole | null | undefined {
  const result = useQuery(api.functions.staff.myRole, restaurantId ? { restaurantId } : "skip");
  if (result === undefined) return undefined;
  return result?.role ?? null;
}

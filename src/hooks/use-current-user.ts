"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";

// The signed-in user: undefined while sign-in is still settling (so pages
// don't flash the signed-out view), null when signed out.
export function useCurrentUser() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const user = useQuery(api.auth.getCurrentUser);
  if (isLoading || user === undefined) return undefined;
  if (isAuthenticated && user === null) return undefined;
  return user;
}

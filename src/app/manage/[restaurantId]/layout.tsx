"use client";

import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ModeToggle } from "@/components/mode-toggle";
import { useRestaurantStore } from "@/lib/stores/restaurant-store";
import { Ban, Loader2 } from "lucide-react";
import Link from "next/link";

import { BottomNav } from "@/components/bottom-nav";
import { RoleGate } from "@/components/role-gate";
import { KotAutoPrinter } from "@/components/printing/kot-auto-printer";

// ... existing imports

function LayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  // check if params are resolved (Next.js initially sends encoded placeholders)
  const paramsReady = typeof restaurantId === "string" && !restaurantId.startsWith("%%");

  // zustand store for instant cache access
  const { getRestaurant, setRestaurant } = useRestaurantStore();
  const cachedRestaurant = paramsReady ? getRestaurant(restaurantId) : undefined;

  // fetch from convex (skips if params not ready)
  const restaurant = useQuery(
    api.functions.restaurants.get,
    paramsReady ? { id: restaurantId } : "skip"
  );

  // sync convex data to store
  useEffect(() => {
    if (restaurant && paramsReady) {
      setRestaurant(restaurantId, restaurant);
    }
  }, [restaurant, restaurantId, paramsReady, setRestaurant]);

  // Set when a super admin has switched this cafe off for the caller.
  const suspension = useQuery(
    api.functions.restaurants.suspensionNotice,
    paramsReady && restaurant === null ? { id: restaurantId } : "skip"
  );

  // use cached data or fresh data
  const displayData = cachedRestaurant ?? restaurant;
  const showLoader = !paramsReady || (!displayData && restaurant === undefined);

  if (restaurant === null && suspension) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <Ban className="h-12 w-12 text-destructive" />
        <h1 className="text-2xl font-bold">{suspension.name} is switched off</h1>
        <p className="max-w-sm text-muted-foreground">
          Taalbe is not available for this cafe right now. Contact Taalbe to restore access. Your data is safe.
        </p>
        <Link href="/manage" className="text-sm font-medium text-orange-600 hover:underline">
          Back to your cafes
        </Link>
      </div>
    );
  }

  if (showLoader) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (restaurant === null && !cachedRestaurant) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        Restaurant not found
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar restaurantId={restaurantId} />
      <SidebarInset>
        {/* Desktop only: on mobile the header would be empty (the sidebar trigger is md+) */}
        <header className="hidden md:flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 px-4">
          <div className="flex items-center gap-2 flex-1">
            <SidebarTrigger className="-ml-1" />
          </div>
        </header>
        <div className="flex flex-1 flex-col p-4 pt-[max(1rem,env(safe-area-inset-top))] md:pt-8 pb-20 md:pb-4">
          <RoleGate restaurantId={restaurantId}>{children}</RoleGate>
        </div>
        <BottomNav restaurantId={restaurantId} />
        <KotAutoPrinter restaurantId={restaurantId} />
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function RestaurantAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}>
      <LayoutContent>{children}</LayoutContent>
    </Suspense>
  );
}

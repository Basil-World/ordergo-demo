"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, ShieldX } from "lucide-react";
import { Id } from "@/../convex/_generated/dataModel";
import { useShopAccess } from "@/hooks/use-shop-role";
import { PAGE_CAPABILITY } from "@/../convex/lib/roles";
import { canInShop, hasFeature, type FeatureKey } from "@/../convex/lib/features";
import { homeHref } from "@/lib/shop-nav";
import { Button } from "@/components/ui/button";

/**
 * Keeps each role on pages it may use with this cafe's features. Other
 * pages redirect to the role's home page (kitchen -> kitchen display,
 * cashier -> billing; owners without the dashboard -> orders or menu).
 * The Convex functions enforce the same rules; this only shapes the UI.
 */
// Pages that need a feature beyond their role capability.
const PAGE_FEATURE: Record<string, FeatureKey> = {
  offers: "offers",
};

export function RoleGate({
  restaurantId,
  children,
}: {
  restaurantId: Id<"restaurants">;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const access = useShopAccess(restaurantId);
  const role = access === undefined ? undefined : access?.role ?? null;

  const segment = pathname.split("/")[3] ?? "";
  const capability = PAGE_CAPABILITY[segment];
  const feature = PAGE_FEATURE[segment];
  const allowed = access
    ? (!capability || canInShop(access.role, access.features, capability)) &&
      (!feature || hasFeature(access.features, feature))
    : false;

  useEffect(() => {
    if (access && !allowed) {
      router.replace(homeHref(restaurantId, access.role, access.features));
    }
  }, [access, allowed, restaurantId, router]);

  if (role === undefined || (role && !allowed)) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (role === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center">
        <ShieldX className="h-10 w-10 text-muted-foreground" />
        <div>
          <p className="font-semibold">No access to this restaurant</p>
          <p className="text-sm text-muted-foreground">
            Ask the owner or manager to add you, or check that your account is active.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/manage">Back to restaurants</Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}

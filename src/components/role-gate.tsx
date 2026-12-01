"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, ShieldX } from "lucide-react";
import { Id } from "@/../convex/_generated/dataModel";
import { useShopRole } from "@/hooks/use-shop-role";
import { can, PAGE_CAPABILITY } from "@/../convex/lib/roles";
import { homeHref } from "@/lib/shop-nav";
import { Button } from "@/components/ui/button";

/**
 * Keeps each role on pages it may use. Pages a role cannot open redirect to
 * that role's home page (kitchen -> kitchen display, cashier -> billing, ...).
 * The Convex functions enforce the same rules; this only shapes the UI.
 */
export function RoleGate({
  restaurantId,
  children,
}: {
  restaurantId: Id<"restaurants">;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const role = useShopRole(restaurantId);

  const segment = pathname.split("/")[3] ?? "";
  const capability = PAGE_CAPABILITY[segment];
  const allowed = role ? !capability || can(role, capability) : false;

  useEffect(() => {
    if (role && !allowed) {
      router.replace(homeHref(restaurantId, role));
    }
  }, [role, allowed, restaurantId, router]);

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

"use client";

import { LayoutGrid, ChefHat, Cog } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Id } from "@/../convex/_generated/dataModel";
import { useShopRole } from "@/hooks/use-shop-role";
import { can } from "@/../convex/lib/roles";
import { opsHref } from "@/lib/shop-nav";

interface BottomNavProps {
  restaurantId: Id<"restaurants">;
  showFilter?: boolean;
  filter?: string;
  onFilterChange?: (value: string) => void;
}

export function BottomNav({ restaurantId }: BottomNavProps) {
  const pathname = usePathname();
  const role = useShopRole(restaurantId);

  const isActive = (path: string, exact = false) => {
    return exact ? pathname === path : pathname.includes(path);
  };

  const isHomeActive = isActive(`/manage/${restaurantId}/dashboard`) || isActive(`/manage/${restaurantId}/analytics`);
  const isStaffActive = isActive(`/manage/${restaurantId}/orders`) || isActive(`/manage/${restaurantId}/kitchen`) || isActive(`/manage/${restaurantId}/billing`) || isActive(`/manage/${restaurantId}/cleaning`) || isActive(`/manage/${restaurantId}/staff`);
  const isSettingsActive = isActive(`/manage/${restaurantId}/menu`) || isActive(`/manage/${restaurantId}/qr-codes`) || isActive(`/manage/${restaurantId}/contact`) || isActive(`/manage/${restaurantId}/settings`);

  const navItems = [
    { href: `/manage/${restaurantId}/dashboard`, icon: LayoutGrid, active: isHomeActive, hidden: !can(role, "dashboard") },
    { href: opsHref(restaurantId, role), icon: ChefHat, active: isStaffActive, hidden: false },
    { href: `/manage/${restaurantId}/settings`, icon: Cog, active: isSettingsActive, hidden: false },
  ].filter((item) => !item.hidden);

  return (
    <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-2 bg-white/90 dark:bg-black/90 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-full px-3 py-2 shadow-xl">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "p-3 rounded-full transition-all",
              item.active
                ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-lg"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10"
            )}
          >
            <item.icon className="h-5 w-5" />
          </Link>
        ))}
      </div>
    </div>
  );
}




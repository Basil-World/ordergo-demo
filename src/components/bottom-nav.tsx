"use client";

import { Home, ChefHat, Cog, Package, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Id } from "@/../convex/_generated/dataModel";
import { useShopAccess } from "@/hooks/use-shop-role";
import { canInShop } from "@/../convex/lib/features";
import { opsHref, opsPagesFor } from "@/lib/shop-nav";
import { useRestaurantStore } from "@/lib/stores/restaurant-store";
import { getRestaurantTheme } from "@/../convex/lib/themes";

interface BottomNavProps {
  restaurantId: Id<"restaurants">;
  showFilter?: boolean;
  filter?: string;
  onFilterChange?: (value: string) => void;
}

export function BottomNav({ restaurantId }: BottomNavProps) {
  const pathname = usePathname();
  const access = useShopAccess(restaurantId);
  const role = access?.role;
  const features = access?.features;
  const restaurant = useRestaurantStore((s) => s.getRestaurant(restaurantId));
  const theme = getRestaurantTheme(restaurant?.themeColor);

  const isActive = (path: string, exact = false) => {
    return exact ? pathname === path : pathname.includes(path);
  };

  const isHomeActive = isActive(`/manage/${restaurantId}/dashboard`) || isActive(`/manage/${restaurantId}/analytics`);
  const isStaffActive = isActive(`/manage/${restaurantId}/orders`) || isActive(`/manage/${restaurantId}/kitchen`) || isActive(`/manage/${restaurantId}/billing`) || isActive(`/manage/${restaurantId}/cleaning`) || isActive(`/manage/${restaurantId}/staff`);
  const isMenuActive = isActive(`/manage/${restaurantId}/menu`) || isActive(`/manage/${restaurantId}/offers`);
  const isSettingsActive = isActive(`/manage/${restaurantId}/qr-codes`) || isActive(`/manage/${restaurantId}/contact`) || isActive(`/manage/${restaurantId}/support`) || isActive(`/manage/${restaurantId}/profile`) || isActive(`/manage/${restaurantId}/settings`) || isActive(`/manage/${restaurantId}/feedback`) || isActive(`/manage/${restaurantId}/printers`);

  const navItems = [
    { label: "Home", href: `/manage/${restaurantId}/dashboard`, icon: Home, active: isHomeActive, hidden: !features || !canInShop(role, features, "dashboard") },
    { label: "Cafe", href: opsHref(restaurantId, role, features), icon: ChefHat, active: isStaffActive, hidden: opsPagesFor(role, features).length === 0 },
    { label: "Menu", href: `/manage/${restaurantId}/menu`, icon: UtensilsCrossed, active: isMenuActive, hidden: !features || !canInShop(role, features, "menu") },
    { label: "Stock", href: `/manage/${restaurantId}/stock`, icon: Package, active: isActive(`/manage/${restaurantId}/stock`), hidden: !features || !canInShop(role, features, "stock") },
    { label: "Settings", href: `/manage/${restaurantId}/settings`, icon: Cog, active: isSettingsActive, hidden: false },
  ].filter((item) => !item.hidden);

  return (
    <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-1.5 bg-white/90 dark:bg-black/90 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-full px-2.5 py-1.5 shadow-xl">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 px-4 py-1.5 rounded-full transition-all",
              item.active
                ? "text-white shadow-md"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10"
            )}
            style={item.active ? { backgroundColor: theme.hex } : undefined}
          >
            <item.icon className="h-4 w-4" />
            <span className="text-[10px] font-medium leading-none">{item.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}




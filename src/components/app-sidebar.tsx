"use client";

import * as React from "react";
import {
  Home,
  ChefHat,
  LogOut,
  Settings,
  UtensilsCrossed,
  Package,
  Star,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Id } from "@/../convex/_generated/dataModel";
import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { authClient } from "@/lib/auth/auth-client";
import { useShopAccess } from "@/hooks/use-shop-role";
import { canInShop } from "@/../convex/lib/features";
import { ROLE_LABELS } from "@/../convex/lib/roles";
import { getRestaurantTheme } from "@/../convex/lib/themes";
import { opsHref, opsPagesFor } from "@/lib/shop-nav";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import UserCard from "@/components/UserCard";
import { cn } from "@/lib/utils";

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  restaurantId: Id<"restaurants">;
}

export function AppSidebar({ restaurantId, ...props }: AppSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });
  const access = useShopAccess(restaurantId);
  const role = access?.role;
  const features = access?.features;
  const theme = getRestaurantTheme(restaurant?.themeColor);

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/login");
  };


  const navItems = [
    {
      label: "Home",
      href: `/manage/${restaurantId}/dashboard`,
      icon: Home,
      hidden: !features || !canInShop(role, features, "dashboard"),
    },
    {
      label: "Cafe",
      href: opsHref(restaurantId, role, features),
      icon: ChefHat,
      // Cafes without ordering have no order boards.
      hidden: opsPagesFor(role, features).length === 0,
    },
    {
      label: "Menu",
      href: `/manage/${restaurantId}/menu`,
      icon: UtensilsCrossed,
      hidden: !features || !canInShop(role, features, "menu"),
    },
    {
      label: "Stock",
      href: `/manage/${restaurantId}/stock`,
      icon: Package,
      hidden: !features || !canInShop(role, features, "stock"),
    },
    {
      label: "Feedback",
      href: `/manage/${restaurantId}/feedback`,
      icon: Star,
      hidden: !features || !canInShop(role, features, "feedback"),
    },
    {
      label: "Settings",
      href: `/manage/${restaurantId}/settings`,
      icon: Settings,
      hidden: false,
    },
  ];

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/manage">
                {restaurant?.logoUrl ? (
                  <img
                    src={restaurant.logoUrl}
                    alt={restaurant.name}
                    className="size-8 rounded-lg object-cover"
                  />
                ) : (
                  <div
                    className="flex aspect-square size-8 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: theme.hex }}
                  >
                    <ChefHat className="size-4" />
                  </div>
                )}
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    {restaurant?.name || "Loading..."}
                  </span>
                  <span className="truncate text-xs">{role ? ROLE_LABELS[role] : " "}</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {navItems.filter((item) => !item.hidden).map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={isActive}
                  tooltip={item.label}
                  className={cn(
                    isActive
                      ? "text-white hover:opacity-90"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  style={isActive ? { backgroundColor: theme.hex } : undefined}
                >
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>
      <SidebarFooter>
        <div className="p-1">
          <UserCard restaurantId={restaurantId} inSidebar={true} />
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            {/* Same look as the Settings page's sign-out card */}
            <SidebarMenuButton
              onClick={handleSignOut}
              className="justify-center rounded-xl border border-red-300 bg-white font-semibold text-red-600 shadow-sm hover:border-red-500 hover:bg-red-50 hover:text-red-600 dark:border-red-500/40 dark:bg-white/5 dark:text-red-400 dark:hover:bg-red-500/10"
              tooltip="Sign out"
            >
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

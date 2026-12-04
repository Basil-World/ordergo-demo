"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Broom, ChefHat } from "lucide-react";
import { cn } from "@/lib/utils";
import { Id } from "@/../convex/_generated/dataModel";
import { useShopAccess } from "@/hooks/use-shop-role";
import { OPS_PAGES, opsPagesFor } from "@/lib/shop-nav";
import { STAFF_PANEL_ACTION_ID } from "@/components/staff-panel-action";

interface StaffTopNavProps {
    restaurantId: Id<"restaurants">;
}

export function StaffTopNav({ restaurantId }: StaffTopNavProps) {
    const pathname = usePathname();
    const access = useShopAccess(restaurantId);
    // Same query the manage layout already runs, so this comes from cache.
    const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });

    const tabs = opsPagesFor(access?.role, access?.features).map((page) => ({
        label: page.label,
        href: `/manage/${restaurantId}/${page.segment}`,
    }));
    // Heading names the board being shown, e.g. "Kitchen".
    const currentBoard = OPS_PAGES.find((page) =>
        pathname.startsWith(`/manage/${restaurantId}/${page.segment}`)
    );

    return (
        <div className="flex flex-col gap-4 mb-6">
            <div className="flex items-center justify-between gap-3">
                <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight md:hidden">
                    {currentBoard?.segment === "kitchen" && (
                        <ChefHat className="h-7 w-7 text-orange-500" aria-hidden />
                    )}
                    {currentBoard?.segment === "cleaning" && (
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-yellow-400">
                            <Broom className="h-5 w-5 text-yellow-950" aria-hidden />
                        </span>
                    )}
                    {/* Waiter and Billing: the café's logo once one is uploaded, a chef's hat until then */}
                    {(currentBoard?.segment === "orders" || currentBoard?.segment === "billing") &&
                        (restaurant?.logoUrl ? (
                            <Image
                                src={restaurant.logoUrl}
                                alt=""
                                width={28}
                                height={28}
                                className="h-7 w-7 rounded-lg object-cover"
                            />
                        ) : (
                            <ChefHat className="h-7 w-7 text-orange-500" aria-hidden />
                        ))}
                    {currentBoard?.label ?? "Staff Panel"}
                </h1>
                {/* Pages add their own control here via <StaffPanelAction> */}
                <div id={STAFF_PANEL_ACTION_ID} className="ml-auto flex items-center gap-2 empty:hidden" />
            </div>

            {tabs.length > 1 && (
            <div className="flex p-1.5 bg-white/80 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-full overflow-x-auto no-scrollbar shadow-sm">
                {tabs.map((tab) => {
                    const isActive = pathname.startsWith(tab.href);
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={cn(
                                "flex-1 px-4 py-2 text-sm font-medium rounded-full transition-all text-center whitespace-nowrap",
                                isActive
                                    ? "bg-black dark:bg-white text-white dark:text-black shadow-sm"
                                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                            )}
                        >
                            {tab.label}
                        </Link>
                    );
                })}
            </div>
            )}
        </div>
    );
}


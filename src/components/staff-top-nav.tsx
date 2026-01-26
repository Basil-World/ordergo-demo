"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Id } from "@/../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";

interface StaffTopNavProps {
    restaurantId: Id<"restaurants">;
}

import { Users } from "lucide-react";

export function StaffTopNav({ restaurantId }: StaffTopNavProps) {
    const pathname = usePathname();

    const tabs = [
        {
            label: "Waiter",
            href: `/manage/${restaurantId}/orders`,
        },
        {
            label: "Kitchen",
            href: `/manage/${restaurantId}/kitchen`,
        },
        {
            label: "Billing",
            href: `/manage/${restaurantId}/billing`,
        },
    ];

    return (
        <div className="flex flex-col gap-4 mb-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold tracking-tight md:hidden">Staff Panel</h1>
            </div>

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
        </div>
    );
}


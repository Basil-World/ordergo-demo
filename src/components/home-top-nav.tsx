"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Id } from "@/../convex/_generated/dataModel";

interface HomeTopNavProps {
    restaurantId: Id<"restaurants">;
}

export function HomeTopNav({ restaurantId }: HomeTopNavProps) {
    const pathname = usePathname();

    const tabs = [
        {
            label: "Dashboard",
            href: `/manage/${restaurantId}/dashboard`,
        },
        {
            label: "Analytics",
            href: `/manage/${restaurantId}/analytics`,
        },
    ];

    return (
        <div className="flex flex-col gap-4 mb-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold md:hidden">Home</h1>
            </div>

            <div className="flex p-1 bg-muted/50 rounded-lg w-full sm:w-auto">
                {tabs.map((tab) => {
                    const isActive = pathname.startsWith(tab.href);
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={cn(
                                "flex-1 px-4 py-2 text-sm font-medium rounded-md transition-all text-center",
                                isActive
                                    ? "bg-background text-foreground shadow-sm"
                                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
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

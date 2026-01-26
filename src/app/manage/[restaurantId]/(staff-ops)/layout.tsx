"use client";

import { StaffTopNav } from "@/components/staff-top-nav";
import { useParams } from "next/navigation";
import { Id } from "@/../convex/_generated/dataModel";

export default function StaffOpsLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;

    return (
        <div className="flex flex-col h-full bg-background/50">
            {/* Top Navigation for Staff Sections */}
            <StaffTopNav restaurantId={restaurantId} />
            <div className="flex-1">
                {children}
            </div>
        </div>
    );
}

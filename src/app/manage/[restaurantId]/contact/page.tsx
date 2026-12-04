"use client";

import { useQuery } from "convex/react";
import { useParams } from "next/navigation";
import { Loader2, Mail, MapPin, Phone, Store, User } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { ContactPage, type ContactDetail } from "@/components/contact-card";

// Contact: the café owner, from the shop's own record.
export default function OwnerContactPage() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });

    if (restaurant === undefined) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    const details: ContactDetail[] = [
        { icon: User, label: "Owner", value: restaurant?.ownerName || "Not set" },
        ...(restaurant?.phone
            ? [{ icon: Phone, label: "Café phone", value: restaurant.phone, href: `tel:${restaurant.phone.replace(/[^\d+]/g, "")}` }]
            : []),
        ...(restaurant?.ownerEmail
            ? [{ icon: Mail, label: "Email", value: restaurant.ownerEmail, href: `mailto:${restaurant.ownerEmail}` }]
            : []),
        ...(restaurant?.address ? [{ icon: MapPin, label: "Address", value: restaurant.address }] : []),
    ];

    return (
        <ContactPage
            backHref={`/manage/${restaurantId}/settings`}
            title="Contact"
            subtitle="Questions about shifts, menu or the café? Reach the owner."
            name={restaurant?.name ?? "Café"}
            tagline="Café owner contact"
            icon={Store}
            tile="bg-emerald-600"
            details={details}
        />
    );
}

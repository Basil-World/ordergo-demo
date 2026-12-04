"use client";

import { useParams } from "next/navigation";
import { Code2, LifeBuoy, Phone, User } from "lucide-react";
import { ContactPage } from "@/components/contact-card";

// Help & Support: the developer team behind OrderGo.
export default function SupportPage() {
    const params = useParams();
    const restaurantId = params.restaurantId as string;

    return (
        <ContactPage
            backHref={`/manage/${restaurantId}/settings`}
            title="Help & Support"
            subtitle="Something not working in the app? Contact the developer team."
            name="be.tech"
            tagline="Software development team"
            icon={LifeBuoy}
            tile="bg-blue-600"
            details={[
                { icon: User, label: "Developer", value: "Muhammed Basil" },
                { icon: Phone, label: "Phone", value: "8129149078", href: "tel:8129149078" },
                { icon: Code2, label: "App", value: "OrderGo restaurant management" },
            ]}
            note="© 2025 be.tech"
        />
    );
}

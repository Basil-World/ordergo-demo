"use client";

import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Phone, QrCode, UtensilsCrossed, LogOut, Moon, Sun, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/auth-client";
import { useRouter } from "next/navigation";
// import { ModeToggle } from "@/components/mode-toggle";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useModeAnimation, ThemeAnimationType } from "react-theme-switch-animation";
import { useShopRole } from "@/hooks/use-shop-role";
import { can, type Capability } from "@/../convex/lib/roles";

export default function SettingsPage() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const { setTheme, theme } = useTheme();
    const [mounted, setMounted] = useState(false);

    const { ref, toggleSwitchTheme } = useModeAnimation({
        animationType: ThemeAnimationType.CIRCLE,
        duration: 500,
        easing: "ease-in-out",
        isDarkMode: theme === "dark",
        onDarkModeChange: (isDark) => setTheme(isDark ? "dark" : "light"),
    });

    useEffect(() => {
        setMounted(true);
    }, []);

    const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });
    const role = useShopRole(restaurantId);

    const menuItems: { title: string; icon: typeof Phone; href: string; gradient: string; capability?: Capability }[] = [
        {
            title: "Menu Management",
            icon: UtensilsCrossed,
            href: `/manage/${restaurantId}/menu`,
            capability: "menu",
            gradient: "from-rose-500 to-red-500", // Changed to Red/Rose
        },
        {
            title: "Staff Management",
            icon: Users,
            href: `/manage/${restaurantId}/staff`,
            capability: "staff",
            gradient: "from-violet-500 to-purple-500", // Changed to Purple/Violet
        },
        {
            title: "QR Codes",
            icon: QrCode,
            href: `/manage/${restaurantId}/qr-codes`,
            capability: "tables",
            gradient: "from-blue-500 to-cyan-500",
        },
        {
            title: "Contact",
            icon: Phone,
            href: `/manage/${restaurantId}/contact`,
            gradient: "from-green-500 to-emerald-500",
        },
    ];

    return (
        <div className="space-y-8 pb-20 md:pb-0">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
                <SignOutButton />
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {menuItems.filter((item) => !item.capability || can(role, item.capability)).map((item) => (
                    <Link key={item.href} href={item.href}>
                        <div className="group bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all cursor-pointer h-full">
                            <div className="flex items-center gap-4">
                                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${item.gradient} flex items-center justify-center shadow-lg`}>
                                    <item.icon className="w-6 h-6 text-white" />
                                </div>
                                <h3 className="text-lg font-semibold text-gray-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                    {item.title}
                                </h3>
                            </div>
                        </div>
                    </Link>
                ))}

                {/* Appearance Card */}
                <div
                    className="group bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all h-full flex items-center justify-between cursor-pointer"
                    onClick={(e) => {
                        // Prevent double toggle if clicking directly on the switch
                        if ((e.target as HTMLElement).closest('[data-slot="switch"]')) return;
                        toggleSwitchTheme();
                    }}
                >
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-lg">
                            <Moon className="w-6 h-6 text-white hidden dark:block" />
                            <Sun className="w-6 h-6 text-white block dark:hidden" />
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                            Theme
                        </h3>
                    </div>
                    {mounted && (
                        <Switch
                            ref={ref}
                            checked={theme === "dark"}
                            onClick={() => toggleSwitchTheme()}
                            className="data-[state=checked]:bg-orange-500 data-[state=unchecked]:bg-orange-200 dark:data-[state=unchecked]:bg-white/10"
                        />
                    )}
                </div>
            </div>
        </div>

    );
}

function SignOutButton() {
    const router = useRouter();
    const handleSignOut = async () => {
        await authClient.signOut();
        router.push("/login");
    };

    return (
        <Button
            variant="outline"
            className="rounded-full px-8 py-3 border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition gap-2"
            onClick={handleSignOut}
        >
            <LogOut className="w-4 h-4" />
            Sign Out
        </Button>
    );
}


"use client";

import { Id } from "@/../convex/_generated/dataModel";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
    Check,
    ChevronRight,
    LifeBuoy,
    LogOut,
    Minus,
    Moon,
    Pencil,
    Phone,
    QrCode,
    Sun,
    Tag,
    Users,
    UtensilsCrossed,
    type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { useModeAnimation, ThemeAnimationType } from "react-theme-switch-animation";
import { useShopAccess } from "@/hooks/use-shop-role";
import { FEATURES, canInShop, hasFeature, type FeatureKey } from "@/../convex/lib/features";
import { ROLE_LABELS, type Capability } from "@/../convex/lib/roles";

const noSubscription = () => () => {};

type SettingsLink = {
    title: string;
    icon: LucideIcon;
    href: string;
    capability?: Capability;
    feature?: FeatureKey;
};

export default function SettingsPage() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const { setTheme, theme } = useTheme();
    // The theme is only known in the browser; render the switch after hydration.
    const mounted = useSyncExternalStore(noSubscription, () => true, () => false);

    const { ref, toggleSwitchTheme } = useModeAnimation({
        animationType: ThemeAnimationType.CIRCLE,
        duration: 500,
        easing: "ease-in-out",
        isDarkMode: theme === "dark",
        onDarkModeChange: (isDark) => setTheme(isDark ? "dark" : "light"),
    });

    const access = useShopAccess(restaurantId);
    const { data: session } = authClient.useSession();
    const user = session?.user;

    const allManageLinks: SettingsLink[] = [
        {
            title: "Menu",
            icon: UtensilsCrossed,
            href: `/manage/${restaurantId}/menu`,
            capability: "menu",
        },
        {
            title: "Offers & Combos",
            icon: Tag,
            href: `/manage/${restaurantId}/offers`,
            capability: "menu",
            feature: "offers",
        },
        {
            title: "Staff",
            icon: Users,
            href: `/manage/${restaurantId}/staff`,
            capability: "staff",
        },
        {
            title: "QR Codes",
            icon: QrCode,
            href: `/manage/${restaurantId}/qr-codes`,
            capability: "tables",
        },
    ];
    const manageLinks = allManageLinks.filter(
        (item) =>
            !!access &&
            (!item.capability || canInShop(access.role, access.features, item.capability)) &&
            (!item.feature || hasFeature(access.features, item.feature))
    );

    const helpLinks: SettingsLink[] = [
        {
            title: "Contact",
            icon: Phone,
            href: `/manage/${restaurantId}/contact`,
        },
        {
            title: "Help & Support",
            icon: LifeBuoy,
            href: `/manage/${restaurantId}/support`,
        },
    ];

    const initials =
        user?.name?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

    return (
        <div className="space-y-6 pb-20 md:pb-0 max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight">Settings</h1>

            {/* WhatsApp-style profile row */}
            <div className="flex items-center gap-4 border-b border-gray-200 pb-5 dark:border-white/10">
                <Link href={`/manage/${restaurantId}/profile`} className="shrink-0">
                    <Avatar className="h-16 w-16 rounded-full border border-gray-200 dark:border-white/15">
                        <AvatarImage src={user?.image || ""} alt={user?.name ?? "Profile"} />
                        <AvatarFallback className="bg-gray-100 text-lg font-semibold text-gray-800 dark:bg-white/10 dark:text-white">
                            {initials}
                        </AvatarFallback>
                    </Avatar>
                </Link>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-semibold text-gray-900 dark:text-white">
                        {user?.name ?? "Signed in"}
                    </p>
                    {access && (
                        <p className="truncate text-sm font-medium text-gray-600 dark:text-gray-300">
                            {ROLE_LABELS[access.role]}
                        </p>
                    )}
                    {user?.email && (
                        <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                            {user.email}
                        </p>
                    )}
                </div>
                <Link
                    href={`/manage/${restaurantId}/profile`}
                    aria-label="Edit profile"
                    title="Edit profile"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white"
                >
                    <Pencil className="h-4 w-4" aria-hidden />
                </Link>
            </div>

            {manageLinks.length > 0 && <LinkSection title="Manage" links={manageLinks} />}

            {access && (access.role === "owner" || access.role === "manager" || access.role === "super_admin") && (
                <PlanSection features={access.features} />
            )}

            <section className="space-y-1">
                <h2 className="px-1 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Preferences
                </h2>
                <div
                    className="flex cursor-pointer items-center gap-4 rounded-xl px-2 py-3 transition-colors hover:bg-gray-100/70 dark:hover:bg-white/5"
                    onClick={(e) => {
                        // Prevent double toggle if clicking directly on the switch
                        if ((e.target as HTMLElement).closest('[data-slot="switch"]')) return;
                        toggleSwitchTheme();
                    }}
                >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200">
                        <Moon className="hidden h-4 w-4 dark:block" />
                        <Sun className="block h-4 w-4 dark:hidden" />
                    </div>
                    <p className="min-w-0 flex-1 font-medium text-gray-900 dark:text-white">Dark mode</p>
                    {mounted && (
                        <Switch
                            ref={ref}
                            checked={theme === "dark"}
                            onClick={() => toggleSwitchTheme()}
                            aria-label="Dark mode"
                        />
                    )}
                </div>
            </section>

            <LinkSection title="Help" links={helpLinks} />

            <SignOutButton />
        </div>
    );
}

// What this cafe's plan includes. Prices are not shown here; features are
// added or removed by OrderGo (a super admin).
function PlanSection({ features }: { features: FeatureKey[] }) {
    return (
        <section className="space-y-1">
            <h2 className="px-1 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Your plan
            </h2>
            <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-white/10">
                <ul className="space-y-1.5 text-sm">
                    <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="text-gray-900 dark:text-white">Digital menu &amp; QR codes</span>
                    </li>
                    {FEATURES.map((feature) => {
                        const included = features.includes(feature.key);
                        return (
                            <li key={feature.key} className="flex items-start gap-2">
                                {included ? (
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                ) : (
                                    <Minus className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                                )}
                                <span className={included ? "text-gray-900 dark:text-white" : "text-gray-400"}>
                                    {feature.label}
                                </span>
                            </li>
                        );
                    })}
                </ul>
                <p className="text-xs text-muted-foreground">
                    To add or remove features, contact OrderGo.
                </p>
            </div>
        </section>
    );
}

function LinkSection({ title, links }: { title: string; links: SettingsLink[] }) {
    return (
        <section className="space-y-1">
            <h2 className="px-1 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
            <div className="divide-y divide-gray-100 dark:divide-white/10">
                {links.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className="group flex items-center gap-4 px-2 py-3 transition-colors hover:bg-gray-100/70 dark:hover:bg-white/5"
                    >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200">
                            <item.icon className="h-4 w-4" />
                        </div>
                        <p className="min-w-0 flex-1 font-medium text-gray-900 dark:text-white">
                            {item.title}
                        </p>
                        <ChevronRight className="h-4 w-4 shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                ))}
            </div>
        </section>
    );
}

function SignOutButton() {
    const router = useRouter();
    const [signingOut, setSigningOut] = useState(false);

    const handleSignOut = async () => {
        setSigningOut(true);
        await authClient.signOut();
        router.push("/login");
    };

    return (
        <div className="border-t border-gray-200 pt-4 dark:border-white/10">
            <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex w-full items-center gap-4 rounded-xl px-2 py-3 font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-70 dark:text-red-400 dark:hover:bg-red-500/10"
            >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400">
                    <LogOut className="h-4 w-4" aria-hidden />
                </div>
                <span>{signingOut ? "Signing out…" : "Sign out"}</span>
            </button>
        </div>
    );
}

"use client";

import { useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { BackButton } from "@/components/back-button";
import { useQuery } from "convex/react";
import { toast } from "sonner";
import { Check, Loader2, Mail, ShieldCheck, Store } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { authClient } from "@/lib/auth/auth-client";
import { useShopRole } from "@/hooks/use-shop-role";
import { ROLE_LABELS, type AccessRole } from "@/../convex/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// What each role does in the app, shown on its profile.
const ROLE_DUTIES: Record<AccessRole, string[]> = {
    super_admin: ["Create and edit every shop", "Assign shop owners", "Full access to every panel"],
    owner: ["Everything in your shops", "Add and manage managers", "Dashboard, menu, staff and billing"],
    manager: ["Dashboard and analytics", "Menu, tables and QR codes", "Every order, billing and cleaning action"],
    waiter: ["Take or cancel new orders", "Serve ready orders", "Complete served orders"],
    kitchen: ["Kitchen display: start and finish orders", "Mark orders ready for the waiter", "Undo a ready order by mistake"],
    cashier: ["Bill completed orders", "Mark orders paid", "Undo a payment"],
    cleaner: ["See tables that need cleaning", "Mark tables clean", "Flag a table for cleaning"],
};

export default function ProfilePage() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const { data: session, isPending, refetch } = authClient.useSession();
    const role = useShopRole(restaurantId);
    const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });
    const user = session?.user;

    // null = not edited yet, so the field shows the saved name.
    const [draftName, setDraftName] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const name = draftName ?? user?.name ?? "";
    const changed = draftName !== null && draftName.trim() !== "" && draftName.trim() !== user?.name;

    const saveName = async (e: FormEvent) => {
        e.preventDefault();
        if (!changed) return;
        setSaving(true);
        const { error } = await authClient.updateUser({ name: name.trim() });
        setSaving(false);
        if (error) {
            toast.error(error.message ?? "Could not update your name");
            return;
        }
        await refetch();
        setDraftName(null);
        toast.success("Name updated");
    };

    if (isPending) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    const initials =
        user?.name?.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

    return (
        <div className="space-y-6 pb-20 md:pb-0 max-w-xl">
            <div className="flex items-center gap-3">
                <BackButton href={`/manage/${restaurantId}/settings`} />
                <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
            </div>

            {/* Identity */}
            <div className="relative overflow-hidden rounded-2xl bg-orange-500 p-6 text-white shadow-lg">
                <ShieldCheck className="absolute -right-4 -bottom-6 h-32 w-32 text-white/15" aria-hidden />
                <div className="relative flex flex-col items-center text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/20 text-2xl font-bold ring-4 ring-white/40">
                        {initials}
                    </div>
                    <p className="mt-3 text-xl font-bold">{user?.name}</p>
                    {role && (
                        <span className="mt-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-orange-600">
                            {ROLE_LABELS[role]}
                        </span>
                    )}
                </div>
            </div>

            {/* Details */}
            <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-100 bg-white/70 shadow-sm backdrop-blur-md dark:divide-white/10 dark:border-white/10 dark:bg-white/5">
                <DetailRow icon={Mail} label="Email" value={user?.email ?? ""} />
                <DetailRow icon={Store} label="Café" value={restaurant?.name ?? "…"} />
            </div>

            {/* Display name */}
            <form
                onSubmit={saveName}
                className="space-y-3 rounded-2xl border border-gray-100 bg-white/70 p-4 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5"
            >
                <label htmlFor="profile-name" className="text-sm font-semibold text-gray-900 dark:text-white">
                    Display name
                </label>
                <div className="flex gap-2">
                    <Input
                        id="profile-name"
                        value={name}
                        onChange={(e) => setDraftName(e.target.value)}
                        maxLength={60}
                        className="rounded-xl"
                    />
                    <Button
                        type="submit"
                        disabled={!changed || saving}
                        className="rounded-xl bg-orange-500 text-white hover:bg-orange-600"
                    >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        Save
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">Shown in the app&apos;s sidebar and on this profile.</p>
            </form>

            {/* What this role does */}
            {role && (
                <section className="space-y-2">
                    <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        What you can do
                    </h2>
                    <ul className="space-y-2 rounded-2xl border border-gray-100 bg-white/70 p-4 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5">
                        {ROLE_DUTIES[role].map((duty) => (
                            <li key={duty} className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-500 text-white">
                                    <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                                </span>
                                {duty}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}

function DetailRow({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: string }) {
    return (
        <div className="flex items-center gap-4 px-5 py-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 dark:bg-white/10">
                <Icon className="h-5 w-5 text-orange-500" aria-hidden />
            </div>
            <div className="min-w-0">
                <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
                <p className="truncate font-medium text-gray-900 dark:text-white">{value}</p>
            </div>
        </div>
    );
}

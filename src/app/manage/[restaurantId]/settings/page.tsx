"use client";

import { Id } from "@/../convex/_generated/dataModel";
import { api } from "@/../convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { convexErrorText } from "@/lib/convex-error";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
    Check,
    ChevronDown,
    Crown,
    FileBadge,
    Image as ImageIcon,
    ChevronRight,
    LifeBuoy,
    LogOut,
    Minus,
    Moon,
    Pencil,
    Phone,
    QrCode,
    Star,
    Printer,
    Sun,
    Tag,
    Users,
    type LucideIcon,
} from "lucide-react";
import { authClient } from "@/lib/auth/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { useModeAnimation, ThemeAnimationType } from "react-theme-switch-animation";
import { useShopAccess } from "@/hooks/use-shop-role";
import { FEATURES, canInShop, currentPlanLabel, hasFeature, type FeatureKey } from "@/../convex/lib/features";
import type { FunctionReturnType } from "convex/server";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { FSSAI_MESSAGE, FSSAI_PATTERN, normalizeFssai } from "@/../convex/lib/licences";
import { ROLE_LABELS, type Capability } from "@/../convex/lib/roles";

const noSubscription = () => () => {};

type SettingsLink = {
    title: string;
    icon: LucideIcon;
    href: string;
    capability?: Capability;
    feature?: FeatureKey;
    // Shown when the cafe has any of these.
    anyFeature?: FeatureKey[];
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
        {
            title: "Customer Feedback",
            icon: Star,
            href: `/manage/${restaurantId}/feedback`,
            capability: "feedback",
        },
        {
            title: "Printers & KOT",
            icon: Printer,
            href: `/manage/${restaurantId}/printers`,
            anyFeature: ["thermalPrinting", "kotIntegration"],
        },
    ];
    const manageLinks = allManageLinks.filter(
        (item) =>
            !!access &&
            (!item.capability || canInShop(access.role, access.features, item.capability)) &&
            (!item.feature || hasFeature(access.features, item.feature)) &&
            (!item.anyFeature || item.anyFeature.some((f) => hasFeature(access.features, f)))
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
                <PlanSection
                    restaurantId={restaurantId}
                    features={access.features}
                    canChangePlan={access.role === "owner" || access.role === "super_admin"}
                />
            )}

            {access && canInShop(access.role, access.features, "settings") && (
                <LicenceSection restaurantId={restaurantId} />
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

// The cafe's FSSAI food licence number, asked at onboarding. Cafes set up
// before it was asked can add it here; owners and managers can correct it.
function LicenceSection({ restaurantId }: { restaurantId: Id<"restaurants"> }) {
    const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });
    const updateSettings = useMutation(api.functions.restaurants.updateSettings);
    // null = not edited yet: show what is saved.
    const [draft, setDraft] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    if (restaurant === undefined) return null;
    const saved = restaurant?.fssaiNumber ?? "";
    const value = draft ?? saved;
    const changed = normalizeFssai(value) !== saved;

    const save = async () => {
        const fssai = normalizeFssai(value);
        if (!FSSAI_PATTERN.test(fssai)) {
            setError(FSSAI_MESSAGE);
            return;
        }
        setSaving(true);
        try {
            await updateSettings({ restaurantId, fssaiNumber: fssai });
            setDraft(null);
            setError(null);
            toast.success("FSSAI licence number saved");
        } catch (e) {
            toast.error(convexErrorText(e, "Could not save the FSSAI number"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="space-y-1">
            <h2 className="px-1 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Licences
            </h2>
            <form
                className="rounded-xl border border-gray-200 p-3 dark:border-white/10"
                onSubmit={(e) => {
                    e.preventDefault();
                    void save();
                }}
            >
                <label htmlFor="fssai-number" className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white">
                    <FileBadge className="h-4 w-4 text-muted-foreground" aria-hidden />
                    FSSAI licence number
                </label>
                <div className="mt-2 flex gap-2">
                    <Input
                        id="fssai-number"
                        inputMode="numeric"
                        placeholder="14-digit number"
                        maxLength={20}
                        value={value}
                        onChange={(e) => {
                            setDraft(e.target.value);
                            setError(null);
                        }}
                        aria-invalid={!!error}
                        aria-describedby={error ? "fssai-error" : undefined}
                    />
                    <Button type="submit" disabled={!changed || saving}>
                        {saving ? "Saving..." : "Save"}
                    </Button>
                </div>
                {error ? (
                    <p id="fssai-error" className="mt-1.5 text-xs text-destructive">
                        {error}
                    </p>
                ) : (
                    !saved && <p className="mt-1.5 text-xs text-muted-foreground">Not added yet.</p>
                )}
            </form>
        </section>
    );
}

// What this cafe's plan includes, as a dropdown, with a crown "Upgrade"
// button beside it for owners (and super admins). The button opens the
// subscription plans; choosing one sends an upgrade request that a super
// admin approves. Managers only see the list.
function PlanSection({
    restaurantId,
    features,
    canChangePlan,
}: {
    restaurantId: Id<"restaurants">;
    features: FeatureKey[];
    canChangePlan: boolean;
}) {
    const options = useQuery(api.functions.plans.planOptions, canChangePlan ? { restaurantId } : "skip");
    const [open, setOpen] = useState(false);
    const money = (n: number) =>
        new Intl.NumberFormat("en-IN", { style: "currency", currency: options?.currency ?? "INR", maximumFractionDigits: 0 }).format(n);

    return (
        <section className="space-y-1">
            <h2 className="px-1 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Your plan
            </h2>
            <Collapsible
                open={open}
                onOpenChange={setOpen}
                className="rounded-xl border border-gray-200 dark:border-white/10"
            >
                <div className="flex items-center gap-2 p-2">
                    <CollapsibleTrigger className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-gray-100/70 dark:hover:bg-white/5">
                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                                {currentPlanLabel(features)} plan
                                {options && ` · ${money(options.current.monthlyPrice)}/mo`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {open ? "Hide" : "Show"} what&apos;s included ({features.length + 1} features)
                            </p>
                        </div>
                        <ChevronDown
                            className={cn("h-4 w-4 shrink-0 text-gray-400 transition-transform", open && "rotate-180")}
                            aria-hidden
                        />
                    </CollapsibleTrigger>
                    {canChangePlan && options && (
                        <PlanUpgradeButton restaurantId={restaurantId} options={options} money={money} />
                    )}
                </div>
                <CollapsibleContent className="px-3 pb-3">
                    <ul className="space-y-1.5 border-t border-gray-200 pt-3 text-sm dark:border-white/10">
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
                    {!canChangePlan && (
                        <p className="mt-3 text-xs text-muted-foreground">
                            To change the plan, ask the cafe owner or contact Taalbe.
                        </p>
                    )}
                </CollapsibleContent>
            </Collapsible>
        </section>
    );
}

type PlanOptions = FunctionReturnType<typeof api.functions.plans.planOptions>;

// Crown "Upgrade" button that opens the subscription plans. With a request
// waiting it reads "Requested" and the plans show the request, which can be
// changed or cancelled. On the top plan it is just a "Top plan" badge.
function PlanUpgradeButton({
    restaurantId,
    options,
    money,
}: {
    restaurantId: Id<"restaurants">;
    options: PlanOptions;
    money: (n: number) => string;
}) {
    const requestUpgrade = useMutation(api.functions.plans.requestUpgrade);
    const cancelRequest = useMutation(api.functions.plans.cancelUpgradeRequest);
    const request = options.request;
    const photos = options.photos;
    // Photos can only be added, never removed, so once a cafe has them the
    // switch stays on.
    const canAddPhotos = !photos.included;
    const [open, setOpen] = useState(false);
    const [chosen, setChosen] = useState<string | null>(null);
    const [withPhotosChoice, setWithPhotos] = useState(false);
    const [busy, setBusy] = useState(false);
    const withPhotos = canAddPhotos && withPhotosChoice;

    // A plan can be picked if it is higher, or it is the current plan and
    // the owner is adding photos to it.
    const selectable = (plan: PlanOptions["plans"][number]) =>
        plan.status === "upgrade" || (plan.status === "current" && withPhotos);
    const pickable = options.plans.filter(selectable);
    const chosenPlan = options.plans.find((p) => p.id === chosen && selectable(p));
    const selected = chosenPlan?.id ?? pickable[0]?.id ?? null;
    const priceOf = (plan: PlanOptions["plans"][number]) => plan.monthlyPrice + (withPhotos ? photos.price : 0);

    if (!request && !canAddPhotos && !options.plans.some((p) => p.status === "upgrade")) {
        return (
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                <Crown className="h-3.5 w-3.5" aria-hidden /> Top plan
            </span>
        );
    }

    const openPlans = () => {
        setChosen(request?.planId ?? null);
        setWithPhotos(request?.withPhotos ?? false);
        setOpen(true);
    };

    const send = async () => {
        if (!selected) return;
        setBusy(true);
        try {
            await requestUpgrade({ restaurantId, planId: selected, withPhotos });
            toast.success("Upgrade requested. Taalbe will confirm it shortly.");
            setOpen(false);
        } catch (error) {
            toast.error(convexErrorText(error, "Could not send the request"));
        } finally {
            setBusy(false);
        }
    };

    const cancel = async () => {
        setBusy(true);
        try {
            await cancelRequest({ restaurantId });
            toast.success("Upgrade request cancelled");
            setOpen(false);
        } catch (error) {
            toast.error(convexErrorText(error, "Could not cancel the request"));
        } finally {
            setBusy(false);
        }
    };

    const unchanged = !!request && request.planId === selected && request.withPhotos === withPhotos;

    return (
        <>
            <Button
                type="button"
                size="sm"
                onClick={openPlans}
                className={cn(
                    "shrink-0 gap-1.5 rounded-full px-4 font-semibold shadow-sm",
                    request
                        ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
                        : "bg-linear-to-r from-amber-400 to-orange-500 text-white hover:from-amber-500 hover:to-orange-600"
                )}
            >
                <Crown className="h-4 w-4" aria-hidden />
                {request ? "Requested" : "Upgrade"}
            </Button>

            <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Crown className="h-5 w-5 text-amber-500" aria-hidden /> Subscription plans
                        </DialogTitle>
                        <DialogDescription>
                            You&apos;re on {options.current.label} ({money(options.current.monthlyPrice)}/mo). Pick a plan to
                            request; Taalbe switches it on once approved.
                        </DialogDescription>
                    </DialogHeader>

                    {request && (
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                            <p className="text-amber-900 dark:text-amber-200">
                                <span className="font-medium">{request.label}</span> requested ·{" "}
                                {money(request.monthlyPrice)}/mo · waiting for approval
                            </p>
                            <Button size="sm" variant="outline" disabled={busy} onClick={cancel}>
                                Cancel request
                            </Button>
                        </div>
                    )}

                    {/* With or without food photos: an add-on on top of any plan. */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300">
                                <ImageIcon className="h-4 w-4" aria-hidden />
                            </div>
                            <label htmlFor="plan-photos" className="min-w-0 text-sm">
                                <span className="font-medium">With food photos</span>
                                <span className="block text-xs text-muted-foreground">
                                    {canAddPhotos
                                        ? `Dish photos on your customer menu · +${money(photos.price)}/mo`
                                        : "Already part of your plan"}
                                </span>
                            </label>
                        </div>
                        <Switch
                            id="plan-photos"
                            checked={photos.included || withPhotosChoice}
                            disabled={!canAddPhotos || busy}
                            onCheckedChange={setWithPhotos}
                            aria-label="With food photos"
                            className="data-[state=checked]:bg-orange-500"
                        />
                    </div>

                    <div role="radiogroup" aria-label="Plans" className="space-y-3">
                        {options.plans.map((plan) => {
                            const canPick = selectable(plan);
                            const isSelected = canPick && selected === plan.id;
                            const adds = [...plan.adds, ...(withPhotos && canPick ? ["Food photos"] : [])];
                            return (
                                <button
                                    key={plan.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={isSelected}
                                    disabled={!canPick}
                                    onClick={() => setChosen(plan.id)}
                                    className={cn(
                                        "w-full rounded-xl border p-4 text-left transition-colors",
                                        canPick && "hover:border-orange-300",
                                        isSelected && "border-orange-500 bg-orange-50 ring-1 ring-orange-500 dark:bg-orange-500/10",
                                        !canPick && "cursor-default opacity-70"
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="flex items-center gap-1.5 font-semibold">
                                                {plan.id === "all" && <Crown className="h-4 w-4 text-amber-500" aria-hidden />}
                                                {plan.label}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                {money(canPick ? priceOf(plan) : plan.monthlyPrice)}/month
                                                {canPick && withPhotos && " with photos"}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {plan.status === "current" && (
                                                <span className="rounded-full bg-gray-900 px-2.5 py-0.5 text-xs font-medium text-white dark:bg-white dark:text-gray-900">
                                                    Current
                                                </span>
                                            )}
                                            {plan.status === "included" && (
                                                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">
                                                    Included
                                                </span>
                                            )}
                                            {canPick && (
                                                <span
                                                    className={cn(
                                                        "flex h-5 w-5 items-center justify-center rounded-full border-2",
                                                        isSelected ? "border-orange-500 bg-orange-500" : "border-gray-300"
                                                    )}
                                                    aria-hidden
                                                >
                                                    {isSelected && <Check className="h-3 w-3 text-white" />}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    {canPick && adds.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            {adds.map((label) => (
                                                <span
                                                    key={label}
                                                    className="rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-800 dark:bg-orange-500/15 dark:text-orange-300"
                                                >
                                                    + {label}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>
                            Close
                        </Button>
                        <Button
                            disabled={busy || !selected || unchanged}
                            onClick={send}
                            className="bg-orange-500 text-white hover:bg-orange-600"
                        >
                            {request ? "Change request" : "Send upgrade request"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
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

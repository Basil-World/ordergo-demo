"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpCircle, Inbox, Plus, Store, Trash, Pencil } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { handleError, handleSuccess } from "@/lib/error-handler";
import { ModeToggle } from "@/components/mode-toggle";
import { ProfileMenu } from "@/components/profile-menu";
import { isSuperAdminEmail } from "../../../super-admin";

import { ROLE_LABELS } from "@/../convex/lib/roles";
import { featuresOf } from "@/../convex/lib/features";
import { FeatureSummary, PricingDialog } from "@/components/admin/feature-checklist";
import { getRestaurantTheme } from "@/../convex/lib/themes";
import { homeHref } from "@/lib/shop-nav";

export default function AdminDashboard() {
    const restaurants = useQuery(api.functions.restaurants.list);
    const currentUser = useQuery(api.auth.getCurrentUser);
    const isSuperAdminUser = isSuperAdminEmail(currentUser?.email);
    // Plan upgrades owners asked for in Settings, waiting for approval.
    const planRequests = useQuery(api.functions.plans.pendingRequests, isSuperAdminUser ? {} : "skip");
    const requestFor = (id: string) => planRequests?.find((r) => r.restaurantId === id);
    // Cafes waiting on Manage → New onboardings.
    const newOnboardings = useQuery(api.functions.applications.pendingCount, isSuperAdminUser ? {} : "skip");

    return (
        <>
            <div className="container mx-auto py-10 px-4 sm:px-6">
                <div className="mb-8 space-y-4">
                    {/* Logo, title and profile share one vertically centered row; subtitle sits below. */}
                    <div>
                        <div className="flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src="/brand/taalbe-icon.png" alt="Taalbe" width={44} height={44} className="h-11 w-11 shrink-0" />
                            <h1 className="min-w-0 flex-1 truncate text-3xl font-bold tracking-tight">Dashboard</h1>
                            <ProfileMenu roleLabel={isSuperAdminUser ? ROLE_LABELS.super_admin : null} />
                        </div>
                        <p className="mt-2 text-muted-foreground">
                            Manage your restaurants and settings.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                        <ModeToggle />
                        {isSuperAdminUser && (
                            <Button asChild variant="outline" className="relative">
                                <Link href="/manage/onboardings">
                                    <Inbox className="mr-2 h-4 w-4" /> New onboardings
                                    {!!newOnboardings && (
                                        <span className="ml-1.5 rounded-full bg-orange-500 px-1.5 text-[11px] font-bold leading-5 text-white">
                                            {newOnboardings}
                                        </span>
                                    )}
                                </Link>
                            </Button>
                        )}
                        {isSuperAdminUser && <PricingDialog />}
                        {isSuperAdminUser && (
                            <Button asChild>
                                <Link href="/get-started">
                                    <Plus className="mr-2 h-4 w-4" /> Add Restaurant
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>

                {isSuperAdminUser && !!newOnboardings && (
                    <Link
                        href="/manage/onboardings"
                        className="mb-6 flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900 transition-colors hover:bg-orange-100 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200 dark:hover:bg-orange-500/15"
                    >
                        <Inbox className="h-5 w-5 shrink-0 text-orange-500" />
                        {newOnboardings === 1
                            ? "1 new cafe is waiting for approval."
                            : `${newOnboardings} new cafes are waiting for approval.`}
                        <span className="ml-auto font-semibold">Review →</span>
                    </Link>
                )}

                {isSuperAdminUser && planRequests && planRequests.length > 0 && (
                    <div className="mb-6 flex items-center gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200">
                        <ArrowUpCircle className="h-5 w-5 shrink-0 text-orange-500" />
                        {planRequests.length === 1
                            ? "1 cafe is waiting for a plan upgrade. Approve or decline it on its card below."
                            : `${planRequests.length} cafes are waiting for plan upgrades. Approve or decline them on their cards below.`}
                    </div>
                )}

                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {restaurants === undefined ? (
                        <div className="col-span-full flex items-center justify-center py-20">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                        </div>
                    ) : restaurants.length === 0 ? (
                        <div className="col-span-full text-center py-20 bg-muted/20 rounded-xl border border-dashed">
                            <Store className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                            <h3 className="text-lg font-medium">No restaurants found</h3>
                            <p className="text-muted-foreground">
                                You haven&apos;t been assigned to any restaurants yet.
                            </p>
                        </div>
                    ) : (
                        restaurants.map((restaurant) => (
                            <RestaurantCard
                                key={restaurant._id}
                                restaurant={restaurant}
                                isSuperAdmin={isSuperAdminUser}
                                planRequest={requestFor(restaurant._id)}
                            />
                        ))
                    )}
                </div>
            </div>
        </>
    );
}

type PlanRequest = FunctionReturnType<typeof api.functions.plans.pendingRequests>[number];

function RestaurantCard({
    restaurant,
    isSuperAdmin,
    planRequest,
}: {
    restaurant: any;
    isSuperAdmin: boolean;
    planRequest?: PlanRequest;
}) {
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const deleteRestaurant = useMutation(api.functions.restaurants.remove);
    const setSuspended = useMutation(api.functions.restaurants.setSuspended);
    const [isSuspendOpen, setIsSuspendOpen] = useState(false);
    const [isSwitching, setIsSwitching] = useState(false);
    const suspended = !!restaurant.suspended;

    const changeSuspended = async (next: boolean) => {
        setIsSwitching(true);
        try {
            await setSuspended({ id: restaurant._id, suspended: next });
            handleSuccess(next ? `${restaurant.name} is switched off` : `${restaurant.name} is active again`);
            setIsSuspendOpen(false);
        } catch (error) {
            handleError(error, "Failed to change cafe status");
        } finally {
            setIsSwitching(false);
        }
    };

    const handleDelete = async () => {
        try {
            await deleteRestaurant({ id: restaurant._id });
            handleSuccess("Restaurant deleted successfully");
            setIsDeleteOpen(false);
        } catch (error) {
            handleError(error, "Failed to delete restaurant");
        }
    };

    const cardTheme = getRestaurantTheme(restaurant.themeColor);

    return (
        <Card
            className={cn(
                "transition-colors relative group overflow-hidden",
                suspended ? "bg-muted/40" : "hover:bg-muted/50"
            )}
            style={{ borderTopWidth: "4px", borderTopColor: suspended ? "var(--muted-foreground)" : cardTheme.hex }}
        >
            {/* Owners and staff cannot open a switched-off cafe; super admins still can. */}
            {(!suspended || isSuperAdmin) && (
                <Link href={homeHref(restaurant._id, restaurant.myRole, featuresOf(restaurant))} className="absolute inset-0 z-0" />
            )}
            {isSuperAdmin && (
                <div className="absolute top-3 right-3 z-10 flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 bg-background/80 backdrop-blur-sm"
                    >
                        <Link
                            href={`/manage/edit/${restaurant._id}`}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Edit ${restaurant.name}`}
                        >
                            <Pencil className="h-4 w-4" />
                        </Link>
                    </Button>
                    <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
                        <AlertDialogTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={(e) => e.stopPropagation()}
                                className="h-8 w-8 text-destructive hover:text-destructive bg-background/80 backdrop-blur-sm"
                            >
                                <Trash className="h-4 w-4" />
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Delete Restaurant</AlertDialogTitle>
                                <AlertDialogDescription>
                                    Are you sure you want to delete &ldquo;{restaurant.name}&rdquo;? This action cannot be undone.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                    Delete
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            )}

            {restaurant.logoUrl && (
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Image src={restaurant.logoUrl} alt="" width={128} height={128} className="object-cover rounded-full" />
                </div>
            )}

            <CardHeader className="relative z-10 pointer-events-none flex flex-row items-center gap-4">
                {restaurant.logoUrl ? (
                    <Image src={restaurant.logoUrl} alt={restaurant.name} width={48} height={48} className="object-cover rounded-lg border" />
                ) : (
                    <div className="w-12 h-12 bg-muted rounded-lg flex items-center justify-center border">
                        <Store className="h-6 w-6 text-muted-foreground" />
                    </div>
                )}
                <div className="min-w-0">
                    <CardTitle className="flex flex-wrap items-center gap-2">
                        {restaurant.name}
                        {suspended && <Badge variant="destructive">Switched off</Badge>}
                    </CardTitle>
                    <CardDescription>{restaurant.address}</CardDescription>
                </div>
            </CardHeader>
            <CardContent className="relative z-10 pointer-events-none text-sm text-muted-foreground space-y-1">
                <p>Owner: {restaurant.ownerName || restaurant.ownerEmail || "Not assigned"}</p>
                <p>Your role: {ROLE_LABELS[restaurant.myRole as keyof typeof ROLE_LABELS]}</p>
                {isSuperAdmin && (
                    <p>
                        Plan: <FeatureSummary features={featuresOf(restaurant)} />
                    </p>
                )}
                {suspended && !isSuperAdmin && (
                    <p className="font-medium text-destructive">
                        This cafe is switched off. Contact Taalbe to restore access.
                    </p>
                )}
            </CardContent>

            {isSuperAdmin && planRequest && <PlanRequestStrip restaurantName={restaurant.name} request={planRequest} />}

            {isSuperAdmin && (
                <div className="relative z-10 flex items-center justify-between gap-3 border-t px-6 pt-3">
                    <label htmlFor={`active-${restaurant._id}`} className="text-sm">
                        <span className="font-medium">{suspended ? "Switched off" : "Active"}</span>
                        <span className="block text-xs text-muted-foreground">
                            {suspended ? "Owner, staff and QR orders are blocked" : "Cafe can use Taalbe"}
                        </span>
                    </label>
                    <Switch
                        id={`active-${restaurant._id}`}
                        checked={!suspended}
                        disabled={isSwitching}
                        aria-label={suspended ? `Switch ${restaurant.name} back on` : `Switch off ${restaurant.name}`}
                        className="data-[state=checked]:bg-orange-500"
                        onCheckedChange={(on) => (on ? changeSuspended(false) : setIsSuspendOpen(true))}
                    />
                    <AlertDialog open={isSuspendOpen} onOpenChange={setIsSuspendOpen}>
                        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Switch off {restaurant.name}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    The owner and staff will be signed out of this cafe and the QR menu will stop taking
                                    orders. Nothing is deleted, and you can switch it back on at any time.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel disabled={isSwitching}>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                    disabled={isSwitching}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        changeSuspended(true);
                                    }}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                    Switch off
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            )}
        </Card>
    );
}

// An owner's upgrade request on a cafe card: approve switches the plan's
// features on, decline clears the request.
function PlanRequestStrip({ restaurantName, request }: { restaurantName: string; request: PlanRequest }) {
    const approve = useMutation(api.functions.plans.approveUpgrade);
    const decline = useMutation(api.functions.plans.declineUpgrade);
    const [busy, setBusy] = useState<"approve" | "decline" | null>(null);
    const price = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
        request.monthlyPrice
    );

    const act = async (kind: "approve" | "decline") => {
        setBusy(kind);
        try {
            await (kind === "approve" ? approve : decline)({ restaurantId: request.restaurantId });
            handleSuccess(
                kind === "approve"
                    ? `${restaurantName} is now on ${request.label}`
                    : `Declined ${restaurantName}'s upgrade request`
            );
        } catch (error) {
            handleError(error, "Failed to update the request");
        } finally {
            setBusy(null);
        }
    };

    return (
        <div className="relative z-10 mx-6 space-y-2 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm dark:border-orange-500/30 dark:bg-orange-500/10">
            <p className="flex items-center gap-1.5 font-medium text-orange-900 dark:text-orange-200">
                <ArrowUpCircle className="h-4 w-4 text-orange-500" />
                Upgrade requested: {request.fromLabel} → {request.label}
            </p>
            <p className="text-xs text-orange-800/80 dark:text-orange-200/70">
                {price}/mo · by {request.requestedBy} · {new Date(request.requestedAt).toLocaleDateString("en-IN")}
            </p>
            <div className="flex gap-2">
                <Button
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => act("approve")}
                    className="bg-orange-500 text-white hover:bg-orange-600"
                >
                    {busy === "approve" ? "Approving…" : "Approve"}
                </Button>
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => act("decline")}>
                    {busy === "decline" ? "Declining…" : "Decline"}
                </Button>
            </div>
        </div>
    );
}

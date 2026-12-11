"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAction, useMutation, useQuery } from "convex/react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { LoaderCircle, ShieldX, Store } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { BackButton } from "@/components/back-button";
import { ImageUploadInput } from "@/components/image-upload-input";
import { ThemeColorPicker } from "@/components/admin/theme-color-picker";
import { FeatureChecklist } from "@/components/admin/feature-checklist";
import { DashboardWidgetChecklist } from "@/components/admin/dashboard-widget-checklist";
import { FEATURE_KEYS, featuresOf, type FeatureKey } from "@/../convex/lib/features";
import { DASHBOARD_WIDGET_KEYS, chosenDashboardWidgets, type DashboardWidgetKey } from "@/../convex/lib/dashboardWidgets";
import { DEFAULT_RESTAURANT_THEME } from "@/../convex/lib/themes";
import { MIN_PASSWORD_LENGTH, USERNAME_HINT, normalizeUsername, passwordProblem, usernameProblem } from "@/../convex/lib/logins";
import { convexErrorText } from "@/lib/convex-error";
import { handleError, handleSuccess } from "@/lib/error-handler";
import { isSuperAdminEmail } from "../../../../../super-admin";

const editRestaurantSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    address: z.string().min(5, "Address must be at least 5 characters"),
    currency: z.string().min(2, "Currency code required"),
    ownerEmail: z.string().email("Invalid email").or(z.literal("")),
    ownerName: z.string(),
    logoStorageId: z.custom<Id<"_storage">>().optional(),
    themeColor: z.string().optional(),
    features: z.array(z.enum(FEATURE_KEYS)),
    dashboardWidgets: z.array(z.enum(DASHBOARD_WIDGET_KEYS)),
    ownerUsername: z.string().trim(),
    ownerPassword: z.string(),
});

type EditValues = z.infer<typeof editRestaurantSchema>;

export default function EditRestaurantPage() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;

    const currentUser = useQuery(api.auth.getCurrentUser);
    const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });

    if (currentUser === undefined || restaurant === undefined) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (!isSuperAdminEmail(currentUser?.email)) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
                <ShieldX className="h-10 w-10 text-muted-foreground" />
                <div>
                    <p className="font-semibold">Only super admins can edit cafes</p>
                    <p className="text-sm text-muted-foreground">Sign in on /superadmin to manage cafes.</p>
                </div>
                <Button asChild variant="outline">
                    <Link href="/manage">Back to cafes</Link>
                </Button>
            </div>
        );
    }

    if (!restaurant) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
                <Store className="h-10 w-10 text-muted-foreground" />
                <div>
                    <p className="font-semibold">Restaurant not found</p>
                    <p className="text-sm text-muted-foreground">This cafe may have been deleted.</p>
                </div>
                <Button asChild variant="outline">
                    <Link href="/manage">Back to cafes</Link>
                </Button>
            </div>
        );
    }

    return <EditRestaurantForm restaurant={restaurant} />;
}

function EditRestaurantForm({
    restaurant,
}: {
    restaurant: {
        _id: Id<"restaurants">;
        name: string;
        address: string;
        currency: string;
        ownerEmail?: string;
        ownerName?: string;
        ownerUsername?: string;
        logoStorageId?: Id<"_storage">;
        logoUrl?: string;
        themeColor?: string;
        features?: FeatureKey[];
        dashboardWidgets?: DashboardWidgetKey[];
    };
}) {
    const router = useRouter();
    const updateRestaurant = useMutation(api.functions.restaurants.update);
    const setOwnerLogin = useAction(api.functions.logins.setOwnerLogin);
    const [saving, setSaving] = useState(false);

    const form = useForm<EditValues>({
        resolver: zodResolver(editRestaurantSchema),
        defaultValues: {
            name: restaurant.name,
            address: restaurant.address,
            currency: restaurant.currency,
            ownerEmail: restaurant.ownerEmail ?? "",
            ownerName: restaurant.ownerName ?? "",
            logoStorageId: restaurant.logoStorageId,
            themeColor: restaurant.themeColor ?? DEFAULT_RESTAURANT_THEME,
            features: featuresOf(restaurant),
            dashboardWidgets: chosenDashboardWidgets(restaurant),
            ownerUsername: restaurant.ownerUsername ?? "",
            ownerPassword: "",
        },
    });

    const editFeatures = useWatch({ control: form.control, name: "features" });

    const handleEdit = async (values: EditValues) => {
        const sameOwner = values.ownerEmail.trim().toLowerCase() === (restaurant.ownerEmail ?? "");
        const hadLogin = sameOwner && !!restaurant.ownerUsername;
        const usernameChanged = normalizeUsername(values.ownerUsername) !== (hadLogin ? restaurant.ownerUsername : "");
        const loginChange = values.ownerUsername !== "" && (usernameChanged || values.ownerPassword !== "");

        if (loginChange) {
            if (!values.ownerEmail) {
                return form.setError("ownerEmail", { message: "Add the owner's email first." });
            }
            const u = usernameProblem(values.ownerUsername);
            if (u) return form.setError("ownerUsername", { message: u });
            if (values.ownerPassword !== "" || !hadLogin) {
                const p = passwordProblem(values.ownerPassword);
                if (p) return form.setError("ownerPassword", { message: p });
            }
        }

        setSaving(true);
        try {
            await updateRestaurant({
                id: restaurant._id,
                name: values.name,
                address: values.address,
                currency: values.currency,
                ownerEmail: values.ownerEmail,
                ownerName: values.ownerName,
                logoStorageId: values.logoStorageId,
                themeColor: values.themeColor || DEFAULT_RESTAURANT_THEME,
                features: values.features,
                dashboardWidgets: values.dashboardWidgets,
            });
            if (loginChange) {
                await setOwnerLogin({
                    restaurantId: restaurant._id,
                    username: values.ownerUsername,
                    password: values.ownerPassword || undefined,
                });
            }
            handleSuccess("Restaurant updated successfully");
            router.push("/manage");
        } catch (error) {
            handleError(new Error(convexErrorText(error, "Failed to update restaurant")), "Failed to update restaurant");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen bg-background">
            <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
                <div className="flex items-center gap-3">
                    <BackButton href="/manage" label="All cafes" />
                    <div className="min-w-0">
                        <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">Edit Restaurant</h1>
                        <p className="truncate text-sm text-muted-foreground">
                            Update details, owner login, theme, and features for {restaurant.name}.
                        </p>
                    </div>
                </div>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleEdit)} className="mt-6 space-y-6">
                        <Section title="Cafe details">
                            <FormField
                                control={form.control}
                                name="logoStorageId"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Logo</FormLabel>
                                        <FormControl>
                                            <ImageUploadInput
                                                initialPreviewUrl={restaurant.logoUrl}
                                                onUploadComplete={(storageId) => field.onChange(storageId)}
                                                onRemove={() => field.onChange(undefined)}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Restaurant Name</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Burger King" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="address"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Address</FormLabel>
                                        <FormControl>
                                            <Input placeholder="123 Main St" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="currency"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Currency</FormLabel>
                                        <FormControl>
                                            <Input placeholder="INR" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </Section>

                        <Section title="Owner & login">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <FormField
                                    control={form.control}
                                    name="ownerName"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Owner Name</FormLabel>
                                            <FormControl>
                                                <Input placeholder="John Doe" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="ownerEmail"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Owner Email</FormLabel>
                                            <FormControl>
                                                <Input placeholder="owner@example.com" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <FormField
                                    control={form.control}
                                    name="ownerUsername"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Owner Username</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Not set" autoComplete="off" autoCapitalize="none" {...field} />
                                            </FormControl>
                                            <FormDescription>{USERNAME_HINT}</FormDescription>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="ownerPassword"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>
                                                {restaurant.ownerUsername ? "New Owner Password" : "Owner Password"}
                                            </FormLabel>
                                            <div className="flex gap-2">
                                                <FormControl>
                                                    <Input
                                                        autoComplete="off"
                                                        autoCapitalize="none"
                                                        spellCheck={false}
                                                        placeholder={
                                                            restaurant.ownerUsername
                                                                ? "Leave blank to keep"
                                                                : `At least ${MIN_PASSWORD_LENGTH} characters`
                                                        }
                                                        {...field}
                                                    />
                                                </FormControl>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="shrink-0"
                                                    onClick={() => {
                                                        const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
                                                        const bytes = crypto.getRandomValues(new Uint32Array(10));
                                                        form.setValue("ownerPassword", Array.from(bytes, (b) => chars[b % chars.length]).join(""), { shouldValidate: true });
                                                    }}
                                                >
                                                    Generate
                                                </Button>
                                            </div>
                                            <FormDescription>Shown in plain text so you can copy it to the owner before saving.</FormDescription>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                        </Section>

                        <Section title="Look & features">
                            <FormField
                                control={form.control}
                                name="themeColor"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Colour Theme</FormLabel>
                                        <FormControl>
                                            <ThemeColorPicker value={field.value} onChange={field.onChange} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="features"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Features</FormLabel>
                                        <FormControl>
                                            <FeatureChecklist value={field.value} onChange={field.onChange} />
                                        </FormControl>
                                        <p className="text-xs text-muted-foreground">
                                            Removing a feature hides it but keeps the cafe&apos;s data.
                                        </p>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            {editFeatures.includes("dashboard") && (
                                <FormField
                                    control={form.control}
                                    name="dashboardWidgets"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Owner dashboard</FormLabel>
                                            <FormControl>
                                                <DashboardWidgetChecklist
                                                    value={field.value}
                                                    onChange={field.onChange}
                                                    features={editFeatures}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            )}
                        </Section>

                        <div className="flex items-center justify-between gap-3 border-t pt-5">
                            <Button type="button" variant="outline" asChild>
                                <Link href="/manage">Cancel</Link>
                            </Button>
                            <Button type="submit" disabled={saving}>
                                {saving && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
                                Update Restaurant
                            </Button>
                        </div>
                    </form>
                </Form>
            </div>
        </div>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="space-y-4 rounded-2xl border p-4 sm:p-5">
            <h2 className="text-lg font-semibold">{title}</h2>
            {children}
        </section>
    );
}

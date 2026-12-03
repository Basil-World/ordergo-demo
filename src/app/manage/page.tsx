"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { useState } from "react";
import Link from "next/link";
import { Plus, Store, Trash, Pencil, Check } from "lucide-react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { handleError, handleSuccess } from "@/lib/error-handler";
import { ModeToggle } from "@/components/mode-toggle";
import UserCard from "@/components/UserCard";
import { isSuperAdminEmail } from "../../../super-admin";

import { ImageUploadInput } from "@/components/image-upload-input";
import { ROLE_LABELS } from "@/../convex/lib/roles";
import { DEFAULT_PLAN, PLAN_DESCRIPTIONS, PLAN_LABELS, PLANS, planOf, type Plan } from "@/../convex/lib/plans";
import {
    DEFAULT_RESTAURANT_THEME,
    RESTAURANT_THEMES,
    getRestaurantTheme,
} from "@/../convex/lib/themes";
import { homeHref } from "@/lib/shop-nav";

const createRestaurantSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    address: z.string().min(5, "Address must be at least 5 characters"),
    currency: z.string().min(2, "Currency code required"),
    ownerEmail: z.string().email("Invalid email"),
    ownerName: z.string().min(2, "Owner name required"),
    logoStorageId: z.custom<Id<"_storage">>().optional(),
    themeColor: z.string().optional(),
    plan: z.enum(PLANS),
});

const editRestaurantSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    address: z.string().min(5, "Address must be at least 5 characters"),
    currency: z.string().min(2, "Currency code required"),
    ownerEmail: z.string().email("Invalid email").or(z.literal("")),
    ownerName: z.string(),
    logoStorageId: z.custom<Id<"_storage">>().optional(),
    themeColor: z.string().optional(),
    plan: z.enum(PLANS),
});

// Which features a cafe gets. Only super admins see and change this.
function PlanPicker({ value, onChange }: { value: Plan; onChange: (value: Plan) => void }) {
    return (
        <div className="grid gap-2" role="radiogroup">
            {PLANS.map((plan) => {
                const selected = value === plan;
                return (
                    <button
                        key={plan}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChange(plan)}
                        className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                            selected ? "border-foreground bg-muted" : "border-border hover:bg-muted/50"
                        }`}
                    >
                        <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                selected ? "border-foreground bg-foreground text-background" : "border-muted-foreground/50"
                            }`}
                        >
                            {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                            <span className="block text-sm font-semibold">{PLAN_LABELS[plan]}</span>
                            <span className="block text-xs text-muted-foreground">{PLAN_DESCRIPTIONS[plan]}</span>
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

function ThemeColorPicker({
    value,
    onChange,
}: {
    value?: string;
    onChange: (value: string) => void;
}) {
    const active = value || DEFAULT_RESTAURANT_THEME;
    return (
        <div className="grid grid-cols-3 gap-2">
            {RESTAURANT_THEMES.map((theme) => {
                const selected = active === theme.id;
                return (
                    <button
                        key={theme.id}
                        type="button"
                        onClick={() => onChange(theme.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                            selected
                                ? "border-foreground bg-muted font-semibold"
                                : "border-border hover:bg-muted/50"
                        }`}
                    >
                        <span
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: theme.hex }}
                        >
                            {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <span className="truncate">{theme.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

export default function AdminDashboard() {
    const restaurants = useQuery(api.functions.restaurants.list);
    const createRestaurant = useMutation(api.functions.restaurants.create);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const currentUser = useQuery(api.auth.getCurrentUser);
    const isSuperAdminUser = isSuperAdminEmail(currentUser?.email, process.env.NEXT_PUBLIC_DEMO_MODE === "true");

    const form = useForm<z.infer<typeof createRestaurantSchema>>({
        resolver: zodResolver(createRestaurantSchema),
        defaultValues: {
            name: "",
            address: "",
            currency: "INR",
            ownerEmail: "",
            ownerName: "",
            logoStorageId: undefined,
            themeColor: DEFAULT_RESTAURANT_THEME,
            plan: DEFAULT_PLAN,
        },
    });

    const onSubmit = async (values: z.infer<typeof createRestaurantSchema>) => {
        try {
            await createRestaurant({
                ...values,
                logoStorageId: values.logoStorageId,
                themeColor: values.themeColor || DEFAULT_RESTAURANT_THEME,
            });
            handleSuccess("Restaurant created successfully");
            setIsDialogOpen(false);
            form.reset();
        } catch (error) {
            handleError(error, "Failed to create restaurant. Ensure you are a Super Admin.");
        }
    };

    return (
        <>
            <div className="container mx-auto py-10 px-6">
                <div className="flex justify-between items-start mb-8">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
                        <p className="text-muted-foreground">
                            Manage your restaurants and settings.
                        </p>
                    </div>
                    <div className="flex items-center gap-4">
                        <ModeToggle />
                        {isSuperAdminUser && (
                            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                                <DialogTrigger asChild>
                                    <Button>
                                        <Plus className="mr-2 h-4 w-4" /> Add Restaurant
                                    </Button>
                                </DialogTrigger>
                            <DialogContent className="sm:max-w-125 max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle>Create Restaurant</DialogTitle>
                                    <DialogDescription>
                                        Add a new shop and assign its owner. The owner then appoints managers.
                                    </DialogDescription>
                                </DialogHeader>
                                <Form {...form}>
                                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                        <FormField
                                            control={form.control}
                                            name="logoStorageId"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Logo</FormLabel>
                                                    <FormControl>
                                                        <ImageUploadInput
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
                                        <div className="grid grid-cols-2 gap-4">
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
                                        <FormField
                                            control={form.control}
                                            name="themeColor"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Colour Theme</FormLabel>
                                                    <FormControl>
                                                        <ThemeColorPicker
                                                            value={field.value}
                                                            onChange={field.onChange}
                                                        />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control}
                                            name="plan"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Plan</FormLabel>
                                                    <FormControl>
                                                        <PlanPicker value={field.value} onChange={field.onChange} />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <DialogFooter>
                                            <Button type="submit">Create</Button>
                                        </DialogFooter>
                                    </form>
                                </Form>
                            </DialogContent>
                        </Dialog>
                        )}
                    </div>
                </div>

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
                            <RestaurantCard key={restaurant._id} restaurant={restaurant} isSuperAdmin={isSuperAdminUser} />
                        ))
                    )}
                </div>
            </div>

            {currentUser && (
                <div className="fixed bottom-6 right-6 z-50">
                    <UserCard showSuperAdmin={isSuperAdminUser} />
                </div>
            )}
        </>
    );
}

function RestaurantCard({ restaurant, isSuperAdmin }: { restaurant: any; isSuperAdmin: boolean }) {
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const updateRestaurant = useMutation(api.functions.restaurants.update);
    const deleteRestaurant = useMutation(api.functions.restaurants.remove);

    const editForm = useForm<z.infer<typeof editRestaurantSchema>>({
        resolver: zodResolver(editRestaurantSchema),
        defaultValues: {
            name: restaurant.name,
            address: restaurant.address,
            currency: restaurant.currency,
            ownerEmail: restaurant.ownerEmail ?? "",
            ownerName: restaurant.ownerName ?? "",
            logoStorageId: restaurant.logoStorageId,
            themeColor: restaurant.themeColor ?? DEFAULT_RESTAURANT_THEME,
            plan: planOf(restaurant),
        },
    });

    const handleEdit = async (values: z.infer<typeof editRestaurantSchema>) => {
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
                plan: values.plan,
            });
            handleSuccess("Restaurant updated successfully");
            setIsEditOpen(false);
        } catch (error) {
            handleError(error, "Failed to update restaurant");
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
            className="hover:bg-muted/50 transition-colors relative group overflow-hidden"
            style={{ borderTopWidth: "4px", borderTopColor: cardTheme.hex }}
        >
            <Link href={homeHref(restaurant._id, restaurant.myRole, planOf(restaurant))} className="absolute inset-0 z-0" />
            {isSuperAdmin && (
                <div className="absolute top-3 right-3 z-10 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                        <DialogTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    editForm.reset({
                                        name: restaurant.name,
                                        address: restaurant.address,
                                        currency: restaurant.currency,
                                        ownerEmail: restaurant.ownerEmail ?? "",
                                        ownerName: restaurant.ownerName ?? "",
                                        logoStorageId: restaurant.logoStorageId,
                                        themeColor: restaurant.themeColor ?? DEFAULT_RESTAURANT_THEME,
                                        plan: planOf(restaurant),
                                    });
                                }}
                                className="h-8 w-8 bg-background/80 backdrop-blur-sm"
                            >
                                <Pencil className="h-4 w-4" />
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-125 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                            <DialogHeader>
                                <DialogTitle>Edit Restaurant</DialogTitle>
                                <DialogDescription>
                                    Update restaurant details.
                                </DialogDescription>
                            </DialogHeader>
                            <Form {...editForm}>
                                <form onSubmit={editForm.handleSubmit(handleEdit)} className="space-y-4">
                                    <FormField
                                        control={editForm.control}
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
                                        control={editForm.control}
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
                                        control={editForm.control}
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
                                        control={editForm.control}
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
                                    <div className="grid grid-cols-2 gap-4">
                                        <FormField
                                            control={editForm.control}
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
                                            control={editForm.control}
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
                                    <FormField
                                        control={editForm.control}
                                        name="themeColor"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Colour Theme</FormLabel>
                                                <FormControl>
                                                    <ThemeColorPicker
                                                        value={field.value}
                                                        onChange={field.onChange}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={editForm.control}
                                        name="plan"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Plan</FormLabel>
                                                <FormControl>
                                                    <PlanPicker value={field.value} onChange={field.onChange} />
                                                </FormControl>
                                                <p className="text-xs text-muted-foreground">
                                                    Moving to a smaller plan hides features but keeps the cafe&apos;s data.
                                                </p>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                                            Cancel
                                        </Button>
                                        <Button type="submit">Update</Button>
                                    </DialogFooter>
                                </form>
                            </Form>
                        </DialogContent>
                    </Dialog>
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
                <div>
                    <CardTitle>{restaurant.name}</CardTitle>
                    <CardDescription>{restaurant.address}</CardDescription>
                </div>
            </CardHeader>
            <CardContent className="relative z-10 pointer-events-none text-sm text-muted-foreground space-y-1">
                <p>Owner: {restaurant.ownerName || restaurant.ownerEmail || "Not assigned"}</p>
                <p>Your role: {ROLE_LABELS[restaurant.myRole as keyof typeof ROLE_LABELS]}</p>
                <p>Plan: {PLAN_LABELS[planOf(restaurant)]}</p>
            </CardContent>
        </Card>
    );
}

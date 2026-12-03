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
import { Plus, Store, Trash, Pencil } from "lucide-react";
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
import { FEATURE_KEYS, featuresOf } from "@/../convex/lib/features";
import { FeatureChecklist, FeatureSummary, PricingDialog } from "@/components/admin/feature-checklist";
import {
    DEFAULT_RESTAURANT_THEME,
    getRestaurantTheme,
} from "@/../convex/lib/themes";
import { homeHref } from "@/lib/shop-nav";
import { ThemeColorPicker } from "@/components/admin/theme-color-picker";

const editRestaurantSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    address: z.string().min(5, "Address must be at least 5 characters"),
    currency: z.string().min(2, "Currency code required"),
    ownerEmail: z.string().email("Invalid email").or(z.literal("")),
    ownerName: z.string(),
    logoStorageId: z.custom<Id<"_storage">>().optional(),
    themeColor: z.string().optional(),
    features: z.array(z.enum(FEATURE_KEYS)),
});

export default function AdminDashboard() {
    const restaurants = useQuery(api.functions.restaurants.list);
    const currentUser = useQuery(api.auth.getCurrentUser);
    const isSuperAdminUser = isSuperAdminEmail(currentUser?.email);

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
                        {isSuperAdminUser && <PricingDialog />}
                        {isSuperAdminUser && (
                            <Button asChild>
                                <Link href="/manage/new">
                                    <Plus className="mr-2 h-4 w-4" /> Add Restaurant
                                </Link>
                            </Button>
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
            features: featuresOf(restaurant),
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
                features: values.features,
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
            <Link href={homeHref(restaurant._id, restaurant.myRole, featuresOf(restaurant))} className="absolute inset-0 z-0" />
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
                                        features: featuresOf(restaurant),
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
                {isSuperAdmin && (
                    <p>
                        Plan: <FeatureSummary features={featuresOf(restaurant)} />
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

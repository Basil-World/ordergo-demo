"use client";

import { useQuery, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ChefHat, Phone, User } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { MenuView } from "./components/MenuView";
import { OrderView } from "./components/OrderView";
import {
    CartItem,
    MenuItem,
    PublicOffer,
    QRShell as Shell,
    computeOfferDiscount,
    makeCurrencyFormatter,
} from "./components/shared";

export default function QRMenuClient() {
    const params = useParams();
    const router = useRouter();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const tableId = params.tableId as Id<"tables">;

    const paramsReady = typeof restaurantId === "string" && !restaurantId.startsWith("%%") &&
                        typeof tableId === "string" && !tableId.startsWith("%%");

    const restaurant = useQuery(api.functions.restaurants.getPublic, paramsReady ? { id: restaurantId } : "skip");
    const table = useQuery(api.functions.tables.get, paramsReady ? { tableId } : "skip");
    const menu = useQuery(api.functions.menu.getFullMenu, paramsReady ? { restaurantId } : "skip");
    const offers = useQuery(api.functions.offers.listPublic, paramsReady ? { restaurantId } : "skip");
    const createOrder = useMutation(api.functions.orders.create);

    const [cart, setCart] = useState<CartItem[]>([]);
    const [appliedOfferId, setAppliedOfferId] = useState<string | null>(null);
    const [customerName, setCustomerName] = useState("");
    const [view, setView] = useState<"menu" | "order">("menu");
    const [infoOpen, setInfoOpen] = useState(false);
    const [placing, setPlacing] = useState(false);

    if (restaurant === undefined) {
        return (
            <Shell>
                <div className="flex min-h-dvh items-center justify-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                </div>
            </Shell>
        );
    }

    if (restaurant === null) {
        return (
            <Shell>
                <div className="flex min-h-dvh flex-col items-center justify-center space-y-4 p-6 text-center">
                    <ChefHat className="h-12 w-12 text-neutral-500" />
                    <h1 className="text-2xl font-bold">Restaurant Not Found</h1>
                    <p className="text-neutral-400">This restaurant doesn&apos;t exist or has been removed.</p>
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="flex items-center gap-2 rounded-full border border-white/10 px-5 py-2.5 text-sm"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Go Back
                    </button>
                </div>
            </Shell>
        );
    }

    if (restaurant.suspended) {
        return (
            <Shell>
                <div className="flex min-h-dvh flex-col items-center justify-center space-y-4 p-6 text-center">
                    <ChefHat className="h-12 w-12 text-neutral-500" />
                    <h1 className="text-2xl font-bold">{restaurant.name}</h1>
                    <p className="text-neutral-400">
                        Online ordering isn&apos;t available right now. Please ask a member of staff.
                    </p>
                </div>
            </Shell>
        );
    }

    const categories = menu?.categories ?? [];
    const items = (menu?.items ?? []) as MenuItem[];
    const publicOffers = (offers ?? []) as PublicOffer[];
    const format = makeCurrencyFormatter(restaurant.currency);

    const addToCart = (item: {
        _id?: string;
        itemId?: string;
        name: string;
        price: number;
        kind?: "item" | "combo";
        imageUrl?: string;
    }) => {
        const id = (item._id ?? item.itemId)!;
        const kind = item.kind ?? "item";
        setCart(prev => {
            const existing = prev.find(i => i.itemId === id && (i.kind ?? "item") === kind);
            if (existing) {
                return prev.map(i =>
                    i.itemId === id && (i.kind ?? "item") === kind
                        ? { ...i, quantity: i.quantity + 1 }
                        : i
                );
            }
            return [
                ...prev,
                {
                    itemId: id,
                    name: item.name,
                    price: item.price,
                    quantity: 1,
                    kind,
                    imageUrl: item.imageUrl,
                },
            ];
        });
    };

    const addComboToCart = (combo: PublicOffer) => {
        if (!combo.allItemsAvailable || combo.comboPrice === undefined) return;
        addToCart({
            _id: combo._id,
            name: combo.title,
            price: combo.comboPrice,
            kind: "combo",
            imageUrl: combo.imageUrl,
        });
    };

    const removeFromCart = (itemId: string, kind: "item" | "combo" = "item") => {
        setCart(prev => {
            const existing = prev.find(i => i.itemId === itemId && (i.kind ?? "item") === kind);
            if (existing && existing.quantity > 1) {
                return prev.map(i =>
                    i.itemId === itemId && (i.kind ?? "item") === kind
                        ? { ...i, quantity: i.quantity - 1 }
                        : i
                );
            }
            return prev.filter(i => !(i.itemId === itemId && (i.kind ?? "item") === kind));
        });
    };

    const toggleOffer = (offerId: string) => {
        setAppliedOfferId(prev => (prev === offerId ? null : offerId));
    };

    const subtotal = Math.round(
        cart.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100
    ) / 100;
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

    const appliedOffer = appliedOfferId
        ? publicOffers.find(o => o._id === appliedOfferId && o.kind === "offer")
        : undefined;
    const offerDiscount = computeOfferDiscount(appliedOffer, subtotal);
    const totalAmount = Math.round(Math.max(0, subtotal - offerDiscount) * 100) / 100;

    const openView = (next: "menu" | "order") => {
        setView(next);
        window.scrollTo({ top: 0 });
    };

    const handlePlaceOrder = async () => {
        if (cart.length === 0 || placing) return;
        setPlacing(true);
        try {
            const orderId = await createOrder({
                restaurantId,
                tableId,
                // Prices and the total are worked out on the server.
                items: JSON.stringify(
                    cart.map(c => ({
                        itemId: c.itemId,
                        quantity: c.quantity,
                        kind: c.kind ?? "item",
                    }))
                ),
                offerId:
                    appliedOffer && offerDiscount > 0
                        ? (appliedOffer._id as Id<"offers">)
                        : undefined,
                customerName: customerName.trim() || "Guest",
            });
            setCart([]);
            setAppliedOfferId(null);
            toast.success("Order placed successfully!");
            router.push(`/qr/${restaurantId}/${tableId}/order/${orderId}`);
        } catch (error) {
            // ConvexError messages are written for customers ("Paneer Tikka
            // is not available right now"); anything else stays generic.
            toast.error(
                error instanceof ConvexError && typeof error.data === "string"
                    ? error.data
                    : "Failed to place order"
            );
            setPlacing(false);
        }
    };

    return (
        <Shell>
            {view === "menu" || !restaurant.canOrder ? (
                <MenuView
                    restaurant={restaurant}
                    tableLabel={table?.label}
                    categories={categories}
                    items={items}
                    offers={publicOffers}
                    appliedOfferId={appliedOffer?._id ?? null}
                    cart={cart}
                    totalItems={totalItems}
                    format={format}
                    onAdd={addToCart}
                    onRemove={removeFromCart}
                    onAddCombo={addComboToCart}
                    onToggleOffer={toggleOffer}
                    onOpenOrder={() => openView("order")}
                    onOpenInfo={() => setInfoOpen(true)}
                    canOrder={restaurant.canOrder}
                    showPromoBanners={restaurant.showPromoBanners}
                    showItemImages={restaurant.showItemImages}
                />
            ) : (
                <OrderView
                    showImages={restaurant.showItemImages}
                    cart={cart}
                    items={items}
                    offers={publicOffers}
                    appliedOffer={appliedOffer}
                    offerDiscount={offerDiscount}
                    subtotal={subtotal}
                    totalAmount={totalAmount}
                    format={format}
                    customerName={customerName}
                    onCustomerNameChange={setCustomerName}
                    onAdd={addToCart}
                    onRemove={removeFromCart}
                    onSelectOffer={(id) => setAppliedOfferId(id)}
                    onBack={() => openView("menu")}
                    onPlaceOrder={handlePlaceOrder}
                    placing={placing}
                />
            )}

            <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-center">
                            <span className="text-2xl font-bold text-orange-500">orderGo</span>
                        </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-6 pt-4">
                        <div className="flex items-center gap-4">
                            <Avatar className="h-12 w-12">
                                <AvatarFallback className="bg-orange-500 text-white font-bold">B</AvatarFallback>
                            </Avatar>
                            <div>
                                <h3 className="font-bold text-orange-500">be.tech</h3>
                                <p className="text-xs text-muted-foreground">Software Development</p>
                            </div>
                        </div>
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-lg border flex items-center justify-center">
                                    <User className="h-4 w-4 text-orange-500" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground">Developer</p>
                                    <p className="font-medium">Muhammed Basil</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-lg border flex items-center justify-center">
                                    <Phone className="h-4 w-4 text-orange-500" />
                                </div>
                                <div>
                                    <p className="text-xs text-muted-foreground">Phone</p>
                                    <p className="font-medium">8129149078</p>
                                </div>
                            </div>
                        </div>
                        <p className="text-center text-xs text-muted-foreground pt-2">
                            © 2025 be.tech. All rights reserved.
                        </p>
                    </div>
                </DialogContent>
            </Dialog>
        </Shell>
    );
}

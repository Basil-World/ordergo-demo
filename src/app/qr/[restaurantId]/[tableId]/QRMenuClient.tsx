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
import { MenuView } from "./components/MenuView";
import { CafeSplash, useCafeSplash } from "./components/CafeSplash";
import { OrderView } from "./components/OrderView";
import { ItemOptionsSheet, ItemChoice } from "./components/ItemOptionsSheet";
import {
    CartItem,
    MenuItem,
    PublicOffer,
    QRShell as Shell,
    cartKey,
    computeOfferDiscount,
    makeCurrencyFormatter,
} from "./components/shared";

// The cafe's welcome splash over the menu while it loads (first visit in a
// browser session only). Convex shares the identical queries with the menu.
export default function QRMenuClient() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const tableId = params.tableId as Id<"tables">;
    const paramsReady = typeof restaurantId === "string" && !restaurantId.startsWith("%%") &&
                        typeof tableId === "string" && !tableId.startsWith("%%");
    const restaurant = useQuery(api.functions.restaurants.getPublic, paramsReady ? { id: restaurantId } : "skip");
    const table = useQuery(api.functions.tables.get, paramsReady ? { tableId } : "skip");
    const splash = useCafeSplash(restaurantId);

    return (
        <>
            <QRMenuContent />
            {splash.visible && (
                <CafeSplash
                    cafe={paramsReady ? restaurant : undefined}
                    tableLabel={table?.label}
                    onDone={splash.finish}
                />
            )}
        </>
    );
}

function QRMenuContent() {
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
    // Dish whose variant/add-ons the guest is choosing.
    const [choosing, setChoosing] = useState<MenuItem | null>(null);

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
                    <p className="text-neutral-500">This restaurant doesn&apos;t exist or has been removed.</p>
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="flex items-center gap-2 rounded-full border border-neutral-200 px-5 py-2.5 text-sm"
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
                    <p className="text-neutral-500">
                        Online ordering isn&apos;t available right now. Please ask a member of staff.
                    </p>
                </div>
            </Shell>
        );
    }

    const categories = menu?.categories ?? [];
    // A sold-out item (limited stock at 0) shows and behaves as unavailable.
    const items = (menu?.items ?? []).map((item) => ({
        ...item,
        isAvailable: item.isAvailable && !item.soldOut,
    })) as MenuItem[];
    const stockLeftOf = (id: string) => items.find((i) => i._id === id)?.stockLeft;
    const publicOffers = (offers ?? []) as PublicOffer[];
    const format = makeCurrencyFormatter(restaurant.currency);

    // Dishes the guest picks a variant / add-ons for before adding.
    const isCustomisable = (item: MenuItem) =>
        restaurant.itemOptions && ((item.variants?.length ?? 0) > 0 || (item.addons?.length ?? 0) > 0);
    const inCartOf = (itemId: string, kind: "item" | "combo" | "addon") =>
        cart.filter(i => i.itemId === itemId && (i.kind ?? "item") === kind).reduce((n, i) => n + i.quantity, 0);

    // Adds `quantity` of one cart line (same dish + same choices = same line).
    const addLine = (line: Omit<CartItem, "key" | "quantity">, quantity = 1) => {
        const kind = line.kind ?? "item";
        // Limited stock: no more than are left, across all of a dish's lines.
        const left = kind === "item" ? stockLeftOf(line.itemId) : undefined;
        const inCart = inCartOf(line.itemId, kind);
        if (left !== undefined && inCart + quantity > left) {
            toast.error(left > 0 ? `Only ${left} left` : "Sold out");
            return false;
        }
        const key = cartKey({ ...line, kind });
        setCart(prev =>
            prev.some(i => i.key === key)
                ? prev.map(i => (i.key === key ? { ...i, quantity: i.quantity + quantity } : i))
                : [...prev, { ...line, kind, key, quantity }]
        );
        return true;
    };

    // "+" on the menu: customisable dishes open the options sheet.
    const addToCart = (item: MenuItem) => {
        if (isCustomisable(item)) return setChoosing(item);
        addLine({ itemId: item._id, name: item.name, price: item.price, kind: "item", imageUrl: item.imageUrl });
    };

    // The sheet's lines (2 Full + 1 Half → two lines). The sheet already caps
    // the plates at the stock left, so they are all added together.
    const confirmChoice = (lines: ItemChoice[]) => {
        if (!choosing) return;
        for (const choice of lines) {
            addLine(
                {
                    itemId: choosing._id,
                    name: choice.name,
                    price: choice.price,
                    kind: choice.addonOnly ? "addon" : "item",
                    imageUrl: choosing.imageUrl,
                    variant: choice.variant,
                    addons: choice.addons.length > 0 ? choice.addons : undefined,
                },
                choice.quantity
            );
        }
        setChoosing(null);
    };

    const addComboToCart = (combo: PublicOffer) => {
        if (!combo.allItemsAvailable || combo.comboPrice === undefined) return;
        addLine({ itemId: combo._id, name: combo.title, price: combo.comboPrice, kind: "combo", imageUrl: combo.imageUrl });
    };

    const decrementLine = (key: string) =>
        setCart(prev =>
            prev.flatMap(i => (i.key !== key ? [i] : i.quantity > 1 ? [{ ...i, quantity: i.quantity - 1 }] : []))
        );

    // "−" on the menu: takes one off the dish's most recently added line.
    const removeFromCart = (itemId: string, kind: "item" | "combo" = "item") => {
        const line = [...cart].reverse().find(i => i.itemId === itemId && (i.kind ?? "item") === kind);
        if (line) decrementLine(line.key);
    };

    const setLineNote = (key: string, note: string) =>
        setCart(prev => prev.map(i => (i.key === key ? { ...i, note } : i)));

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
                        variant: c.variant,
                        addons: c.kind === "addon" ? undefined : c.addons,
                        addon: c.kind === "addon" ? c.addons?.[0] : undefined,
                        note: restaurant.itemNotes ? c.note?.trim() || undefined : undefined,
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
                    restaurantId={restaurantId}
                    tableId={tableId}
                    itemOptions={restaurant.itemOptions}
                    serviceCalls={restaurant.serviceCalls}
                    feedback={restaurant.feedback}
                    categories={categories}
                    items={items}
                    offers={publicOffers}
                    appliedOfferId={appliedOffer?._id ?? null}
                    cart={cart}
                    totalItems={totalItems}
                    format={format}
                    onAdd={addToCart}
                    onOpenItem={(item) =>
                        setChoosing(restaurant.itemOptions ? item : { ...item, variants: undefined, addons: undefined })
                    }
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
                    notesEnabled={restaurant.itemNotes}
                    onIncrease={(line) => addLine(line)}
                    onDecrease={decrementLine}
                    onNoteChange={setLineNote}
                    onSelectOffer={(id) => setAppliedOfferId(id)}
                    onBack={() => openView("menu")}
                    onPlaceOrder={handlePlaceOrder}
                    placing={placing}
                />
            )}

            <ItemOptionsSheet
                // No dish photo in the sheet when the cafe hides item photos.
                item={choosing && !restaurant.showItemImages ? { ...choosing, imageUrl: undefined } : choosing}
                format={format}
                maxQuantity={
                    choosing && choosing.stockLeft !== undefined
                        ? Math.max(1, choosing.stockLeft - inCartOf(choosing._id, "item"))
                        : undefined
                }
                onClose={() => setChoosing(null)}
                onConfirm={confirmChoice}
            />

            <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
                {/* Light like the rest of the guest menu, whatever the
                    device theme. */}
                <DialogContent className="max-w-sm rounded-3xl border-neutral-200 bg-white p-6 text-neutral-900 shadow-2xl [&>button]:text-neutral-500">
                    <DialogHeader className="items-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/images/taalbe-logo.png"
                            alt=""
                            width={72}
                            height={72}
                            className="h-[72px] w-[72px] rounded-[22%] shadow-lg shadow-orange-500/30"
                        />
                        <DialogTitle className="sr-only">About taalbe</DialogTitle>
                        <p className="text-center text-sm text-neutral-500">QR ordering for cafés and restaurants</p>
                    </DialogHeader>
                    <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-3 rounded-2xl bg-orange-50 p-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 font-bold text-white">
                                B
                            </div>
                            <div>
                                <h3 className="font-semibold text-neutral-900">be.tech</h3>
                                <p className="text-xs text-neutral-500">Software Development</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 p-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100">
                                <User className="h-4 w-4 text-orange-500" />
                            </div>
                            <div>
                                <p className="text-xs text-neutral-500">Developer</p>
                                <p className="font-medium">Muhammed Basil</p>
                            </div>
                        </div>
                        <a
                            href="tel:8129149078"
                            className="flex items-center gap-3 rounded-2xl border border-neutral-200 p-3 transition-colors hover:bg-neutral-50"
                        >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100">
                                <Phone className="h-4 w-4 text-orange-500" />
                            </div>
                            <div>
                                <p className="text-xs text-neutral-500">Phone</p>
                                <p className="font-medium">8129149078</p>
                            </div>
                        </a>
                        <p className="pt-2 text-center text-xs text-neutral-400">
                            © 2025 be.tech. All rights reserved.
                        </p>
                    </div>
                </DialogContent>
            </Dialog>
        </Shell>
    );
}

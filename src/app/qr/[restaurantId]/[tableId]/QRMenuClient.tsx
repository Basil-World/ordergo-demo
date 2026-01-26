"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Drawer, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Minus, Plus, ShoppingBasket, ChefHat, ArrowLeft, Search, Info, Sun, Moon, Trash2, Phone, User } from "lucide-react";
import { toast } from "sonner";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { useTheme } from "next-themes";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

type CartItem = {
    itemId: string;
    name: string;
    price: number;
    quantity: number;
};

export default function QRMenuClient() {
    const params = useParams();
    const router = useRouter();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const tableId = params.tableId as Id<"tables">;
    const { theme, setTheme } = useTheme();

    const paramsReady = typeof restaurantId === "string" && !restaurantId.startsWith("%%") &&
                        typeof tableId === "string" && !tableId.startsWith("%%");

    const restaurant = useQuery(api.functions.restaurants.get, paramsReady ? { id: restaurantId } : "skip");
    const table = useQuery(api.functions.tables.get, paramsReady ? { tableId } : "skip");
    const { categories, items } = useQuery(api.functions.menu.getFullMenu, paramsReady ? { restaurantId } : "skip") || { categories: [], items: [] };
    const createOrder = useMutation(api.functions.orders.create);

    const [cart, setCart] = useState<CartItem[]>([]);
    const [customerName, setCustomerName] = useState("");
    const [specialInstructions, setSpecialInstructions] = useState("");
    const [activeCategory, setActiveCategory] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");

    // Handle loading and error states
    if (restaurant === undefined) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
            </div>
        );
    }

    if (restaurant === null) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center space-y-4">
                <ChefHat className="w-12 h-12 text-muted-foreground" />
                <h1 className="text-2xl font-bold">Restaurant Not Found</h1>
                <p className="text-muted-foreground">This restaurant doesn't exist or has been removed.</p>
                <Button onClick={() => window.history.back()} variant="outline">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Go Back
                </Button>
            </div>
        );
    }

    const addToCart = (item: any) => {
        setCart(prev => {
            const existing = prev.find(i => i.itemId === item._id);
            if (existing) {
                return prev.map(i => i.itemId === item._id ? { ...i, quantity: i.quantity + 1 } : i);
            }
            return [...prev, { itemId: item._id, name: item.name, price: item.price, quantity: 1 }];
        });
    };

    const removeFromCart = (itemId: string) => {
        setCart(prev => {
            const existing = prev.find(i => i.itemId === itemId);
            if (existing && existing.quantity > 1) {
                return prev.map(i => i.itemId === itemId ? { ...i, quantity: i.quantity - 1 } : i);
            }
            return prev.filter(i => i.itemId !== itemId);
        });
    };

    const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

    const handlePlaceOrder = async () => {
        if (cart.length === 0) return;
        try {
            const orderId = await createOrder({
                restaurantId,
                tableId,
                items: JSON.stringify(cart),
                totalAmount,
                customerName: customerName || "Guest",
            });
            setCart([]);
            setSpecialInstructions("");
            toast.success("Order placed successfully!");
            router.push(`/qr/${restaurantId}/${tableId}/order/${orderId}`);
        } catch (e) {
            toast.error("Failed to place order");
        }
    };

    // Filter items by search and category
    const searchFiltered = items.filter(item =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredItems = activeCategory === "all"
        ? searchFiltered
        : searchFiltered.filter(i => i.categoryId === activeCategory);

    // Group items by category for "All" view
    const groupedItems = activeCategory === "all"
        ? categories.map(cat => ({
            category: cat,
            items: searchFiltered.filter(item => item.categoryId === cat._id)
        })).filter(group => group.items.length > 0)
        : null;

    const toggleTheme = () => {
        setTheme(theme === "dark" ? "light" : "dark");
    };

    // Render a menu item card
    const renderMenuItem = (item: any) => {
        const cartItem = cart.find(i => i.itemId === item._id);
        return (
            <div key={item._id} className="flex gap-4 py-4 border-b border-border/50 last:border-0">
                {/* Image */}
                {item.imageUrl && (
                    <div className="w-24 h-24 bg-muted rounded-lg overflow-hidden shrink-0">
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                )}
                {/* Details */}
                <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                        <h3 className="font-semibold text-base">{item.name}</h3>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{item.description}</p>
                        <span className={`text-xs font-medium mt-1 inline-block ${item.type === "veg"
                            ? "text-green-600"
                            : "text-red-500"
                            }`}>
                            {item.type === "veg" ? "Veg" : "Non-Veg"}
                        </span>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                        <span className="font-bold text-orange-500">₹{item.price}</span>
                        {cartItem ? (
                            <div className="flex items-center gap-1 bg-muted rounded-full">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-full hover:bg-orange-500/20"
                                    onClick={() => removeFromCart(item._id)}
                                >
                                    <Minus className="h-4 w-4" />
                                </Button>
                                <span className="text-sm font-semibold w-6 text-center">{cartItem.quantity}</span>
                                <Button
                                    size="icon"
                                    className="h-8 w-8 rounded-full bg-orange-500 hover:bg-orange-600"
                                    onClick={() => addToCart(item)}
                                >
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        ) : (
                            <Button
                                size="sm"
                                className="h-8 px-4 rounded-full bg-orange-500 hover:bg-orange-600 text-white"
                                onClick={() => addToCart(item)}
                                disabled={!item.isAvailable}
                            >
                                <Plus className="h-4 w-4 mr-1" />
                                {item.isAvailable ? "Add" : "Sold Out"}
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-background pb-24">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-background border-b">
                <div className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                        {restaurant.logoUrl ? (
                            <img src={restaurant.logoUrl} alt={restaurant.name} className="w-10 h-10 rounded-full object-cover border-2 border-orange-500/30" />
                        ) : (
                            <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center">
                                <ChefHat className="w-5 h-5 text-orange-500" />
                            </div>
                        )}
                        <div>
                            <h1 className="text-lg font-bold">{restaurant.name}</h1>
                            <p className="text-xs text-muted-foreground">{table?.label || "Table menu"}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="rounded-full">
                                    <Info className="h-5 w-5" />
                                </Button>
                            </DialogTrigger>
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
                        <Button variant="ghost" size="icon" className="rounded-full" onClick={toggleTheme}>
                            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                        </Button>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="px-4 pb-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search for food..."
                            className="pl-10 rounded-full bg-muted/50 border-0"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {/* Category Tabs */}
                <ScrollArea className="w-full whitespace-nowrap">
                    <div className="flex px-4 pb-4 gap-2">
                        <button
                            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors shrink-0 ${activeCategory === "all"
                                ? "bg-orange-500 text-white"
                                : "bg-card border border-border text-foreground hover:bg-muted"
                                }`}
                            onClick={() => setActiveCategory("all")}
                        >
                            All
                        </button>
                        {categories.map(c => (
                            <button
                                key={c._id}
                                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors shrink-0 ${activeCategory === c._id
                                    ? "bg-orange-500 text-white"
                                    : "bg-card border border-border text-foreground hover:bg-muted"
                                    }`}
                                onClick={() => setActiveCategory(c._id)}
                            >
                                {c.name}
                            </button>
                        ))}
                    </div>
                    <ScrollBar orientation="horizontal" />
                </ScrollArea>
            </div>

            {/* Menu Items */}
            <div className="px-4">
                {activeCategory === "all" && groupedItems ? (
                    // Grouped by category view
                    groupedItems.map(group => (
                        <div key={group.category._id} className="mb-4">
                            <h2 className="text-lg font-bold mb-2">
                                {group.category.name}
                            </h2>
                            <Card className="border-border/50 bg-card/50">
                                <CardContent className="p-4">
                                    {group.items.map(item => renderMenuItem(item))}
                                </CardContent>
                            </Card>
                        </div>
                    ))
                ) : (
                    // Single category view
                    <Card className="border-border/50 bg-card/50 mt-4">
                        <CardContent className="p-4">
                            {filteredItems.length > 0 ? (
                                filteredItems.map(item => renderMenuItem(item))
                            ) : (
                                <div className="py-8 text-center text-muted-foreground">
                                    <ChefHat className="w-12 h-12 mx-auto mb-2 opacity-50" />
                                    <p>No items found</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* Bottom Cart Bar */}
            {cart.length > 0 && (
                <div className="fixed bottom-0 left-0 right-0 z-40 p-4 bg-background/95 backdrop-blur-md border-t">
                    <Drawer>
                        <DrawerTrigger asChild>
                            <Button className="w-full h-14 text-lg flex justify-between px-6 rounded-xl bg-orange-500 hover:bg-orange-600 text-white">
                                <div className="flex items-center gap-3">
                                    <ShoppingBasket className="h-5 w-5" />
                                    <span className="font-medium">View Cart ({totalItems})</span>
                                </div>
                                <span className="font-bold">₹{totalAmount}</span>
                            </Button>
                        </DrawerTrigger>
                        <DrawerContent>
                            <div className="mx-auto w-full max-w-md">
                                <DrawerHeader className="border-b">
                                    <DrawerTitle className="flex items-center gap-2">
                                        <ArrowLeft className="h-5 w-5" />
                                        Your Cart ({totalItems} items)
                                    </DrawerTitle>
                                </DrawerHeader>
                                <ScrollArea className="h-[50vh]">
                                    <div className="p-4 space-y-4">
                                        {/* Cart Items */}
                                        <Card className="border-border/50 bg-card/50">
                                            <CardContent className="p-4 space-y-4">
                                                {cart.map(item => {
                                                    const menuItem = items.find(i => i._id === item.itemId);
                                                    return (
                                                        <div key={item.itemId} className="flex items-center gap-3">
                                                            {menuItem?.imageUrl && (
                                                                <div className="w-16 h-16 bg-muted rounded-lg overflow-hidden shrink-0">
                                                                    <img src={menuItem.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                                                                </div>
                                                            )}
                                                            <div className="flex-1 min-w-0">
                                                                <p className="font-medium truncate">{item.name}</p>
                                                                <p className="text-sm text-orange-500 font-semibold">₹{item.price * item.quantity}</p>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-8 w-8 rounded-full text-red-500 hover:text-red-600 hover:bg-red-500/10"
                                                                    onClick={() => setCart(prev => prev.filter(i => i.itemId !== item.itemId))}
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                                <div className="flex items-center gap-1 bg-muted rounded-full">
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 rounded-full"
                                                                        onClick={() => removeFromCart(item.itemId)}
                                                                    >
                                                                        <Minus className="h-4 w-4" />
                                                                    </Button>
                                                                    <span className="text-sm font-semibold w-6 text-center">{item.quantity}</span>
                                                                    <Button
                                                                        size="icon"
                                                                        className="h-8 w-8 rounded-full bg-orange-500 hover:bg-orange-600"
                                                                        onClick={() => addToCart({ _id: item.itemId, ...item })}
                                                                    >
                                                                        <Plus className="h-4 w-4" />
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </CardContent>
                                        </Card>

                                        {/* Special Instructions */}
                                        <Card className="border-border/50 bg-card/50">
                                            <CardContent className="p-4">
                                                <label className="text-sm font-medium mb-2 block">Special Instructions</label>
                                                <Textarea
                                                    placeholder="Any allergies or special requests..."
                                                    value={specialInstructions}
                                                    onChange={(e) => setSpecialInstructions(e.target.value)}
                                                    className="resize-none"
                                                    rows={3}
                                                />
                                            </CardContent>
                                        </Card>
                                    </div>
                                </ScrollArea>
                                <div className="p-4 border-t space-y-4">
                                    <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Total Amount</span>
                                        <span className="text-2xl font-bold text-orange-500">₹{totalAmount}</span>
                                    </div>
                                    <Button
                                        className="w-full h-14 text-lg rounded-xl bg-orange-500 hover:bg-orange-600 text-white"
                                        onClick={handlePlaceOrder}
                                    >
                                        Place Order
                                    </Button>
                                </div>
                            </div>
                        </DrawerContent>
                    </Drawer>
                </div>
            )}
        </div>
    );
}

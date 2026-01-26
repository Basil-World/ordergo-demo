"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDistanceToNow } from "date-fns";
import { Check, ChefHat, Loader2, Printer, Undo, X, Filter } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";
import { printOrderReceipt } from "@/lib/print-receipt";

export default function OrdersPage() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const [filter, setFilter] = useState("all");

    const pageData = useQuery(api.functions.pages.getOrdersPageData, { restaurantId });
    const updateStatus = useMutation(api.functions.orders.updateStatus);

    // Loading state
    if (pageData === undefined) {
        return (
            <div className="flex h-[50vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    const handlePrintReceipt = (order: NonNullable<typeof pageData>["orders"][number]) => {
        if (!pageData?.restaurant) {
            toast.error("Restaurant info not loaded");
            return;
        }
        printOrderReceipt(order, pageData.restaurant, order.tableNumber);
    };

    const handleStatusUpdate = async (orderId: Id<"orders">, status: any) => {
        try {
            await updateStatus({ orderId, restaurantId, status });
            toast.success(`Order marked as ${status}`);
        } catch (e) {
            toast.error("Failed to update status");
        }
    };

    const handleUndo = async (orderId: Id<"orders">, currentStatus: string) => {
        let previousStatus = "";
        switch (currentStatus) {
            case "preparing": previousStatus = "pending"; break;
            // case "ready": previousStatus = "preparing"; break; // Cannot undo ready from orders page
            case "served": previousStatus = "ready"; break;
            case "completed": previousStatus = "served"; break;
            case "cancelled": previousStatus = "pending"; break; // Simplification: Cancelled goes back to pending
            case "paid": previousStatus = "completed"; break; // Just in case, though logically served/completed flow
            default: return; // Nothing to undo for pending or unknown
        }

        if (previousStatus) {
            try {
                await updateStatus({ orderId, restaurantId, status: previousStatus as any });
                toast.success(`Status reverted to ${previousStatus}`);
            } catch (e) {
                toast.error("Failed to undo status");
            }
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case "pending": return "bg-blue-500";
            case "preparing": return "bg-primary text-primary-foreground";
            case "ready": return "bg-green-500";
            case "served": return "bg-emerald-600";
            case "paid": return "bg-gray-500";
            case "cancelled": return "bg-red-500";
            default: return "bg-gray-500";
        }
    };

    const orders = pageData?.orders;
    const filteredOrders = orders?.filter(order => {
        if (filter === "all") return order.status !== "completed" && order.status !== "cancelled" && order.status !== "paid";
        if (filter === "history") return order.status === "completed" || order.status === "cancelled" || order.status === "paid";
        return order.status === filter;
    });

    return (
        <div className="space-y-4 pb-24">
            <div className="hidden md:flex items-center justify-between">
                <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
                <Select value={filter} onValueChange={setFilter}>
                    <SelectTrigger className="w-[140px] rounded-full bg-white/80 dark:bg-white/5 border-gray-200 dark:border-white/10">
                        <Filter className="h-4 w-4 mr-2 text-gray-500" />
                        <SelectValue placeholder="Filter" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Active</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="preparing">Preparing</SelectItem>
                        <SelectItem value="ready">Ready</SelectItem>
                        <SelectItem value="history">History</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* Mobile Floating Filter FAB */}
            <MobileFilterFAB filter={filter} setFilter={setFilter} />

            <div className="space-y-3">
                {filteredOrders?.map((order, index) => {
                    const items = JSON.parse(order.items);
                    return (
                        <div key={order._id} className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all">
                            <div className="p-4">
                                {/* Header */}
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                                            #{order.orderNumber ?? order._id.slice(-4).toUpperCase()}
                                        </h3>
                                        <span className="text-sm text-gray-500 dark:text-gray-400">
                                            {order.tableLabel}
                                        </span>
                                    </div>
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                                        {order.status === 'paid' ? 'completed' : order.status}
                                    </span>
                                </div>

                                {/* Action Buttons - Full width on mobile */}
                                <div className="flex flex-wrap gap-2 mb-3">
                                    {order.status === "pending" && (
                                        <>
                                            <Button
                                                className="bg-green-600 hover:bg-green-700 text-white flex-1 sm:flex-none"
                                                onClick={() => handleStatusUpdate(order._id, "preparing")}
                                            >
                                                <ChefHat className="mr-2 h-4 w-4" /> Take Order
                                            </Button>
                                            <Button
                                                className="bg-red-600 hover:bg-red-700 text-white shrink-0"
                                                onClick={() => handleStatusUpdate(order._id, "cancelled")}
                                            >
                                                <X className="h-4 w-4 mr-1" />
                                                Cancel
                                            </Button>
                                        </>
                                    )}
                                    {order.status === "preparing" && (
                                        <div className="flex items-center gap-2 flex-1 sm:flex-none">
                                            <div className="text-sm text-orange-500 font-medium py-2 px-3 bg-orange-500/10 rounded-md flex-1 text-center sm:text-left">
                                                In Kitchen
                                            </div>
                                            <Button
                                                variant="outline"
                                                onClick={() => handleUndo(order._id, order.status)}
                                                className="gap-2"
                                            >
                                                <Undo className="h-4 w-4" />
                                                Undo
                                            </Button>
                                        </div>
                                    )}
                                    {order.status === "ready" && (
                                        <Button
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white flex-1 sm:flex-none"
                                            onClick={() => handleStatusUpdate(order._id, "served")}
                                        >
                                            <Check className="mr-2 h-4 w-4" /> Mark Served
                                        </Button>
                                    )}
                                    {order.status === "served" && (
                                        <>
                                            <Button
                                                variant="secondary"
                                                className="flex-1 sm:flex-none"
                                                onClick={() => handleStatusUpdate(order._id, "completed")}
                                            >
                                                <Check className="mr-2 h-4 w-4" /> Complete
                                            </Button>
                                            <Button
                                                variant="outline"
                                                className="gap-2"
                                                onClick={() => handleUndo(order._id, order.status)}
                                            >
                                                <Undo className="h-4 w-4" />
                                                Undo
                                            </Button>
                                        </>
                                    )}
                                    {(order.status === "paid" || order.status === "completed") && (
                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handlePrintReceipt(order)}
                                            >
                                                <Printer className="h-4 w-4 mr-1" />
                                                Print
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="gap-2"
                                                onClick={() => handleUndo(order._id, order.status)}
                                            >
                                                <Undo className="h-4 w-4" />
                                                Undo
                                            </Button>
                                        </div>
                                    )}
                                </div>

                                {/* Order Items */}
                                <div className="bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 rounded-xl p-3">
                                    <div className="space-y-1">
                                        {items.map((item: any, idx: number) => (
                                            <div key={idx} className="flex justify-between text-sm">
                                                <span className="flex items-center gap-2">
                                                    <span className="w-5 h-5 rounded-full bg-white dark:bg-white/10 border border-gray-200 dark:border-white/20 text-xs font-medium flex items-center justify-center shrink-0 text-gray-700 dark:text-gray-300">
                                                        {item.quantity}
                                                    </span>
                                                    <span className="truncate text-gray-700 dark:text-gray-300">{item.name}</span>
                                                </span>
                                                <span className="text-gray-500 dark:text-gray-400 font-medium shrink-0 ml-2">₹{item.price * item.quantity}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex justify-end mt-3 pt-2 border-t border-gray-200 dark:border-white/10">
                                        <div className="text-lg font-bold text-gray-900 dark:text-white">
                                            ₹{order.totalAmount}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
                {filteredOrders?.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <p className="text-gray-500 dark:text-gray-400">No orders found</p>
                    </div>
                )}
            </div>
        </div>
    );
}


function MobileFilterFAB({ filter, setFilter }: { filter: string, setFilter: (val: string) => void }) {
    const [isOpen, setIsOpen] = useState(false);

    // Close when clicking outside
    useEffect(() => {
        if (isOpen) {
            const handleClick = () => setIsOpen(false);
            // Delay adding listener to prevent immediate closing from the opening click
            const timer = setTimeout(() => window.addEventListener('click', handleClick), 0);
            return () => {
                clearTimeout(timer);
                window.removeEventListener('click', handleClick);
            };
        }
    }, [isOpen]);

    return (
        <div className="md:hidden fixed bottom-4 right-4 z-50" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className={`flex items-center justify-center p-3 rounded-full shadow-xl transition-all ${isOpen
                        ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white border-transparent"
                        : "bg-white/90 dark:bg-black/90 backdrop-blur-md border border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-400"
                        }`}
                >
                    <Filter className="h-5 w-5" />
                </button>

                {isOpen && (
                    <div className="absolute bottom-14 right-0 flex flex-col gap-1 bg-white/95 dark:bg-black/95 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-2xl p-2 shadow-xl min-w-[140px] animate-in slide-in-from-bottom-2 fade-in duration-200">
                        {[
                            { value: "all", label: "Active" },
                            { value: "pending", label: "Pending" },
                            { value: "preparing", label: "Preparing" },
                            { value: "ready", label: "Ready" },
                            { value: "history", label: "History" },
                        ].map((item) => (
                            <button
                                key={item.value}
                                onClick={() => {
                                    setFilter(item.value);
                                    setIsOpen(false);
                                }}
                                className={`px-4 py-2 text-sm font-medium rounded-xl text-left transition-all ${filter === item.value
                                    ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white"
                                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                                    }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// Ensure useEffect is imported

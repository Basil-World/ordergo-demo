"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { ArrowRightLeft, Check, ChefHat, History, Loader2, Plus, Printer, Undo, X } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { ExpandableCard } from "@/components/expandable-card";
import { StaffPanelAction } from "@/components/staff-panel-action";
import { printOrderReceipt } from "@/lib/print-receipt";
import { OrderProgress } from "@/components/order-progress";
import { LineNote, ServiceRequests } from "@/components/service-requests";
import { KotButton, OrderOriginTags } from "@/components/printing/kot-button";
import { NewOrderDialog } from "@/components/orders/new-order-dialog";
import { MoveTableDialog } from "@/components/orders/move-table-dialog";
import { useShopAccess } from "@/hooks/use-shop-role";
import { canInShop, hasFeature } from "@/../convex/lib/features";

// One toggle per stage, from taking the order to serving it. History (finished
// orders) has its own toggle beside the board heading.
const WAITER_TABS = [
    { value: "pending", label: "Pending" },
    { value: "preparing", label: "Preparing" },
    { value: "ready", label: "Ready" },
    { value: "served", label: "Served" },
] as const;
type WaiterView = (typeof WAITER_TABS)[number]["value"] | "history";
const HISTORY_STATUSES = ["completed", "cancelled", "paid"];
const inView = (view: WaiterView, status: string) =>
    view === "history" ? HISTORY_STATUSES.includes(status) : status === view;

export default function OrdersPage() {
    const params = useParams();
    const restaurantId = params.restaurantId as Id<"restaurants">;
    const [filter, setFilter] = useState<WaiterView>("pending");
    const [newOrderOpen, setNewOrderOpen] = useState(false);
    const [moveOpen, setMoveOpen] = useState(false);
    const access = useShopAccess(restaurantId);
    const canTakeOrders = !!access && canInShop(access.role, access.features, "takeOrders");
    const canMoveTables = !!access && canInShop(access.role, access.features, "moveTables");
    // With billing, a served order goes straight to Billing and closes when
    // paid. Without it, the waiter closes it here.
    const waiterCompletes = !!access && !hasFeature(access.features, "billing");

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
            case "pending": return "bg-red-500 text-white";
            case "preparing": return "bg-orange-500 text-white";
            case "ready": return "bg-green-500 text-white";
            case "served": return "bg-emerald-600 text-white";
            case "paid": return "bg-gray-500 text-white";
            case "cancelled": return "bg-zinc-700 text-white";
            default: return "bg-gray-500 text-white";
        }
    };

    const orders = pageData?.orders ?? [];
    const countFor = (view: WaiterView) => orders.filter((o) => inView(view, o.status)).length;
    const filteredOrders = orders
        .filter((order) => inView(filter, order.status))
        // Oldest first on the live stages; newest first in History.
        .sort((a, b) => (filter === "history" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));

    return (
        <div className="space-y-4 pb-24">
            <h1 className="hidden md:block text-3xl font-bold tracking-tight">Orders</h1>

            <ServiceRequests restaurantId={restaurantId} />

            {(canTakeOrders || canMoveTables) && (
                <div className="flex items-center gap-2">
                    {canMoveTables && (
                        <Button variant="outline" className="gap-2 rounded-full" onClick={() => setMoveOpen(true)}>
                            <ArrowRightLeft className="h-4 w-4" />
                            Change / merge table
                        </Button>
                    )}
                    {canTakeOrders && (
                        <Button
                            className="ml-auto gap-1.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white"
                            onClick={() => setNewOrderOpen(true)}
                        >
                            <Plus className="h-4 w-4" />
                            New order
                        </Button>
                    )}
                </div>
            )}
            <NewOrderDialog restaurantId={restaurantId} open={newOrderOpen} onOpenChange={setNewOrderOpen} />
            <MoveTableDialog restaurantId={restaurantId} open={moveOpen} onOpenChange={setMoveOpen} />

            <StaffPanelAction>
                <button
                    type="button"
                    aria-pressed={filter === "history"}
                    onClick={() => setFilter(filter === "history" ? "pending" : "history")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-full border shadow-sm transition-all ${
                        filter === "history"
                            ? "bg-black text-white border-black dark:bg-white dark:text-black dark:border-white"
                            : "bg-white/80 dark:bg-white/5 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:text-gray-900 dark:hover:text-white"
                    }`}
                >
                    <History className="h-4 w-4" aria-hidden />
                    History
                </button>
            </StaffPanelAction>

            {/* Status toggles: taking the order through to serving it */}
            <div
                role="tablist"
                aria-label="Order status"
                className="flex gap-0.5 sm:gap-1 p-1 sm:p-1.5 bg-white/80 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-full overflow-x-auto no-scrollbar shadow-sm"
            >
                {WAITER_TABS.map((tab) => {
                    const active = filter === tab.value;
                    const count = countFor(tab.value);
                    return (
                        <button
                            key={tab.value}
                            role="tab"
                            aria-selected={active}
                            onClick={() => setFilter(tab.value)}
                            className={`flex-1 flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-2 text-xs sm:text-sm font-medium rounded-full whitespace-nowrap transition-all ${
                                active
                                    ? `${getStatusColor(tab.value)} shadow-sm`
                                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                            }`}
                        >
                            {tab.label}
                            <span
                                className={`min-w-4 sm:min-w-5 px-1 sm:px-1.5 rounded-full text-[10px] sm:text-xs leading-4 sm:leading-5 ${
                                    active ? "bg-white/25 text-white" : getStatusColor(tab.value)
                                }`}
                            >
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className="space-y-3">
                {filteredOrders.map((order) => {
                    const items = JSON.parse(order.items);
                    return (
                        <ExpandableCard
                        key={order._id}
                            title={order.tableLabel}
                            meta={
                                <>
                                    <span className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                                        Order {order.orderNumber ?? order._id.slice(-4).toUpperCase()}
                                    </span>
                                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                                        {order.status === 'paid' ? 'completed' : order.status}
                                    </span>
                                </>
                            }
                        >
                                <OrderProgress status={order.status} className="mb-4" />
                                <div className="mb-3 empty:hidden">
                                    <OrderOriginTags order={order} />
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
                                                    <span className="min-w-0 text-gray-700 dark:text-gray-300">
                                                        <span className="block truncate">{item.name}</span>
                                                        <LineNote note={item.note} />
                                                    </span>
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

                                {/* Action Buttons - at the bottom of the card */}
                                <div className="flex flex-wrap gap-2 mt-3 empty:hidden">
                                    {order.status === "pending" && (
                                        <>
                                            <Button
                                                className="bg-red-600 hover:bg-red-700 text-white shrink-0"
                                                onClick={() => handleStatusUpdate(order._id, "cancelled")}
                                            >
                                                <X className="h-4 w-4 mr-1" />
                                                Cancel
                                            </Button>
                                            <Button
                                                className="bg-green-600 hover:bg-green-700 text-white flex-1 sm:flex-none"
                                                onClick={() => handleStatusUpdate(order._id, "preparing")}
                                            >
                                                <ChefHat className="mr-2 h-4 w-4" /> Take Order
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
                                            {waiterCompletes && (
                                                <Button
                                                    className="bg-blue-600 hover:bg-blue-700 text-white flex-1 sm:flex-none"
                                                    onClick={() => handleStatusUpdate(order._id, "completed")}
                                                >
                                                    <Check className="mr-2 h-4 w-4" /> Complete
                                                </Button>
                                            )}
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
                                    {["preparing", "ready", "served"].includes(order.status) && (
                                        <KotButton
                                            restaurantId={restaurantId}
                                            order={order}
                                            tableLabel={order.tableLabel}
                                            size="default"
                                        />
                                    )}
                                </div>
                        </ExpandableCard>
                    );
                })}
                {filteredOrders.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <p className="text-gray-500 dark:text-gray-400">{filter === "history" ? "No finished orders yet" : `No ${filter} orders`}</p>
                    </div>
                )}
            </div>
        </div>
    );
}

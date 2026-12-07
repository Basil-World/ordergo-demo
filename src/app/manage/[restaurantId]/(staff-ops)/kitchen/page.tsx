"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChefHat, Clock, Check, Undo } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { OrderProgress } from "@/components/order-progress";
import { ExpandableCard } from "@/components/expandable-card";
import { LineNote } from "@/components/service-requests";
import { KotButton, OrderOriginTags } from "@/components/printing/kot-button";

export default function KitchenPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  const pageData = useQuery(api.functions.pages.getOrdersPageData, { restaurantId });
  const updateStatus = useMutation(api.functions.orders.updateStatus);
  const [filter, setFilter] = useState("preparing");

  const orders = pageData?.orders;

  const handleReady = async (orderId: Id<"orders">) => {
    try {
      await updateStatus({ orderId, restaurantId, status: "ready" });
      // The order leaves the Preparing list straight away, so offer the undo here.
      toast.success("Order marked as ready", {
        duration: 8000,
        action: { label: "Undo", onClick: () => handleUndo(orderId, "ready") },
      });
    } catch (e) {
      toast.error("Failed to update");
    }
  };

  const handleUndo = async (orderId: Id<"orders">, currentStatus: string) => {
    if (currentStatus === "ready") {
      try {
        await updateStatus({ orderId, restaurantId, status: "preparing" as any });
        toast.success("Status reverted to preparing");
      } catch (e) {
        toast.error("Failed to undo status");
      }
    }
  };

  const kitchenOrders = orders?.filter(o => {
    if (filter === "preparing") return o.status === "preparing";
    if (filter === "ready") return o.status === "ready";
    return o.status === "preparing" || o.status === "ready";
  });

  const preparingCount = orders?.filter(o => o.status === "preparing").length || 0;
  const readyCount = orders?.filter(o => o.status === "ready").length || 0;

  return (
    <div className="space-y-6">
      <div className="hidden md:flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
            <ChefHat className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Kitchen</h1>
        </div>
        <div className="flex gap-2">
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
            {preparingCount} Preparing
          </span>
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400">
            {readyCount} Ready
          </span>
        </div>
      </div>

      {/* Preparing / Ready toggles, on every screen size */}
      <div
        role="tablist"
        aria-label="Kitchen orders"
        className="flex gap-1 p-1.5 bg-white/80 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-full shadow-sm"
      >
        {([
          { value: "preparing", label: "Preparing", count: preparingCount, color: "bg-orange-500" },
          { value: "ready", label: "Ready", count: readyCount, color: "bg-green-500" },
        ] as const).map((tab) => {
          const active = filter === tab.value;
          return (
            <button
              key={tab.value}
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.value)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-full transition-all",
                active
                  ? `${tab.color} text-white shadow-sm`
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "min-w-5 px-1.5 rounded-full text-xs leading-5 text-white",
                  active ? "bg-white/25" : tab.color
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {kitchenOrders?.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
          <div className="p-4 bg-gray-100 dark:bg-white/5 rounded-full">
            <ChefHat className="h-10 w-10 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-500 dark:text-gray-400">
            {filter === "ready" ? "No orders waiting for the waiter" : "No orders to prepare"}
          </p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {kitchenOrders?.map((order) => (
          <KitchenOrderCard
            key={order._id}
            order={order}
            restaurantId={restaurantId}
            onReady={() => handleReady(order._id)}
            onUndo={() => handleUndo(order._id, order.status)}
          />
        ))}
      </div>
    </div>
  );
}

type KitchenOrder = {
  _id: Id<"orders">;
  status: string;
  items: string;
  orderNumber?: number;
  tableLabel: string;
  createdAt: number;
  preparingAt?: number;
  customerName?: string;
  source?: "qr" | "staff";
  takenBy?: string;
  kotPrintedAt?: number;
  kotSentAt?: number;
  kotError?: string;
  movedFromTableId?: string;
};

type KitchenOrderItem = { name: string; quantity: number; note?: string };

// Collapsed: table and order number only. Tap to reveal items and actions.
function KitchenOrderCard({
  order,
  restaurantId,
  onReady,
  onUndo,
}: {
  order: KitchenOrder;
  restaurantId: Id<"restaurants">;
  onReady: () => void;
  onUndo: () => void;
}) {
  const isReady = order.status === "ready";
  const items: KitchenOrderItem[] = JSON.parse(order.items);
  const orderNumber = order.orderNumber ?? order._id.slice(-4).toUpperCase();
  const waitTime = formatDistanceToNow(order.preparingAt ?? order.createdAt, { addSuffix: false });

  return (
    <ExpandableCard
      title={order.tableLabel}
      meta={<span className="text-sm font-semibold text-gray-600 dark:text-gray-300">Order {orderNumber}</span>}
      className={isReady ? "border-green-300 dark:border-green-500/30" : "border-orange-300 dark:border-orange-500/30"}
      headerClassName={
        isReady
          ? "bg-green-50 hover:bg-green-100/70 dark:bg-green-500/10 dark:hover:bg-green-500/15"
          : "bg-orange-50 hover:bg-orange-100/70 dark:bg-orange-500/10 dark:hover:bg-orange-500/15"
      }
    >
      <div className="space-y-4">
        <OrderProgress status={order.status} />
        <OrderOriginTags order={order} />
        <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>
            {items.length} {items.length === 1 ? "item" : "items"}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {waitTime}
          </span>
        </div>
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="bg-gray-100 dark:bg-white/10 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold text-gray-700 dark:text-gray-300">
                {item.quantity}
              </span>
              <span className="min-w-0 pt-0.5">
                <span className="block font-medium text-gray-900 dark:text-white">{item.name}</span>
                <LineNote note={item.note} />
              </span>
            </li>
          ))}
        </ul>
        {!isReady && (
          <div className="flex gap-2">
            <Button className="flex-1 rounded-full bg-green-500 hover:bg-green-600 text-white" onClick={onReady}>
              <Check className="mr-2 h-4 w-4" />
              Mark Ready
            </Button>
            <KotButton restaurantId={restaurantId} order={order} tableLabel={order.tableLabel} size="default" />
          </div>
        )}
        {isReady && (
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm text-green-600 dark:text-green-400 font-medium py-2">Waiting for waiter</div>
            <Button size="sm" className="rounded-full gap-2 bg-red-600 hover:bg-red-700 text-white" onClick={onUndo}>
              <Undo className="h-4 w-4" />
              Not ready
            </Button>
          </div>
        )}
      </div>
    </ExpandableCard>
  );
}

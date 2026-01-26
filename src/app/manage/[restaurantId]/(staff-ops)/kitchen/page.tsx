"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChefHat, Clock, Check, Undo, Filter } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import React, { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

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
      toast.success("Order marked as ready");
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

      {/* Modern Pill Tabs - Hidden on Mobile */}
      <div className="hidden md:flex p-1.5 bg-white/80 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-full shadow-sm">
        <button
          onClick={() => setFilter("preparing")}
          className={cn(
            "flex-1 px-4 py-2 text-sm font-medium rounded-full transition-all text-center",
            filter === "preparing"
              ? "bg-orange-500 text-white shadow-sm"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          )}
        >
          Preparing ({preparingCount})
        </button>
        <button
          onClick={() => setFilter("ready")}
          className={cn(
            "flex-1 px-4 py-2 text-sm font-medium rounded-full transition-all text-center",
            filter === "ready"
              ? "bg-green-500 text-white shadow-sm"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          )}
        >
          Ready ({readyCount})
        </button>
      </div>

      <MobileKitchenFilter
        filter={filter}
        setFilter={setFilter}
        counts={{ preparing: preparingCount, ready: readyCount }}
      />

      {kitchenOrders?.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
          <div className="p-4 bg-gray-100 dark:bg-white/5 rounded-full">
            <ChefHat className="h-10 w-10 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-500 dark:text-gray-400">No orders to prepare</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {kitchenOrders?.map((order) => {
          const items = JSON.parse(order.items);
          const waitTime = order.preparingAt
            ? formatDistanceToNow(order.preparingAt, { addSuffix: false })
            : formatDistanceToNow(order.createdAt, { addSuffix: false });

          return (
            <div
              key={order._id}
              className={cn(
                "bg-white/70 dark:bg-white/5 backdrop-blur-md border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all",
                order.status === "ready" ? "border-green-300 dark:border-green-500/30" : "border-orange-300 dark:border-orange-500/30"
              )}
            >
              <div className={cn(
                "px-4 py-3 flex justify-between items-center",
                order.status === "ready" ? "bg-green-50 dark:bg-green-500/10" : "bg-orange-50 dark:bg-orange-500/10"
              )}>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-900 dark:text-white">
                    {order.orderNumber ?? order._id.slice(-4).toUpperCase()}
                  </span>
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-xs font-medium",
                    order.status === "ready" ? "bg-green-500 text-white" : "bg-orange-500 text-white"
                  )}>
                    {order.status}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
                  <Clock className="h-3 w-3" />
                  {waitTime}
                </div>
              </div>
              <div className="p-4">
                <div className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                  {order.tableLabel}
                </div>
                <div className="space-y-2 mb-4">
                  {items.map((item: any, idx: number) => (
                    <div key={idx} className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <span className="bg-gray-100 dark:bg-white/10 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold text-gray-700 dark:text-gray-300">
                          {item.quantity}
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">{item.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
                {order.status === "preparing" && (
                  <Button
                    className="w-full rounded-full bg-green-500 hover:bg-green-600 text-white"
                    onClick={() => handleReady(order._id)}
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Mark Ready
                  </Button>
                )}
                {order.status === "ready" && (
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm text-green-600 dark:text-green-400 font-medium py-2">
                      Waiting for waiter
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full gap-2"
                      onClick={() => handleUndo(order._id, order.status)}
                    >
                      <Undo className="h-4 w-4" />
                      Undo
                    </Button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MobileKitchenFilter({ filter, setFilter, counts }: { filter: string, setFilter: (val: string) => void, counts: { preparing: number, ready: number } }) {
  const [isOpen, setIsOpen] = useState(false);

  // Close when clicking outside
  useEffect(() => {
    if (isOpen) {
      const handleClick = () => setIsOpen(false);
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
            <button
              onClick={() => {
                setFilter("preparing");
                setIsOpen(false);
              }}
              className={`px-4 py-2 text-sm font-medium rounded-xl text-left transition-all flex justify-between items-center ${filter === "preparing"
                ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                }`}
            >
              Preparing
              <span className={`text-xs ml-2 ${filter === "preparing" ? "bg-white/20" : "bg-gray-100 dark:bg-white/10"} px-1.5 py-0.5 rounded-full`}>
                {counts.preparing}
              </span>
            </button>
            <button
              onClick={() => {
                setFilter("ready");
                setIsOpen(false);
              }}
              className={`px-4 py-2 text-sm font-medium rounded-xl text-left transition-all flex justify-between items-center ${filter === "ready"
                ? "bg-green-500 text-white"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                }`}
            >
              Ready
              <span className={`text-xs ml-2 ${filter === "ready" ? "bg-white/20" : "bg-gray-100 dark:bg-white/10"} px-1.5 py-0.5 rounded-full`}>
                {counts.ready}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


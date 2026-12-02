"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays } from "date-fns";
import { Calendar, Printer, IndianRupee, ShoppingBag, RotateCcw, Filter } from "lucide-react";
import { printOrderReceipt } from "@/lib/print-receipt";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import BillingSettingsDialog from "./BillingSettingsDialog";
import { useShopRole } from "@/hooks/use-shop-role";
import { can } from "@/../convex/lib/roles";
import { useEffect } from "react";

type DateRange = "today" | "yesterday" | "week" | "month" | "all";

export default function BillingPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const role = useShopRole(restaurantId);

  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [filter, setFilter] = useState("unpaid");

  const restaurant = useQuery(api.functions.restaurants.get, {
    id: restaurantId,
  });

  const orders = useQuery(api.functions.orders.getOrdersForBilling, {
    restaurantId,
    dateRange,
  });

  const stats = useMemo(() => {
    if (!orders) {
      return { totalOrders: 0, totalRevenue: 0 };
    }
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
    return { totalOrders, totalRevenue };
  }, [orders]);

  const markOrderPaid = useMutation(api.functions.orders.markOrderPaid);
  const undoOrderPaid = useMutation(api.functions.orders.undoOrderPaid);

  const handleMarkPaid = async (orderId: Id<"orders">) => {
    try {
      await markOrderPaid({ orderId });
      toast.success("Order marked as paid!");
    } catch (error) {
      console.error("Failed to mark order as paid:", error);
      toast.error("Failed to mark order as paid.");
    }
  };

  const handleUndoPaid = async (orderId: Id<"orders">) => {
    try {
      await undoOrderPaid({ orderId });
      toast.success("Payment status reverted!");
    } catch (error) {
      console.error("Failed to undo payment status:", error);
      toast.error("Failed to undo payment status.");
    }
  };

  const handlePrintReceipt = (order: any) => {
    if (restaurant) {
      printOrderReceipt(order, restaurant, Number(order.tableLabel));
    } else {
      toast.error("Restaurant details not loaded yet.");
    }
  };

  const getDateRangeLabel = () => {
    switch (dateRange) {
      case "today":
        return "Today";
      case "yesterday":
        return "Yesterday";
      case "week":
        return "This Week";
      case "month":
        return "This Month";
      case "all":
        return "All Time";
      default:
        return "";
    }
  };

  if (restaurant === undefined) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500" />
      </div>
    );
  }

  if (restaurant === null) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        Restaurant not found.
      </div>
    );
  }

  const currencySymbol = restaurant.currency === "INR" ? "₹" : "$";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 hidden md:flex">
        <div>
          <h1 className="text-3xl font-bold">Billing</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Completed orders and receipts
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-row gap-2 sm:gap-4 items-end">
        <div className="w-[150px]">
          <label className="text-sm font-medium text-muted-foreground mb-2 block">
            Date Range
          </label>
          <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
            <SelectTrigger>
              <Calendar className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Select date range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="yesterday">Yesterday</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto">
          {can(role, "settings") && <BillingSettingsDialog restaurant={restaurant} />}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">Total Orders</span>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center hidden sm:flex shadow-sm">
              <ShoppingBag className="h-4 w-4 text-white" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.totalOrders}</div>
          <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 truncate mt-1">{getDateRangeLabel()}</p>
        </div>

        <div className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">Total Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center hidden sm:flex shadow-sm">
              <IndianRupee className="h-4 w-4 text-white" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{currencySymbol}{stats.totalRevenue.toFixed(2)}</div>
          <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 truncate mt-1">{getDateRangeLabel()}</p>
        </div>
      </div>

      <Tabs value={filter} onValueChange={setFilter} className="w-full">
        <TabsList className="hidden md:grid w-full grid-cols-2 bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-full h-12 p-1">
          <TabsTrigger value="unpaid" className="rounded-full data-[state=active]:bg-gradient-to-br data-[state=active]:from-orange-500 data-[state=active]:to-amber-500 data-[state=active]:text-white transition-all h-full">Unpaid</TabsTrigger>
          <TabsTrigger value="history" className="rounded-full data-[state=active]:bg-black data-[state=active]:text-white dark:data-[state=active]:bg-white dark:data-[state=active]:text-black transition-all h-full">History</TabsTrigger>
        </TabsList>

        <MobileBillingFilter filter={filter} setFilter={setFilter} />

        <TabsContent value="unpaid" className="space-y-4 pt-4">
          <OrdersList
            orders={orders?.filter(o => o.status === "completed") || []}
            loading={orders === undefined}
            type="unpaid"
            handlePrintReceipt={handlePrintReceipt}
            handleMarkPaid={handleMarkPaid}
            handleUndoPaid={handleUndoPaid}
            currencySymbol={currencySymbol}
          />
        </TabsContent>

        <TabsContent value="history" className="space-y-4 pt-4">
          <OrdersList
            orders={orders?.filter(o => o.status === "paid") || []}
            loading={orders === undefined}
            type="history"
            handlePrintReceipt={handlePrintReceipt}
            handleMarkPaid={handleMarkPaid}
            handleUndoPaid={handleUndoPaid}
            currencySymbol={currencySymbol}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}


function MobileBillingFilter({ filter, setFilter }: { filter: string, setFilter: (val: string) => void }) {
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
                setFilter("unpaid");
                setIsOpen(false);
              }}
              className={`px-4 py-2 text-sm font-medium rounded-xl text-left transition-all flex justify-between items-center ${filter === "unpaid"
                ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                }`}
            >
              Unpaid
              <span className={`text-xs ml-2 ${filter === "unpaid" ? "bg-white/20" : "bg-gray-100 dark:bg-white/10"} px-1.5 py-0.5 rounded-full`}>
                •
              </span>
            </button>
            <button
              onClick={() => {
                setFilter("history");
                setIsOpen(false);
              }}
              className={`px-4 py-2 text-sm font-medium rounded-xl text-left transition-all flex justify-between items-center ${filter === "history"
                ? "bg-green-500 text-white"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                }`}
            >
              History
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function OrdersList({
  orders,
  loading,
  type,
  handlePrintReceipt,
  handleMarkPaid,
  handleUndoPaid,
  currencySymbol
}: {
  orders: any[],
  loading: boolean,
  type: "unpaid" | "history",
  handlePrintReceipt: (o: any) => void,
  handleMarkPaid: (id: any) => void,
  handleUndoPaid: (id: any) => void,
  currencySymbol: string
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        No {type === "unpaid" ? "unpaid completed" : "paid history"} orders found
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {orders.map((order) => {
        const items = JSON.parse(order.items);
        return (
          <div key={order._id} className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="p-4">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1">
                  <div className="flex items-baseline gap-3 mb-1">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                        Order {order.orderNumber ?? order._id.slice(-4).toUpperCase()}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 dark:bg-white/10 text-gray-800 dark:text-gray-200">
                          {order.tableLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {format(order.createdAt, "dd MMM yyyy, hh:mm a")}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge className={`${type === "unpaid" ? "bg-orange-100 text-orange-700 hover:bg-orange-100 border-orange-200" : "bg-green-100 text-green-700 hover:bg-green-100 border-green-200"} w-fit rounded-full px-3`}>
                    {type === "unpaid" ? "Unpaid" : "Paid"}
                  </Badge>
                  {type === "unpaid" ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePrintReceipt(order)}
                        className="rounded-xl border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5"
                      >
                        <Printer className="h-4 w-4 mr-1" />
                        Bill
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleMarkPaid(order._id)}
                        className="rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 hover:opacity-90 transition text-white shadow-sm"
                      >
                        <IndianRupee className="h-4 w-4 mr-1" />
                        Mark Paid
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handlePrintReceipt(order)}
                        className="rounded-xl border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5"
                      >
                        <Printer className="h-4 w-4 mr-1" />
                        Receipt
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleUndoPaid(order._id)}
                        className="rounded-xl text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-900/20"
                      >
                        <RotateCcw className="h-4 w-4 mr-1" />
                        Undo
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-gray-50/50 dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-xl p-3">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">Order Items</p>
                <div className="space-y-2 mb-3">
                  {items.map((item: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                        <span className="w-5 h-5 rounded-full bg-white dark:bg-white/10 border border-gray-200 dark:border-white/10 text-[10px] font-bold flex items-center justify-center">
                          {item.quantity}
                        </span>
                        {item.name}
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {currencySymbol}{(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end border-t border-gray-200 dark:border-white/10 pt-3">
                  <div className="text-right">
                    <span className="text-sm font-medium text-gray-500 dark:text-gray-400 mr-2">Total:</span>
                    <span className="text-xl font-bold text-gray-900 dark:text-white">{currencySymbol}{order.totalAmount.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

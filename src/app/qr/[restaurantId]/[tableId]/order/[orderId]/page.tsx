"use client";

import { Suspense } from "react";
import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Clock, ChefHat, Check, CreditCard, Printer, Receipt } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { printOrderReceipt } from "@/lib/print-receipt";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { OrderReceipt } from "@/components/receipt/OrderReceipt";

const ORDER_STEPS = [
  { key: "pending", label: "Order Received", desc: "Your order is being reviewed", icon: Clock },
  { key: "preparing", label: "Preparing", desc: "Kitchen is preparing your food", icon: ChefHat },
  { key: "ready", label: "Ready", desc: "Your order is ready to serve", icon: Check },
  { key: "served", label: "Served", desc: "Enjoy your meal!", icon: Check },
];

const STATUS_INDEX: Record<string, number> = {
  pending: 0,
  preparing: 1,
  ready: 2,
  served: 3,
  paid: 4,
  completed: 4,
};

function OrderTrackingContent() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.orderId as Id<"orders">;
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const tableId = params.tableId as Id<"tables">;

  const paramsReady = typeof orderId === "string" && !orderId.startsWith("%%") &&
                      typeof restaurantId === "string" && !restaurantId.startsWith("%%") &&
                      typeof tableId === "string" && !tableId.startsWith("%%");

  const order = useQuery(api.functions.orders.get, paramsReady ? { orderId } : "skip");
  const restaurant = useQuery(api.functions.restaurants.get, paramsReady ? { id: restaurantId } : "skip");
  const table = useQuery(api.functions.tables.get, paramsReady ? { tableId } : "skip");

  const handlePrintReceipt = () => {
    if (!order || !restaurant) return;
    const tableNumber = table?.number ?? parseInt(tableId.slice(-2), 16) % 100;
    printOrderReceipt(order, restaurant, tableNumber);
  };

  if (order === undefined || restaurant === undefined) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center space-y-4 bg-background">
        <h1 className="text-2xl font-bold">Order Not Found</h1>
        <p className="text-muted-foreground">This order doesn't exist or has been removed.</p>
        <Button onClick={() => router.back()} variant="outline">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Go Back
        </Button>
      </div>
    );
  }

  const items = JSON.parse(order.items);
  const currentStep = STATUS_INDEX[order.status] ?? 0;
  const isCancelled = order.status === "cancelled";
  const isPaid = order.status === "paid" || order.status === "completed";

  const getStepTime = (stepKey: string) => {
    if (stepKey === "pending") return order.createdAt;
    if (stepKey === "preparing") return order.preparingAt;
    if (stepKey === "ready") return order.readyAt;
    if (stepKey === "served") return order.servedAt;
    return null;
  };

  const getStatusMessage = () => {
    if (isCancelled) return { label: "Order Cancelled", desc: "This order has been cancelled" };
    if (isPaid) return { label: "Payment Complete", desc: "Thank you for dining with us!" };
    const step = ORDER_STEPS[currentStep] || ORDER_STEPS[0];
    return { label: step.label, desc: step.desc };
  };

  const statusInfo = getStatusMessage();

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => router.push(`/qr/${restaurantId}/${tableId}`)}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="font-bold">Order #{order._id.slice(-4).toUpperCase()}</h1>
            <p className="text-xs text-muted-foreground">{table?.label || "Table"}</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <Card className={`${isCancelled ? "border-red-500/50 bg-red-500/5" : "border-border bg-muted/50"}`}>
          <CardContent className="pt-8 pb-6 flex flex-col items-center text-center">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 ${isCancelled ? "bg-red-500" : isPaid ? "bg-green-500" : "bg-orange-500"
              }`}>
              {isCancelled ? (
                <span className="text-3xl text-white">X</span>
              ) : isPaid ? (
                <CreditCard className="w-10 h-10 text-white" />
              ) : (
                <Clock className="w-10 h-10 text-white" />
              )}
            </div>
            <h2 className="text-xl font-bold mb-1">{statusInfo.label}</h2>
            <p className="text-sm text-muted-foreground">{statusInfo.desc}</p>
            <p className="text-xs text-muted-foreground mt-2">
              {formatDistanceToNow(order.createdAt, { addSuffix: true })}
            </p>
          </CardContent>
        </Card>

        {!isCancelled && !isPaid && (
          <div className="flex items-center justify-between px-2 py-4">
            {ORDER_STEPS.map((step, idx) => {
              const isCompleted = currentStep > idx;
              const isCurrent = currentStep === idx;
              return (
                <div key={step.key} className="flex items-center">
                  <div className="flex flex-col items-center">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${isCompleted || isCurrent
                      ? "bg-orange-500 text-white"
                      : "bg-muted text-muted-foreground"
                      }`}>
                      {isCompleted ? <Check className="w-5 h-5" /> : idx + 1}
                    </div>
                    <span className={`text-[10px] mt-1 ${isCurrent ? "text-orange-500 font-medium" : "text-muted-foreground"}`}>
                      {step.label.split(" ")[0]}
                    </span>
                  </div>
                  {idx < ORDER_STEPS.length - 1 && (
                    <div className={`w-12 h-1 mx-1 rounded-full ${currentStep > idx ? "bg-orange-500" : "bg-muted-foreground/30"}`} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        <Card>
          <CardContent className="pt-4">
            <h3 className="font-semibold mb-3">Order Summary</h3>
            <div className="space-y-2">
              {items.map((item: any, idx: number) => (
                <div key={idx} className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{item.quantity}x {item.name}</span>
                  <span>₹{item.price * item.quantity}</span>
                </div>
              ))}
            </div>
            <div className="border-t mt-3 pt-3 flex justify-between font-semibold">
              <span>Total</span>
              <span className="text-orange-400 text-lg">₹{order.totalAmount}</span>
            </div>
          </CardContent>
        </Card>

        {(order.preparingAt || order.readyAt || order.servedAt) && (
          <Card>
            <CardContent className="pt-4">
              <h3 className="font-semibold mb-3">Timeline</h3>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Order placed</span>
                  <span>{format(order.createdAt, "h:mm a")}</span>
                </div>
                {order.preparingAt && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Started preparing</span>
                    <span>{format(order.preparingAt, "h:mm a")}</span>
                  </div>
                )}
                {order.readyAt && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Ready to serve</span>
                    <span>{format(order.readyAt, "h:mm a")}</span>
                  </div>
                )}
                {order.servedAt && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Served</span>
                    <span>{format(order.servedAt, "h:mm a")}</span>
                  </div>
                )}
                {order.paidAt && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Paid</span>
                    <span>{format(order.paidAt, "h:mm a")}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {isPaid && order && restaurant && (
          <Dialog>
            <DialogTrigger asChild>
              <Button className="w-full h-12 bg-orange-500 hover:bg-orange-600">
                <Receipt className="w-4 h-4 mr-2" />
                View Receipt
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[350px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Order Receipt</DialogTitle>
              </DialogHeader>
              <OrderReceipt
                order={order}
                restaurant={restaurant}
                tableNumber={table?.number ?? parseInt(tableId.slice(-2), 16) % 100}
                showPrintButton={false}
              />
              <Button
                className="w-full mt-2"
                variant="outline"
                onClick={handlePrintReceipt}
              >
                <Printer className="w-4 h-4 mr-2" />
                Print Receipt
              </Button>
            </DialogContent>
          </Dialog>
        )}

        <Button
          className="w-full h-12 bg-orange-500 hover:bg-orange-600 text-white"
          onClick={() => router.push(`/qr/${restaurantId}/${tableId}`)}
        >
          Order More Items
        </Button>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
      </div>
    }>
      <OrderTrackingContent />
    </Suspense>
  );
}

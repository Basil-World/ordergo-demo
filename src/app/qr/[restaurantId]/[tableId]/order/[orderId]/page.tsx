"use client";

import { Suspense, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { printOrderReceipt } from "@/lib/print-receipt";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OrderReceipt } from "@/components/receipt/OrderReceipt";
import { QRShell, makeCurrencyFormatter } from "../../components/shared";
import { OrderTrackingView } from "../../components/OrderTrackingView";
import { FeedbackForm, GuestServiceButton } from "../../components/GuestService";

function Spinner() {
  return (
    <QRShell>
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
      </div>
    </QRShell>
  );
}

function OrderTrackingContent() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.orderId as Id<"orders">;
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const tableId = params.tableId as Id<"tables">;
  const [receiptOpen, setReceiptOpen] = useState(false);

  const paramsReady = typeof orderId === "string" && !orderId.startsWith("%%") &&
                      typeof restaurantId === "string" && !restaurantId.startsWith("%%") &&
                      typeof tableId === "string" && !tableId.startsWith("%%");

  const order = useQuery(api.functions.orders.get, paramsReady ? { orderId, tableId } : "skip");
  const restaurant = useQuery(api.functions.restaurants.getPublic, paramsReady ? { id: restaurantId } : "skip");
  const table = useQuery(api.functions.tables.get, paramsReady ? { tableId } : "skip");
  // Only used for dish photos; the order itself stores names and prices.
  const menu = useQuery(api.functions.menu.getFullMenu, paramsReady ? { restaurantId } : "skip");
  const offers = useQuery(api.functions.offers.listPublic, paramsReady ? { restaurantId } : "skip");
  const rated = useQuery(api.functions.feedback.forOrder, paramsReady ? { orderId, tableId } : "skip");

  const menuHref = `/qr/${restaurantId}/${tableId}`;
  const tableNumber = table?.number ?? parseInt(String(tableId).slice(-2), 16) % 100;

  if (order === undefined || restaurant === undefined) return <Spinner />;

  if (!order || !restaurant) {
    return (
      <QRShell>
        <div className="flex min-h-dvh flex-col items-center justify-center space-y-4 p-6 text-center">
          <SearchX className="h-12 w-12 text-neutral-500" />
          <h1 className="text-2xl font-bold">Order Not Found</h1>
          <p className="text-neutral-500">This order doesn&apos;t exist or has been removed.</p>
          <button
            type="button"
            onClick={() => router.push(menuHref)}
            className="flex items-center gap-2 rounded-full border border-neutral-200 px-5 py-2.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to menu
          </button>
        </div>
      </QRShell>
    );
  }

  const images = new Map<string, string | undefined>([
    ...(menu?.items ?? []).map((i) => [i._id as string, i.imageUrl] as const),
    ...(offers ?? []).map((o) => [o._id as string, o.imageUrl] as const),
  ]);
  const isPaid = order.status === "paid" || order.status === "completed";

  return (
    <QRShell>
      <OrderTrackingView
        order={order}
        tableLabel={table?.label}
        imageOf={(itemId) => images.get(itemId)}
        format={makeCurrencyFormatter(restaurant.currency)}
        onBack={() => router.push(menuHref)}
        onOrderMore={() => router.push(menuHref)}
        onViewReceipt={isPaid ? () => setReceiptOpen(true) : undefined}
        showImages={restaurant.showItemImages}
        headerAction={
          <GuestServiceButton
            restaurantId={restaurantId}
            tableId={tableId}
            serviceCalls={restaurant.serviceCalls}
            feedback={false}
          />
        }
        feedback={
          restaurant.feedback && rated !== undefined ? (
            rated ? (
              <p className="text-center text-sm text-neutral-500">
                You rated this order {"★".repeat(rated.rating)}. Thank you!
              </p>
            ) : (
              <FeedbackForm restaurantId={restaurantId} tableId={tableId} orderId={orderId} tone="light" />
            )
          ) : undefined
        }
      />

      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="max-w-[350px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Order Receipt</DialogTitle>
          </DialogHeader>
          <OrderReceipt order={order} restaurant={restaurant} tableNumber={tableNumber} showPrintButton={false} />
          <Button
            className="w-full mt-2"
            variant="outline"
            onClick={() => printOrderReceipt(order, restaurant, tableNumber)}
          >
            <Printer className="w-4 h-4 mr-2" />
            Print Receipt
          </Button>
        </DialogContent>
      </Dialog>
    </QRShell>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderTrackingContent />
    </Suspense>
  );
}

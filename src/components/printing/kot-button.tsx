"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, ReceiptText, Send } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { hasFeature } from "@/../convex/lib/features";
import { Button } from "@/components/ui/button";
import { useShopAccess } from "@/hooks/use-shop-role";
import { printKot } from "@/lib/printing/printers";
import type { PrintOrder } from "@/lib/printing/documents";

type KotOrder = Omit<PrintOrder, "totalAmount"> & {
  totalAmount?: number;
  _id: Id<"orders">;
  status: string;
  kotPrintedAt?: number;
  kotSentAt?: number;
  kotError?: string;
};

// "Print KOT" on an order card: prints (or reprints) the kitchen ticket on
// this device's KOT printer. Shown only to cafes with thermal printing.
export function KotButton({
  restaurantId,
  order,
  tableLabel,
  size = "sm",
}: {
  restaurantId: Id<"restaurants">;
  order: KotOrder;
  tableLabel: string;
  size?: "sm" | "default";
}) {
  const access = useShopAccess(restaurantId);
  const claim = useMutation(api.functions.kot.claimPrint);
  const [busy, setBusy] = useState(false);
  if (!access || !hasFeature(access.features, "thermalPrinting")) return null;
  if (order.status === "pending" || order.status === "cancelled") return null;

  const reprint = !!order.kotPrintedAt;
  const onClick = async () => {
    setBusy(true);
    try {
      await claim({ restaurantId, orderId: order._id, reprint: true });
      await printKot({ ...order, totalAmount: order.totalAmount ?? 0 }, tableLabel, reprint);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't print the kitchen ticket");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="outline" size={size} className="gap-1.5" onClick={onClick} disabled={busy}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ReceiptText className="h-4 w-4" />}
      {reprint ? "Reprint KOT" : "Print KOT"}
    </Button>
  );
}

// Small tags on an order card: who took it, and whether the cafe's own KOT
// system received it.
export function OrderOriginTags({ order }: { order: KotOrder & { movedFromTableId?: string } }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5 empty:hidden">
      {order.source === "staff" && (
        <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
          Taken by {order.takenBy ?? "waiter"}
        </span>
      )}
      {order.movedFromTableId && (
        <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-300">
          Moved table
        </span>
      )}
      {order.kotSentAt && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
          <Send className="h-3 w-3" aria-hidden /> Sent to KOT system
        </span>
      )}
      {order.kotError && !order.kotSentAt && (
        <span
          title={order.kotError}
          className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-300"
        >
          <AlertTriangle className="h-3 w-3" aria-hidden /> KOT system didn&apos;t get it
        </span>
      )}
    </span>
  );
}

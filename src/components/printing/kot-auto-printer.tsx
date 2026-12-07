"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { canInShop, hasFeature } from "@/../convex/lib/features";
import { useShopAccess } from "@/hooks/use-shop-role";
import { printKot, usePrinterSettings } from "@/lib/printing/printers";

// Tickets older than this when the screen opens are not printed again.
const RECENT_MS = 30 * 60_000;

// On the device with "Auto-print KOT" on, prints each order's kitchen ticket
// as soon as it is accepted. The server hands every ticket to one device
// only, so two tablets with auto-print never print it twice.
export function KotAutoPrinter({ restaurantId }: { restaurantId: Id<"restaurants"> }) {
  const access = useShopAccess(restaurantId);
  const settings = usePrinterSettings();
  const enabled =
    !!access &&
    settings.autoKot &&
    hasFeature(access.features, "thermalPrinting") &&
    (["orders", "kitchen", "billing"] as const).some((c) => canInShop(access.role, access.features, c));

  const orders = useQuery(api.functions.pages.getOrdersPageData, enabled ? { restaurantId } : "skip");
  const claim = useMutation(api.functions.kot.claimPrint);
  const busy = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled || !orders) return;
    const now = Date.now();
    for (const order of orders.orders) {
      if (order.status === "pending" || order.status === "cancelled" || order.kotPrintedAt) continue;
      if (now - (order.preparingAt ?? order.createdAt) > RECENT_MS) continue;
      if (busy.current.has(order._id)) continue;
      busy.current.add(order._id);
      claim({ restaurantId, orderId: order._id })
        .then(async (mine) => {
          if (mine) await printKot(order, order.tableLabel);
        })
        .catch((e) => {
          busy.current.delete(order._id);
          toast.error(e instanceof Error ? e.message : "Couldn't print the kitchen ticket");
        });
    }
  }, [enabled, orders, claim, restaurantId]);

  return null;
}

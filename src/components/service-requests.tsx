"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { formatDistanceToNow } from "date-fns";
import { BellRing, Check, NotebookPen, Receipt } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useShopAccess } from "@/hooks/use-shop-role";
import { canInShop } from "@/../convex/lib/features";
import { Button } from "@/components/ui/button";
import { NewOrderDialog } from "@/components/orders/new-order-dialog";

// Guests' "Call waiter" / "Ask for bill" requests, live, for the order board
// and billing screens. Pops a toast when a new one comes in.
export function ServiceRequests({
  restaurantId,
  kinds = ["waiter", "bill"],
}: {
  restaurantId: Id<"restaurants">;
  kinds?: ("waiter" | "bill")[];
}) {
  const access = useShopAccess(restaurantId);
  const allowed = !!access && canInShop(access.role, access.features, "service");
  const requests = useQuery(api.functions.service.listOpen, allowed ? { restaurantId } : "skip");
  const resolve = useMutation(api.functions.service.resolve);
  const seen = useRef<Set<string> | null>(null);
  const [, tick] = useState(0);

  const shown = (requests ?? []).filter((r) => kinds.includes(r.kind));
  // Waiters with order taking can answer a call by taking the order here.
  const canTake = !!access && canInShop(access.role, access.features, "takeOrders");
  const [taking, setTaking] = useState<{ tableId: Id<"tables">; requestId: Id<"serviceRequests"> } | null>(null);

  // Toast for requests that arrive while the screen is open (not the ones
  // already waiting when it loaded).
  useEffect(() => {
    if (!requests) return;
    const ids = new Set(requests.map((r) => r._id as string));
    if (seen.current) {
      for (const r of requests) {
        if (!seen.current.has(r._id) && kinds.includes(r.kind)) {
          toast(`${r.tableLabel}: ${r.kind === "waiter" ? "calling a waiter" : "asking for the bill"}`, {
            icon: r.kind === "waiter" ? <BellRing className="h-4 w-4" /> : <Receipt className="h-4 w-4" />,
          });
          navigator.vibrate?.(200);
        }
      }
    }
    seen.current = ids;
  }, [requests, kinds]);

  // Keep "2 minutes ago" fresh.
  useEffect(() => {
    if (shown.length === 0) return;
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, [shown.length]);

  if (shown.length === 0 && !taking) return null;

  return (
    <section aria-label="Guest requests" className="mb-4 space-y-2 empty:hidden">
      {taking && (
        <NewOrderDialog
          restaurantId={restaurantId}
          open
          onOpenChange={(open) => !open && setTaking(null)}
          initialTableId={taking.tableId}
          serviceRequestId={taking.requestId}
        />
      )}
      {shown.map((r) => {
        const waiter = r.kind === "waiter";
        const Icon = waiter ? BellRing : Receipt;
        return (
          <div
            key={r._id}
            className="flex items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-3 dark:border-orange-500/30 dark:bg-orange-500/10"
          >
            <span className="flex h-10 w-10 shrink-0 animate-pulse items-center justify-center rounded-full bg-orange-500 text-white">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                {r.tableLabel} · {waiter ? "Calling a waiter" : "Asking for the bill"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {formatDistanceToNow(r.createdAt, { addSuffix: true })}
              </p>
            </div>
            {waiter && canTake && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 gap-1.5 rounded-full"
                onClick={() => setTaking({ tableId: r.tableId, requestId: r._id })}
              >
                <NotebookPen className="h-4 w-4" />
                Take order
              </Button>
            )}
            <Button
              size="sm"
              className="shrink-0 gap-1.5 rounded-full bg-green-500 text-white hover:bg-green-600"
              onClick={() =>
                resolve({ restaurantId, requestId: r._id }).catch(() => toast.error("Couldn't update the request"))
              }
            >
              <Check className="h-4 w-4" />
              Done
            </Button>
          </div>
        );
      })}
    </section>
  );
}

// A guest's cooking instruction under a dish on staff screens.
export function LineNote({ note }: { note?: string }) {
  if (!note) return null;
  return (
    <span className="mt-0.5 block text-xs font-medium italic text-amber-700 dark:text-amber-300">“{note}”</span>
  );
}

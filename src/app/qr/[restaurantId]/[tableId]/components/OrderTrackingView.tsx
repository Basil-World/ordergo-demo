"use client";

import { formatDistanceToNow, format as formatTime } from "date-fns";
import { Check, ChefHat, ChevronLeft, Clock, CreditCard, Receipt, UtensilsCrossed, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Plate } from "./shared";

export type TrackedOrder = {
  _id: string;
  status: "pending" | "preparing" | "ready" | "served" | "paid" | "completed" | "cancelled";
  items: string; // JSON CartItem[]
  totalAmount: number;
  createdAt: number;
  preparingAt?: number;
  readyAt?: number;
  servedAt?: number;
  paidAt?: number;
  offerTitle?: string;
  offerDiscount?: number;
  orderNumber?: number;
};

type OrderLine = { itemId: string; name: string; price: number; quantity: number };

const STEPS = [
  { key: "pending", label: "Order received", desc: "The restaurant has your order", icon: Clock },
  { key: "preparing", label: "Preparing", desc: "The kitchen is cooking your food", icon: ChefHat },
  { key: "ready", label: "Ready", desc: "Your food is on its way to your table", icon: UtensilsCrossed },
  { key: "served", label: "Served", desc: "Enjoy your meal", icon: Check },
] as const;

const STATUS_INDEX: Record<TrackedOrder["status"], number> = {
  pending: 0,
  preparing: 1,
  ready: 2,
  served: 3,
  paid: 4,
  completed: 4,
  cancelled: -1,
};

type Props = {
  order: TrackedOrder;
  tableLabel?: string;
  imageOf: (itemId: string) => string | undefined;
  format: (n: number) => string;
  onBack: () => void;
  onOrderMore: () => void;
  onViewReceipt?: () => void;
  // Dish photos are a per-cafe option set by the super admin.
  showImages?: boolean;
};

export function OrderTrackingView({
  order,
  tableLabel,
  imageOf,
  format,
  onBack,
  onOrderMore,
  onViewReceipt,
  showImages = true,
}: Props) {
  let lines: OrderLine[] = [];
  try {
    lines = JSON.parse(order.items);
  } catch {
    lines = [];
  }

  const current = STATUS_INDEX[order.status];
  const isCancelled = order.status === "cancelled";
  const isPaid = order.status === "paid" || order.status === "completed";
  const step = STEPS[Math.min(Math.max(current, 0), STEPS.length - 1)];

  const hero = isCancelled
    ? { label: "Order cancelled", desc: "Please ask the staff if this is unexpected", icon: X }
    : isPaid
      ? { label: "Payment complete", desc: "Thank you for dining with us", icon: CreditCard }
      : { label: step.label, desc: step.desc, icon: step.icon };

  const stepTime = (key: (typeof STEPS)[number]["key"]) =>
    key === "pending" ? order.createdAt
      : key === "preparing" ? order.preparingAt
        : key === "ready" ? order.readyAt
          : order.servedAt;

  const orderNo = order.orderNumber ?? order._id.slice(-4).toUpperCase();

  return (
    <div className="pb-32">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-5 pt-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to menu"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 leading-tight">
          <h1 className="text-lg font-semibold">Order #{orderNo}</h1>
          <p className="truncate text-xs text-neutral-400">
            {tableLabel ? `${tableLabel} · ` : ""}
            {formatDistanceToNow(order.createdAt, { addSuffix: true })}
          </p>
        </div>
      </header>

      {/* Status card */}
      <section className="px-5 pt-5">
        <div
          className={cn(
            "flex items-center gap-4 rounded-3xl p-5",
            isCancelled ? "bg-red-500/15" : isPaid ? "bg-green-500/15" : "bg-orange-200"
          )}
        >
          <div
            className={cn(
              "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl",
              isCancelled ? "bg-red-500" : isPaid ? "bg-green-500" : "bg-neutral-900"
            )}
          >
            <hero.icon className={cn("h-6 w-6", isCancelled || isPaid ? "text-white" : "text-orange-400")} />
          </div>
          <div className="min-w-0">
            <h2 className={cn("text-xl font-bold leading-tight", isCancelled || isPaid ? "text-white" : "text-neutral-900")}>
              {hero.label}
            </h2>
            <p className={cn("mt-1 text-sm", isCancelled || isPaid ? "text-neutral-300" : "text-neutral-700")}>
              {hero.desc}
            </p>
          </div>
        </div>
      </section>

      {/* Progress */}
      {!isCancelled && (
        <section className="px-5 pt-6">
          <ol className="space-y-0">
            {STEPS.map((s, idx) => {
              const done = current > idx || isPaid;
              const active = current === idx && !isPaid;
              const time = stepTime(s.key);
              const last = idx === STEPS.length - 1;
              return (
                <li key={s.key} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                        done && "bg-orange-500 text-white",
                        active && "bg-orange-500/15 text-orange-400 ring-2 ring-orange-500",
                        !done && !active && "bg-white/5 text-neutral-500"
                      )}
                    >
                      {done ? <Check className="h-4 w-4" /> : idx + 1}
                    </span>
                    {!last && (
                      <span className={cn("my-1 w-0.5 flex-1 rounded-full", current > idx || isPaid ? "bg-orange-500" : "bg-white/10")} />
                    )}
                  </div>
                  <div className={cn("flex flex-1 items-start justify-between gap-2", !last && "pb-5")}>
                    <div className="pt-1">
                      <p className={cn("text-sm font-medium", done || active ? "text-white" : "text-neutral-500")}>{s.label}</p>
                      {active && <p className="mt-0.5 text-xs text-neutral-400">{s.desc}</p>}
                    </div>
                    {time && (done || active) && (
                      <span className="pt-1.5 text-xs tabular-nums text-neutral-400">{formatTime(time, "h:mm a")}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Summary sheet */}
      <section className="px-3 pt-6">
        <div className="rounded-[2rem] bg-white p-5 text-neutral-900">
          <h3 className="text-base font-semibold">Order summary</h3>
          <ul className="mt-4 space-y-4">
            {lines.map((line, idx) => (
              <li key={`${line.itemId}-${idx}`} className="flex items-center gap-4">
                {showImages && <Plate src={imageOf(line.itemId)} alt={line.name} size="sm" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{line.name}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {line.quantity} × {format(line.price)}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-orange-500">
                  {format(line.price * line.quantity)}
                </span>
              </li>
            ))}
          </ul>
          {order.offerDiscount ? (
            <div className="mt-4 flex items-center justify-between text-xs text-green-700">
              <span>{order.offerTitle ?? "Offer discount"}</span>
              <span className="font-semibold tabular-nums">-{format(order.offerDiscount)}</span>
            </div>
          ) : null}
          <div className="mt-5 flex items-center justify-between border-t border-neutral-100 pt-4">
            <span className="text-sm text-neutral-500">Total</span>
            <span className="text-xl font-bold tabular-nums">{format(order.totalAmount)}</span>
          </div>
          {isPaid && order.paidAt && (
            <p className="mt-1 text-right text-xs text-green-600">Paid at {formatTime(order.paidAt, "h:mm a")}</p>
          )}
        </div>
      </section>

      {/* Actions */}
      <div className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto flex max-w-md items-center gap-3 border-t border-white/10 bg-neutral-950/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          {isPaid && onViewReceipt && (
            <button
              type="button"
              onClick={onViewReceipt}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-white/15 text-sm font-semibold text-white"
            >
              <Receipt className="h-4 w-4" />
              Receipt
            </button>
          )}
          <button
            type="button"
            onClick={onOrderMore}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-orange-500 text-sm font-semibold text-white shadow-lg shadow-orange-500/30 transition-transform active:scale-95"
          >
            Order more
          </button>
        </div>
      </div>
    </div>
  );
}

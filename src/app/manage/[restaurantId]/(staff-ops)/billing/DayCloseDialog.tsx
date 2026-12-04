"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { format } from "date-fns";
import { ClipboardCheck, Loader2, Printer, TriangleAlert } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/../convex/lib/payments";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { escapeHtml, printReceipt } from "@/lib/print-receipt";
import { PAYMENT_BUTTONS } from "./PaymentDialog";

const METHOD_BAR: Record<PaymentMethod, string> = {
  cash: "bg-green-500",
  upi: "bg-blue-500",
  card: "bg-violet-500",
};

// Day close: today's takings by payment method, to check against the cash
// drawer before closing.
export function DayCloseDialog({
  restaurantId,
  restaurantName,
  currencySymbol,
}: {
  restaurantId: Id<"restaurants">;
  restaurantName: string;
  currencySymbol: string;
}) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);

  const summary = useQuery(
    api.functions.orders.getDayClose,
    open && range ? { restaurantId, from: range.from, to: range.to } : "skip"
  );

  const onOpenChange = (next: boolean) => {
    if (next) {
      // The cashier's own day, in their time zone.
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      setRange({ from: start.getTime(), to: end.getTime() });
    }
    setOpen(next);
  };

  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const today = format(new Date(), "EEEE, dd MMM yyyy");

  const print = () => {
    if (!summary) return;
    const row = (l: string, r: string, bold = false) =>
      `<div style="display:flex;justify-content:space-between;margin-top:4px;${bold ? "font-weight:bold;" : ""}"><span>${l}</span><span>${r}</span></div>`;
    printReceipt({
      title: "Day close",
      content: `
        <div style="text-align:center;border-bottom:2px dashed #000;padding-bottom:8px;margin-bottom:8px">
          <div style="font-size:14px;font-weight:bold">${escapeHtml(restaurantName)}</div>
          <div>DAY CLOSE · ${format(new Date(), "dd/MM/yyyy hh:mm a")}</div>
        </div>
        ${PAYMENT_BUTTONS.map(({ method }) =>
          row(`${PAYMENT_METHOD_LABELS[method]} (${summary[method].count})`, money(summary[method].amount))
        ).join("")}
        ${summary.other.amount ? row(`Other (${summary.other.count})`, money(summary.other.amount)) : ""}
        <div style="border-top:1px dashed #000;margin-top:6px;padding-top:4px">
          ${row("Bills", String(summary.bills))}
          ${row("Discounts", money(summary.discounts))}
          ${row("Tips", money(summary.tips))}
          ${row("TOTAL COLLECTED", money(summary.collected), true)}
        </div>
        ${summary.unpaidCount ? `<div style="margin-top:8px">Unpaid: ${summary.unpaidCount} orders, ${money(summary.unpaidAmount)}</div>` : ""}
        <div style="margin-top:16px">Cash in drawer: ____________</div>
        <div style="margin-top:12px">Signature: ____________</div>
      `,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-xl gap-1.5">
          <ClipboardCheck className="h-4 w-4" aria-hidden />
          Day close
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Day close</DialogTitle>
          <DialogDescription>{today}</DialogDescription>
        </DialogHeader>

        {!summary ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-green-600 p-4 text-white">
              <p className="text-sm text-white/80">Total collected today</p>
              <p className="text-3xl font-bold">{money(summary.collected)}</p>
              <p className="mt-1 text-sm text-white/80">
                {summary.bills} {summary.bills === 1 ? "bill" : "bills"} · {summary.orders}{" "}
                {summary.orders === 1 ? "order" : "orders"}
              </p>
            </div>

            <div className="space-y-3">
              {PAYMENT_BUTTONS.map(({ method, icon: Icon }) => {
                const m = summary[method];
                const share = summary.collected ? (m.amount / summary.collected) * 100 : 0;
                return (
                  <div key={method} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                        {PAYMENT_METHOD_LABELS[method]}
                        <span className="text-xs text-muted-foreground">
                          {m.count} {m.count === 1 ? "bill" : "bills"}
                        </span>
                      </span>
                      <span className="font-semibold">{money(m.amount)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                      <div className={`h-full rounded-full ${METHOD_BAR[method]}`} style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
              {summary.other.amount > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>No method recorded ({summary.other.count})</span>
                  <span>{money(summary.other.amount)}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                <p className="text-muted-foreground">Discounts given</p>
                <p className="font-semibold">{money(summary.discounts)}</p>
              </div>
              <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                <p className="text-muted-foreground">Tips</p>
                <p className="font-semibold">{money(summary.tips)}</p>
              </div>
            </div>

            {summary.unpaidCount > 0 ? (
              <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 dark:bg-red-500/10 dark:text-red-400">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {summary.unpaidCount} {summary.unpaidCount === 1 ? "order is" : "orders are"} still unpaid (
                {money(summary.unpaidAmount)} before GST). Collect before closing.
              </p>
            ) : (
              <p className="rounded-xl bg-green-50 p-3 text-sm font-medium text-green-700 dark:bg-green-500/10 dark:text-green-400">
                Every completed order is paid.
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              Count the cash drawer: it should hold {money(summary.cash.amount)} from today&apos;s cash bills.
            </p>

            <Button onClick={print} variant="outline" className="w-full rounded-xl gap-1.5">
              <Printer className="h-4 w-4" aria-hidden />
              Print day close
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

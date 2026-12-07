"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { Banknote, CreditCard, Loader2, Smartphone, type LucideIcon } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { billTotals, PAYMENT_METHOD_LABELS, splitGst, type PaymentMethod } from "@/../convex/lib/payments";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const PAYMENT_BUTTONS: { method: PaymentMethod; icon: LucideIcon }[] = [
  { method: "cash", icon: Banknote },
  { method: "upi", icon: Smartphone },
  { method: "card", icon: CreditCard },
];

export type PayableOrder = {
  _id: Id<"orders">;
  totalAmount: number;
  originalAmount?: number;
  orderNumber?: number;
  tableLabel: string;
};

const toNumber = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// Note amounts a customer is likely to hand over for a bill of `total`.
function quickCashAmounts(total: number) {
  const steps = [100, 200, 500, 2000];
  const amounts = new Set<number>([Math.ceil(total)]);
  for (const step of steps) amounts.add(Math.ceil(total / step) * step);
  return [...amounts].filter((a) => a >= total).sort((a, b) => a - b).slice(0, 4);
}

// "Take payment": discount (% or amount), tip, payment method and, for cash,
// the amount received with the balance to return. Pays one order or several
// orders of a table together as one bill.
export function PaymentDialog({
  orders,
  initialMethod,
  gstPercentage,
  currencySymbol,
  onClose,
  onPaid,
}: {
  orders: PayableOrder[];
  initialMethod: PaymentMethod;
  gstPercentage: number;
  currencySymbol: string;
  onClose: () => void;
  // Called with the bill number once paid (for auto-printing the bill).
  onPaid?: (billNumber: number) => void;
}) {
  const payOrders = useMutation(api.functions.orders.payOrders);
  const [method, setMethod] = useState<PaymentMethod>(initialMethod);
  const [discountType, setDiscountType] = useState<"percent" | "amount">("percent");
  const [discountInput, setDiscountInput] = useState("");
  const [tipInput, setTipInput] = useState("");
  const [receivedInput, setReceivedInput] = useState("");
  const [saving, setSaving] = useState(false);

  const itemTotal = orders.reduce((sum, o) => sum + (o.originalAmount ?? o.totalAmount), 0);
  const rawDiscount =
    discountType === "percent"
      ? (itemTotal * Math.min(toNumber(discountInput), 100)) / 100
      : toNumber(discountInput);
  const discount = Math.round(Math.min(rawDiscount, itemTotal) * 100) / 100;
  const tip = toNumber(tipInput);
  const { discounted, gst, toCollect } = billTotals(itemTotal, discount, tip, gstPercentage);

  const received = toNumber(receivedInput);
  const hasReceived = method === "cash" && receivedInput.trim() !== "";
  const change = Math.round((received - toCollect) * 100) / 100;
  const short = hasReceived && change < 0;

  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;
  const tables = [...new Set(orders.map((o) => o.tableLabel))].join(", ");

  const confirm = async () => {
    setSaving(true);
    try {
      const { billNumber } = await payOrders({
        orderIds: orders.map((o) => o._id),
        paymentMethod: method,
        discountAmount: discount || undefined,
        tipAmount: tip || undefined,
        cashReceived: hasReceived ? received : undefined,
      });
      toast.success(`Bill ${billNumber} paid by ${PAYMENT_METHOD_LABELS[method]}`, {
        description: hasReceived && change > 0 ? `Balance ${money(change)}` : undefined,
      });
      onPaid?.(billNumber);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payment failed");
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take payment</DialogTitle>
          <DialogDescription>
            {tables}
            {orders.length > 1
              ? ` · ${orders.length} orders on one bill`
              : orders[0]?.orderNumber !== undefined
                ? ` · Order ${orders[0].orderNumber}`
                : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Method */}
          <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
            {PAYMENT_BUTTONS.map(({ method: m, icon: Icon }) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                onClick={() => setMethod(m)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl border py-2.5 text-sm font-semibold transition-all",
                  method === m
                    ? "border-green-600 bg-green-600 text-white shadow-sm"
                    : "border-gray-200 text-gray-700 hover:border-green-400 dark:border-white/10 dark:text-gray-300"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {PAYMENT_METHOD_LABELS[m]}
              </button>
            ))}
          </div>

          {/* Discount and tip */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="pay-discount" className="text-sm font-medium">
                Discount
              </label>
              <div className="flex">
                <Input
                  id="pay-discount"
                  inputMode="decimal"
                  placeholder="0"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="min-w-0 rounded-r-none"
                />
                <Select value={discountType} onValueChange={(v) => setDiscountType(v as "percent" | "amount")}>
                  <SelectTrigger
                    aria-label="Discount type"
                    className="w-[68px] shrink-0 rounded-l-none border-l-0 bg-orange-50 font-semibold text-orange-700 dark:bg-orange-500/10 dark:text-orange-300"
                  >
                    {/* Short label in the box; full names in the list */}
                    <SelectValue>{discountType === "percent" ? "%" : currencySymbol}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">% Percentage</SelectItem>
                    <SelectItem value="amount">{currencySymbol} Amount</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="pay-tip" className="text-sm font-medium">
                Tip ({currencySymbol})
              </label>
              <Input
                id="pay-tip"
                inputMode="decimal"
                placeholder="0"
                value={tipInput}
                onChange={(e) => setTipInput(e.target.value)}
              />
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-1 rounded-xl bg-gray-50 p-3 text-sm dark:bg-white/5">
            <Row label="Item total" value={money(itemTotal)} />
            {discount > 0 && <Row label="Discount" value={`-${money(discount)}`} className="text-green-600" />}
            {gst > 0 && (
              <>
                <Row label={`CGST @ ${splitGst(gst, gstPercentage).halfRate}%`} value={money(splitGst(gst, gstPercentage).cgst)} />
                <Row label={`SGST @ ${splitGst(gst, gstPercentage).halfRate}%`} value={money(splitGst(gst, gstPercentage).sgst)} />
              </>
            )}
            {tip > 0 && <Row label="Tip" value={money(tip)} />}
            <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold dark:border-white/10">
              <span>To collect</span>
              <span>{money(toCollect)}</span>
            </div>
            {discount > 0 && (
              <p className="text-xs text-muted-foreground">Discounted item total {money(discounted)} is saved with the bill.</p>
            )}
          </div>

          {/* Cash change calculator */}
          {method === "cash" && (
            <div className="space-y-2">
              <label htmlFor="pay-received" className="text-sm font-medium">
                Cash received
              </label>
              <Input
                id="pay-received"
                inputMode="decimal"
                placeholder={toCollect.toFixed(2)}
                value={receivedInput}
                onChange={(e) => setReceivedInput(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {quickCashAmounts(toCollect).map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setReceivedInput(String(amount))}
                    className="rounded-full border border-gray-200 px-3 py-1 text-sm font-medium hover:border-green-400 dark:border-white/10"
                  >
                    {currencySymbol}
                    {amount}
                  </button>
                ))}
              </div>
              {hasReceived && (
                <p
                  role="status"
                  className={cn(
                    "rounded-xl px-3 py-2 text-sm font-semibold",
                    short
                      ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400"
                      : "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                  )}
                >
                  {short
                    ? `${money(-change)} short`
                    : change === 0
                      ? `${money(received)} received, no balance`
                      : `${money(received)} received, balance ${money(change)}`}
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            onClick={confirm}
            disabled={saving || short}
            className="w-full rounded-xl bg-green-600 py-5 text-base text-white hover:bg-green-700"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirm {money(toCollect)} by {PAYMENT_METHOD_LABELS[method]}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn("flex justify-between", className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

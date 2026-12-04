"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { format } from "date-fns";
import {
  Banknote,
  CreditCard,
  Download,
  FileText,
  Loader2,
  Plus,
  Printer,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/../convex/lib/payments";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { escapeHtml, printReceipt } from "@/lib/print-receipt";

export type PaymentBucket = { count: number; amount: number };

export type DashboardPaymentSplit = {
  bills: number;
  orders: number;
  collected: number;
  discounts: number;
  tips: number;
  cash: PaymentBucket;
  upi: PaymentBucket;
  card: PaymentBucket;
  other: PaymentBucket;
  unpaidCount: number;
  unpaidAmount: number;
};

export type DashboardExpenseItem = {
  _id: Id<"expenses">;
  title: string;
  amount: number;
  category?: string;
  createdAt: number;
};

const METHOD_META: { method: PaymentMethod; icon: typeof Banknote }[] = [
  { method: "cash", icon: Banknote },
  { method: "upi", icon: Smartphone },
  { method: "card", icon: CreditCard },
];

export function DailyReportDialog({
  restaurantId,
  restaurantName,
  currency,
  totalOrdersToday,
  billedRevenueToday,
  paymentSplit,
  expenses,
  triggerLabel = "Daily Report",
  triggerClassName = "rounded-xl gap-2 bg-orange-500 text-white hover:bg-orange-600",
}: {
  restaurantId: Id<"restaurants">;
  restaurantName: string;
  currency: string;
  totalOrdersToday: number;
  billedRevenueToday: number;
  paymentSplit: DashboardPaymentSplit;
  expenses: { total: number; items: DashboardExpenseItem[] };
  triggerLabel?: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const addExpense = useMutation(api.functions.expenses.addExpense);
  const removeExpense = useMutation(api.functions.expenses.removeExpense);

  const formatMoney = (val: number) => {
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(val);
    } catch {
      return `${currency} ${val.toFixed(2)}`;
    }
  };

  // ASCII-safe currency label for jsPDF standard fonts
  const pdfMoney = (val: number) => `${currency === "INR" ? "Rs." : currency} ${val.toFixed(2)}`;
  const netBalance = paymentSplit.collected - expenses.total;
  const todayLabel = format(new Date(), "EEEE, dd MMM yyyy");

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!title.trim()) {
      toast.error("Enter an expense description");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    setAdding(true);
    try {
      await addExpense({
        restaurantId,
        title: title.trim(),
        amount: parsedAmount,
      });
      setTitle("");
      setAmount("");
      toast.success("Expense added");
    } catch {
      toast.error("Failed to add expense");
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveExpense = async (expenseId: Id<"expenses">) => {
    setRemovingId(expenseId);
    try {
      await removeExpense({ restaurantId, expenseId });
      toast.success("Expense removed");
    } catch {
      toast.error("Failed to remove expense");
    } finally {
      setRemovingId(null);
    }
  };

  const handleDownloadPdf = async () => {
    // Loaded on click: jsPDF is large and most visits never download a report.
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    let y = 18;
    const left = 16;
    const right = 194;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(`${restaurantName} - Daily Report`, left, y);
    y += 7;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Date: ${todayLabel}   |   Generated: ${format(new Date(), "hh:mm a")}`, left, y);
    y += 6;
    doc.line(left, y, right, y);
    y += 8;

    const lineRow = (label: string, value: string, bold = false) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.text(label, left, y);
      doc.text(value, right, y, { align: "right" });
      y += 6;
    };

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Revenue Summary", left, y);
    y += 7;
    doc.setFontSize(10);

    lineRow("Orders Placed Today", String(totalOrdersToday));
    lineRow("Total Order Value (Today)", pdfMoney(billedRevenueToday));
    lineRow(`Cash (${paymentSplit.cash.count} bills)`, pdfMoney(paymentSplit.cash.amount));
    lineRow(`UPI (${paymentSplit.upi.count} bills)`, pdfMoney(paymentSplit.upi.amount));
    lineRow(`Card (${paymentSplit.card.count} bills)`, pdfMoney(paymentSplit.card.amount));
    if (paymentSplit.other.amount > 0) {
      lineRow(`Other (${paymentSplit.other.count} bills)`, pdfMoney(paymentSplit.other.amount));
    }
    lineRow("Discounts Given", pdfMoney(paymentSplit.discounts));
    lineRow("Tips Collected", pdfMoney(paymentSplit.tips));
    lineRow("Collected Revenue", pdfMoney(paymentSplit.collected), true);
    if (paymentSplit.unpaidCount > 0) {
      lineRow(`Open / Unpaid (${paymentSplit.unpaidCount} orders)`, pdfMoney(paymentSplit.unpaidAmount));
    }

    y += 4;
    doc.line(left, y, right, y);
    y += 8;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Expenses Today", left, y);
    y += 7;
    doc.setFontSize(10);

    if (expenses.items.length === 0) {
      doc.setFont("helvetica", "normal");
      doc.text("No expenses recorded today.", left, y);
      y += 6;
    } else {
      for (const item of expenses.items) {
        if (y > 270) {
          doc.addPage();
          y = 18;
        }
        lineRow(
          `${item.title} (${format(item.createdAt, "hh:mm a")})`,
          pdfMoney(item.amount)
        );
      }
    }
    lineRow("Total Expenses", pdfMoney(expenses.total), true);

    y += 4;
    doc.line(left, y, right, y);
    y += 8;
    doc.setFontSize(12);
    lineRow("Net Balance (Collected - Expenses)", pdfMoney(netBalance), true);

    doc.save(`daily-report-${format(new Date(), "yyyy-MM-dd")}.pdf`);
    toast.success("Daily report downloaded");
  };

  const handlePrint = () => {
    const row = (l: string, r: string, bold = false) =>
      `<div style="display:flex;justify-content:space-between;margin-top:4px;${bold ? "font-weight:bold;" : ""}"><span>${l}</span><span>${r}</span></div>`;

    printReceipt({
      title: "Daily Revenue & Expenses Report",
      content: `
        <div style="text-align:center;border-bottom:2px dashed #000;padding-bottom:8px;margin-bottom:8px">
          <div style="font-size:14px;font-weight:bold">${escapeHtml(restaurantName)}</div>
          <div>DAILY REPORT · ${format(new Date(), "dd/MM/yyyy hh:mm a")}</div>
        </div>
        <div style="font-weight:bold;margin-bottom:2px">REVENUE</div>
        ${METHOD_META.map(({ method }) =>
          row(`${PAYMENT_METHOD_LABELS[method]} (${paymentSplit[method].count})`, formatMoney(paymentSplit[method].amount))
        ).join("")}
        ${paymentSplit.other.amount ? row(`Other (${paymentSplit.other.count})`, formatMoney(paymentSplit.other.amount)) : ""}
        ${row("Discounts", formatMoney(paymentSplit.discounts))}
        ${row("Tips", formatMoney(paymentSplit.tips))}
        ${row("COLLECTED", formatMoney(paymentSplit.collected), true)}
        <div style="border-top:1px dashed #000;margin-top:6px;padding-top:6px">
          <div style="font-weight:bold;margin-bottom:2px">EXPENSES</div>
          ${
            expenses.items.length === 0
              ? `<div>No expenses recorded</div>`
              : expenses.items.map((e) => row(escapeHtml(e.title), formatMoney(e.amount))).join("")
          }
          ${row("TOTAL EXPENSES", formatMoney(expenses.total), true)}
        </div>
        <div style="border-top:2px dashed #000;margin-top:6px;padding-top:6px">
          ${row("NET BALANCE", formatMoney(netBalance), true)}
        </div>
      `,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className={triggerClassName}>
          <FileText className="h-4 w-4" aria-hidden />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Daily Revenue &amp; Expenses Report</DialogTitle>
          <DialogDescription>
            {restaurantName} · {todayLabel}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Net Summary */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 dark:border-white/10 dark:bg-white/5">
              <p className="text-xs text-muted-foreground">Collected</p>
              <p className="mt-1 text-base font-bold text-green-600 dark:text-green-400">
                {formatMoney(paymentSplit.collected)}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 dark:border-white/10 dark:bg-white/5">
              <p className="text-xs text-muted-foreground">Expenses</p>
              <p className="mt-1 text-base font-bold text-red-600 dark:text-red-400">
                {formatMoney(expenses.total)}
              </p>
            </div>
            <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 dark:border-white/10 dark:bg-white/5">
              <p className="text-xs text-muted-foreground">Net Balance</p>
              <p
                className={`mt-1 text-base font-bold ${
                  netBalance >= 0
                    ? "text-gray-900 dark:text-white"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {formatMoney(netBalance)}
              </p>
            </div>
          </div>

          {/* Revenue breakdown */}
          <div className="space-y-2 rounded-xl border border-gray-100 p-3.5 dark:border-white/10">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Revenue Breakdown</span>
              <span>
                {paymentSplit.bills} {paymentSplit.bills === 1 ? "bill" : "bills"}
              </span>
            </div>
            <div className="space-y-1.5 text-sm">
              {METHOD_META.map(({ method, icon: Icon }) => (
                <div key={method} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                    {PAYMENT_METHOD_LABELS[method]} ({paymentSplit[method].count})
                  </span>
                  <span className="font-medium">{formatMoney(paymentSplit[method].amount)}</span>
                </div>
              ))}
              {paymentSplit.other.amount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Other ({paymentSplit.other.count})
                  </span>
                  <span className="font-medium">{formatMoney(paymentSplit.other.amount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-gray-100 pt-1.5 text-xs text-muted-foreground dark:border-white/10">
                <span>Discounts: {formatMoney(paymentSplit.discounts)}</span>
                <span>Tips: {formatMoney(paymentSplit.tips)}</span>
              </div>
              {paymentSplit.unpaidCount > 0 && (
                <div className="flex items-center justify-between text-xs font-medium text-amber-600 dark:text-amber-400">
                  <span>Open / Unpaid ({paymentSplit.unpaidCount} orders)</span>
                  <span>{formatMoney(paymentSplit.unpaidAmount)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Add & List Today's Expenses */}
          <div className="space-y-3 rounded-xl border border-gray-100 p-3.5 dark:border-white/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Today&apos;s Expenses
            </p>
            <form onSubmit={handleAddExpense} className="flex gap-2">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Item (e.g. Milk, Cups)"
                className="flex-1"
              />
              <Input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount"
                className="w-28"
              />
              <Button type="submit" size="icon" disabled={adding} aria-label="Add expense">
                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              </Button>
            </form>

            {expenses.items.length === 0 ? (
              <p className="py-2 text-center text-xs text-muted-foreground">
                No expenses recorded today.
              </p>
            ) : (
              <div className="max-h-40 divide-y divide-gray-100 overflow-y-auto dark:divide-white/10">
                {expenses.items.map((item) => (
                  <div key={item._id} className="flex items-center justify-between py-2 text-sm">
                    <div className="min-w-0 pr-2">
                      <p className="truncate font-medium">{item.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(item.createdAt, "hh:mm a")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-semibold">{formatMoney(item.amount)}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                        disabled={removingId === item._id}
                        onClick={() => handleRemoveExpense(item._id)}
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Export Actions */}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" onClick={handleDownloadPdf} className="gap-2 rounded-xl">
              <Download className="h-4 w-4" aria-hidden />
              Download PDF
            </Button>
            <Button type="button" variant="outline" onClick={handlePrint} className="gap-2 rounded-xl">
              <Printer className="h-4 w-4" aria-hidden />
              Print Report
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

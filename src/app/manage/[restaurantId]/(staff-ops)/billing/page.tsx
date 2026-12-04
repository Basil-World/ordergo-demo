"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Calendar,
  Download,
  FileText,
  IndianRupee,
  Layers,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Doc, Id } from "@/../convex/_generated/dataModel";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/../convex/lib/payments";
import { can } from "@/../convex/lib/roles";
import { useShopRole } from "@/hooks/use-shop-role";
import { printOrderReceipt } from "@/lib/print-receipt";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { OrderProgress } from "@/components/order-progress";
import { ExpandableCard } from "@/components/expandable-card";
import BillingSettingsDialog from "./BillingSettingsDialog";
import { featuresOf, hasFeature } from "@/../convex/lib/features";
import { PAYMENT_BUTTONS, PaymentDialog, type PayableOrder } from "./PaymentDialog";
import { DayCloseDialog } from "./DayCloseDialog";
import {
  exportCsv,
  exportPdf,
  gstInvoicePdf,
  GSTIN_PATTERN,
  orderAmounts,
  shareReceipt,
  type BillingRestaurant,
} from "./billing-docs";

type DateRange = "today" | "yesterday" | "week" | "month" | "all";
type BillingOrderRow = Doc<"orders"> & { tableNumber: number; tableLabel: string };

const DATE_RANGE_LABELS: Record<DateRange, string> = {
  today: "Today",
  yesterday: "Yesterday",
  week: "This Week",
  month: "This Month",
  all: "All Time",
};

// Unpaid bills older than this get flagged so tables don't leave without paying.
export const UNPAID_ALERT_MINUTES = 15;
const readySince = (o: Pick<Doc<"orders">, "completedAt" | "servedAt" | "createdAt">) =>
  o.completedAt ?? o.servedAt ?? o.createdAt;

const METHOD_TEXT: Record<PaymentMethod, string> = {
  cash: "text-green-600 dark:text-green-400",
  upi: "text-blue-600 dark:text-blue-400",
  card: "text-violet-600 dark:text-violet-400",
};

// Current time, refreshed every 30 seconds (for "waiting since" checks).
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function BillingPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const role = useShopRole(restaurantId);
  const now = useNow();

  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [filter, setFilter] = useState("unpaid");
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | "all">("all");
  const [search, setSearch] = useState("");
  const [payment, setPayment] = useState<{ orders: PayableOrder[]; method: PaymentMethod } | null>(null);

  const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });
  const orders = useQuery(api.functions.orders.getOrdersForBilling, { restaurantId, dateRange }) as
    | BillingOrderRow[]
    | undefined;

  // Search by table name, order number or bill number.
  // "bill 12" searches bill numbers, "order 4" order numbers; anything else
  // matches a table name or either number.
  const typed = search.trim().toLowerCase();
  const prefix = typed.match(/^(bill|order)\b/)?.[1];
  const query = typed.replace(/^(bill|order|#)\s*/, "");
  const matchesSearch = (o: BillingOrderRow) => {
    if (!query) return true;
    if (prefix === "bill") return String(o.billNumber ?? "") === query;
    if (prefix === "order") return String(o.orderNumber ?? "") === query;
    return (
      o.tableLabel.toLowerCase().includes(query) ||
      String(o.orderNumber ?? "") === query ||
      String(o.billNumber ?? "") === query
    );
  };

  if (restaurant === undefined) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500" />
      </div>
    );
  }
  if (restaurant === null) {
    return <div className="text-center py-10 text-muted-foreground">Restaurant not found.</div>;
  }

  const currencySymbol = restaurant.currency === "INR" ? "₹" : "$";
  const gstPercentage = restaurant.gstEnabled ? restaurant.gstPercentage ?? 0 : 0;
  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;

  const all = orders ?? [];
  const unpaidOrders = all.filter((o) => o.status === "completed");
  const paidOrders = all.filter((o) => o.status === "paid");

  // Revenue: discounted item totals (before GST), as the rest of the app reports it.
  const totalRevenue = all.reduce((sum, o) => sum + o.totalAmount, 0);
  const paidCollected = paidOrders.reduce((sum, o) => sum + orderAmounts(o, restaurant).paid, 0);
  const methodShare = PAYMENT_BUTTONS.map(({ method }) => {
    const amount = paidOrders
      .filter((o) => o.paymentMethod === method)
      .reduce((sum, o) => sum + orderAmounts(o, restaurant).paid, 0);
    return { method, percent: paidCollected ? Math.round((amount / paidCollected) * 100) : 0 };
  }).filter((m) => m.percent > 0);

  const visibleUnpaid = unpaidOrders.filter(matchesSearch);
  const methodCount = (method: PaymentMethod) => paidOrders.filter((o) => o.paymentMethod === method).length;
  const visiblePaid = paidOrders
    .filter((o) => methodFilter === "all" || o.paymentMethod === methodFilter)
    .filter(matchesSearch);

  // Tables with more than one unpaid order can be paid as one bill.
  const mergeGroups = Object.values(
    visibleUnpaid.reduce<Record<string, BillingOrderRow[]>>((groups, o) => {
      (groups[o.tableId] ??= []).push(o);
      return groups;
    }, {})
  ).filter((group) => group.length > 1);

  const openPayment = (rows: BillingOrderRow[], method: PaymentMethod) =>
    setPayment({
      method,
      orders: rows.map((o) => ({
        _id: o._id,
        totalAmount: o.totalAmount,
        originalAmount: o.originalAmount,
        orderNumber: o.orderNumber,
        tableLabel: o.tableLabel,
      })),
    });

  const rangeLabel = DATE_RANGE_LABELS[dateRange];
  const runExport = async (kind: "csv" | "pdf") => {
    if (paidOrders.length === 0) {
      toast.error(`No paid orders for ${rangeLabel.toLowerCase()}`);
      return;
    }
    try {
      if (kind === "csv") exportCsv(paidOrders, restaurant, rangeLabel);
      else await exportPdf(paidOrders, restaurant, rangeLabel);
      toast.success(`Exported ${paidOrders.length} paid orders`);
    } catch {
      toast.error("Export failed");
    }
  };

  return (
    <div className="space-y-5 pb-20 md:pb-0">
      <div className="hidden md:block">
        <h1 className="text-3xl font-bold">Billing</h1>
        <p className="text-sm text-muted-foreground mt-1">Completed orders and receipts</p>
      </div>

      {/* Filters and tools */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
            <SelectTrigger className="w-[140px] shrink-0" aria-label="Date range">
              <Calendar className="w-4 h-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(DATE_RANGE_LABELS) as DateRange[]).map((r) => (
                <SelectItem key={r} value={r}>
                  {DATE_RANGE_LABELS[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Table, order or bill no."
              aria-label="Search bills"
              className="pl-8"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <DayCloseDialog restaurantId={restaurantId} restaurantName={restaurant.name} currencySymbol={currencySymbol} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="rounded-xl gap-1.5">
                <Download className="h-4 w-4" aria-hidden />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Paid orders · {rangeLabel}</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => runExport("csv")}>
                <FileText className="h-4 w-4" /> CSV (Excel)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => runExport("pdf")}>
                <ReceiptText className="h-4 w-4" /> PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="ml-auto">{can(role, "settings") && <BillingSettingsDialog restaurant={restaurant} />}</div>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={ShoppingBag} tile="bg-orange-500" label="Total Orders" value={String(all.length)} note={rangeLabel} />
        <StatCard
          icon={IndianRupee}
          tile="bg-green-500"
          label="Total Revenue"
          value={money(totalRevenue)}
          note={
            methodShare.length ? (
              <span className="flex flex-wrap gap-x-1.5">
                {methodShare.map((m, i) => (
                  <span key={m.method} className={METHOD_TEXT[m.method]}>
                    {PAYMENT_METHOD_LABELS[m.method]} {m.percent}%{i < methodShare.length - 1 ? " ·" : ""}
                  </span>
                ))}
              </span>
            ) : (
              rangeLabel
            )
          }
        />
      </div>

      <Tabs value={filter} onValueChange={setFilter} className="w-full">
        <TabsList className="flex w-full h-auto gap-1 p-1.5 bg-white/80 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-full shadow-sm">
          {([
            { value: "unpaid", label: "Unpaid", count: unpaidOrders.length, active: "data-[state=active]:bg-orange-500", badge: "bg-orange-500" },
            { value: "history", label: "Paid", count: paidOrders.length, active: "data-[state=active]:bg-green-500", badge: "bg-green-500" },
          ] as const).map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className={`group relative flex-1 gap-2 rounded-full border-0 py-2.5 text-sm font-semibold text-gray-600 dark:text-gray-400 shadow-none transition-all data-[state=active]:text-white data-[state=active]:shadow-sm ${tab.active}`}
            >
              {tab.label}
              {tab.value === "unpaid" && (
                <span className={`min-w-5 px-1.5 rounded-full text-xs leading-5 text-white ${tab.badge} group-data-[state=active]:bg-white/25`}>
                  {tab.count}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="unpaid" className="space-y-3 pt-4">
          {mergeGroups.map((group) => {
            const itemTotal = group.reduce((sum, o) => sum + (o.originalAmount ?? o.totalAmount), 0);
            return (
              <div
                key={group[0].tableId}
                className="space-y-2 rounded-2xl border border-orange-200 bg-orange-50 p-3 dark:border-orange-500/30 dark:bg-orange-500/10"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-orange-800 dark:text-orange-300">
                  <Layers className="h-4 w-4" aria-hidden />
                  {group[0].tableLabel} has {group.length} unpaid orders · {money(itemTotal)} before GST
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_BUTTONS.map(({ method, icon: Icon }) => (
                    <Button
                      key={method}
                      size="sm"
                      onClick={() => openPayment(group, method)}
                      className="rounded-xl bg-orange-500 text-white hover:bg-orange-600"
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                      Pay all · {PAYMENT_METHOD_LABELS[method]}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
          <OrdersList
            orders={visibleUnpaid}
            allOrders={all}
            loading={orders === undefined}
            type="unpaid"
            restaurant={restaurant}
            currencySymbol={currencySymbol}
            now={now}
            searching={search.trim() !== ""}
            onPay={(order, method) => openPayment([order], method)}
          />
        </TabsContent>

        <TabsContent value="history" className="space-y-4 pt-4">
          <div role="group" aria-label="Filter by payment method" className="grid grid-cols-4 gap-1.5 sm:flex sm:gap-2">
            {([
              { value: "all", label: "All", count: paidOrders.length, icon: null },
              ...PAYMENT_BUTTONS.map(({ method, icon }) => ({
                value: method,
                label: PAYMENT_METHOD_LABELS[method],
                count: methodCount(method),
                icon,
              })),
            ] as { value: PaymentMethod | "all"; label: string; count: number; icon: LucideIcon | null }[]).map((chip) => {
              const active = methodFilter === chip.value;
              const Icon = chip.icon;
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMethodFilter(chip.value)}
                  className={cn(
                    "flex items-center justify-center gap-1 sm:gap-1.5 rounded-full border px-2 sm:px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-all",
                    active
                      ? "border-green-600 bg-green-600 text-white shadow-sm"
                      : "border-gray-200 bg-white/80 text-gray-700 hover:border-green-400 dark:border-white/10 dark:bg-white/5 dark:text-gray-300"
                  )}
                >
                  {Icon && <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden />}
                  {chip.label}
                  <span
                    className={cn(
                      "min-w-4 sm:min-w-5 rounded-full px-1 sm:px-1.5 text-[10px] sm:text-xs leading-4 sm:leading-5",
                      active ? "bg-white/25 text-white" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"
                    )}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>

          <OrdersList
            orders={visiblePaid}
            allOrders={all}
            loading={orders === undefined}
            type="history"
            restaurant={restaurant}
            currencySymbol={currencySymbol}
            now={now}
            searching={search.trim() !== ""}
          />
        </TabsContent>
      </Tabs>

      {payment && (
        <PaymentDialog
          key={payment.orders.map((o) => o._id).join(",")}
          orders={payment.orders}
          initialMethod={payment.method}
          gstPercentage={gstPercentage}
          currencySymbol={currencySymbol}
          onClose={() => setPayment(null)}
        />
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  tile,
  label,
  value,
  note,
}: {
  icon: LucideIcon;
  tile: string;
  label: string;
  value: string;
  note: React.ReactNode;
}) {
  return (
    <div className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">{label}</span>
        <div className={`w-8 h-8 rounded-lg ${tile} items-center justify-center hidden sm:flex shadow-sm`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </div>
      <div className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{value}</div>
      <div className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 mt-1">{note}</div>
    </div>
  );
}

function OrdersList({
  orders,
  allOrders,
  loading,
  type,
  restaurant,
  currencySymbol,
  now,
  searching,
  onPay,
}: {
  orders: BillingOrderRow[];
  allOrders: BillingOrderRow[];
  loading: boolean;
  type: "unpaid" | "history";
  restaurant: BillingRestaurant;
  currencySymbol: string;
  now: number;
  searching: boolean;
  onPay?: (order: BillingOrderRow, method: PaymentMethod) => void;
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
        {searching ? "No bills match your search" : `No ${type === "unpaid" ? "unpaid" : "paid"} orders found`}
      </div>
    );
  }

  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;

  return (
    <div className="space-y-3">
      {orders.map((order) => {
        const items: { name: string; quantity: number; price: number }[] = JSON.parse(order.items);
        const amounts = orderAmounts(order, restaurant);
        const waitingMin = Math.floor((now - readySince(order)) / 60_000);
        const overdue = type === "unpaid" && waitingMin > UNPAID_ALERT_MINUTES;
        // Every order paid on the same bill (merged table bills).
        const billOrders =
          order.billNumber !== undefined
            ? allOrders.filter((o) => o.billNumber === order.billNumber && o.status === "paid")
            : [order];

        return (
          <ExpandableCard
            key={order._id}
            title={order.tableLabel}
            className={overdue ? "border-red-300 dark:border-red-500/40" : undefined}
            meta={
              <>
                <span className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                  {type === "history" && order.billNumber !== undefined
                    ? `Bill ${order.billNumber}`
                    : `Order ${order.orderNumber ?? order._id.slice(-4).toUpperCase()}`}
                </span>
                <Badge
                  className={`${
                    type === "unpaid"
                      ? overdue
                        ? "bg-red-100 text-red-700 hover:bg-red-100 border-red-200"
                        : "bg-orange-100 text-orange-700 hover:bg-orange-100 border-orange-200"
                      : "bg-green-100 text-green-700 hover:bg-green-100 border-green-200"
                  } w-fit rounded-full px-2.5`}
                >
                  {type === "unpaid"
                    ? overdue
                      ? waitingMin >= 60
                        ? `${Math.floor(waitingMin / 60)} h ${waitingMin % 60} min`
                        : `${waitingMin} min`
                      : "Unpaid"
                    : order.paymentMethod
                      ? `Paid · ${PAYMENT_METHOD_LABELS[order.paymentMethod]}`
                      : "Paid"}
                </Badge>
              </>
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-gray-500 dark:text-gray-400 mb-3">
              <span>{format(order.createdAt, "dd MMM yyyy, hh:mm a")}</span>
              <span>
                Order {order.orderNumber ?? "-"}
                {order.billNumber !== undefined && ` · Bill No. ${order.billNumber}`}
              </span>
            </div>

            {type === "unpaid" && order.paymentUndoneBy && order.paymentUndoneAt && (
              <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                Payment undone by {order.paymentUndoneBy}, {format(order.paymentUndoneAt, "dd MMM, hh:mm a")}
              </p>
            )}

            <OrderProgress status={order.status} className="mb-4" />

            <div className="bg-gray-50/50 dark:bg-white/5 border border-gray-100 dark:border-white/5 rounded-xl p-3">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">Order Items</p>
              <div className="space-y-2 mb-3">
                {items.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-sm">
                    <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                      <span className="w-5 h-5 rounded-full bg-white dark:bg-white/10 border border-gray-200 dark:border-white/10 text-[10px] font-bold flex items-center justify-center">
                        {item.quantity}
                      </span>
                      {item.name}
                    </span>
                    <span className="font-medium text-gray-900 dark:text-white">{money(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-gray-200 dark:border-white/10 pt-3 text-sm">
                {(amounts.discount > 0 || amounts.gst > 0 || amounts.tip > 0) && (
                  <>
                    <AmountRow label="Item total" value={money(amounts.itemTotal)} />
                    {amounts.discount > 0 && <AmountRow label="Discount" value={`-${money(amounts.discount)}`} />}
                    {amounts.gst > 0 && <AmountRow label="GST" value={money(amounts.gst)} />}
                    {amounts.tip > 0 && <AmountRow label="Tip" value={money(amounts.tip)} />}
                  </>
                )}
                <div className="flex justify-between pt-1">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {type === "history" ? "Paid" : "To collect"}
                  </span>
                  <span className="text-xl font-bold text-gray-900 dark:text-white">{money(amounts.paid)}</span>
                </div>
                {order.paymentMethod === "cash" && order.cashReceived !== undefined && (
                  <AmountRow
                    label="Cash received / balance"
                    value={`${money(order.cashReceived)} / ${money(order.cashReceived - amounts.paid)}`}
                  />
                )}
              </div>
            </div>

            {type === "unpaid" ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Paid by</p>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_BUTTONS.map(({ method, icon: Icon }) => (
                    <Button
                      key={method}
                      onClick={() => onPay?.(order, method)}
                      className="h-auto flex-col gap-1 rounded-xl bg-green-600 py-2.5 text-white shadow-sm hover:bg-green-700"
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                      {PAYMENT_METHOD_LABELS[method]}
                    </Button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  onClick={() => printOrderReceipt(order, restaurant, order.tableNumber)}
                  className="w-full rounded-xl"
                >
                  <Printer className="h-4 w-4 mr-1" />
                  Print bill
                </Button>
              </div>
            ) : (
              <PaidActions order={order} billOrders={billOrders} restaurant={restaurant} />
            )}
          </ExpandableCard>
        );
      })}
    </div>
  );
}

function AmountRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-gray-600 dark:text-gray-400">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

// Receipt, share, GST invoice and undo for a paid bill.
function PaidActions({
  order,
  billOrders,
  restaurant,
}: {
  order: BillingOrderRow;
  billOrders: BillingOrderRow[];
  restaurant: BillingRestaurant;
}) {
  const undoOrderPaid = useMutation(api.functions.orders.undoOrderPaid);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [gstOpen, setGstOpen] = useState(false);

  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const paidEarlier = (order.paidAt ?? 0) < startOfToday;
  const billLabel = order.billNumber !== undefined ? `Bill ${order.billNumber}` : "this bill";

  const undo = async () => {
    try {
      await undoOrderPaid({ orderId: order._id });
      toast.success(`Payment for ${billLabel} undone`);
    } catch {
      toast.error("Failed to undo payment");
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <Button
          variant="outline"
          onClick={() => printOrderReceipt(order, restaurant, order.tableNumber)}
          className="rounded-xl"
        >
          <Printer className="h-4 w-4" /> Receipt
        </Button>
        <Button variant="outline" onClick={() => shareReceipt(billOrders, restaurant)} className="rounded-xl">
          <Share2 className="h-4 w-4" /> Share
        </Button>
        {hasFeature(featuresOf(restaurant), "gst") && (
          <Button variant="outline" onClick={() => setGstOpen(true)} className="rounded-xl">
            <FileText className="h-4 w-4" /> GST invoice
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={() => (paidEarlier || billOrders.length > 1 ? setConfirmUndo(true) : undo())}
          className="rounded-xl text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-900/20"
        >
          <RotateCcw className="h-4 w-4" /> Undo
        </Button>
      </div>

      <AlertDialog open={confirmUndo} onOpenChange={setConfirmUndo}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Undo payment for {billLabel}?</AlertDialogTitle>
            <AlertDialogDescription>
              {paidEarlier && order.paidAt
                ? `It was paid on ${format(order.paidAt, "dd MMM yyyy, hh:mm a")}, so it is already in that day's totals. `
                : ""}
              {billOrders.length > 1 ? `All ${billOrders.length} orders on this bill go back to unpaid. ` : ""}
              Your name is recorded on the order.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep paid</AlertDialogCancel>
            <AlertDialogAction onClick={undo} className="bg-orange-600 hover:bg-orange-700">
              Undo payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {gstOpen && <GstInvoiceDialog billOrders={billOrders} restaurant={restaurant} onClose={() => setGstOpen(false)} />}
    </>
  );
}

function GstInvoiceDialog({
  billOrders,
  restaurant,
  onClose,
}: {
  billOrders: BillingOrderRow[];
  restaurant: BillingRestaurant;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [gstin, setGstin] = useState("");
  const cleanGstin = gstin.trim().toUpperCase();
  const validGstin = GSTIN_PATTERN.test(cleanGstin);
  const canCreate = name.trim() !== "" && validGstin;

  const create = async () => {
    try {
      await gstInvoicePdf(billOrders, restaurant, { name: name.trim(), gstin: cleanGstin });
      toast.success("GST invoice downloaded");
      onClose();
    } catch {
      toast.error("Could not create the invoice");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>GST invoice</DialogTitle>
          <DialogDescription>
            For business customers. Uses the café GSTIN {restaurant.gstNumber || "(not set in billing settings)"}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="gst-name" className="text-sm font-medium">
              Customer / business name
            </label>
            <Input id="gst-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="gst-gstin" className="text-sm font-medium">
              Customer GSTIN
            </label>
            <Input
              id="gst-gstin"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="22AAAAA0000A1Z5"
              maxLength={15}
              className="uppercase"
              aria-invalid={gstin !== "" && !validGstin}
            />
            {gstin !== "" && !validGstin && (
              <p className="text-xs text-red-600">A GSTIN has 15 characters, like 22AAAAA0000A1Z5.</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={create}
            disabled={!canCreate}
            className="w-full rounded-xl bg-green-600 text-white hover:bg-green-700"
          >
            <Download className="h-4 w-4" /> Download invoice (PDF)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

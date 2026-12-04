"use client";

import { useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { toast } from "sonner";
import { featuresOf } from "@/../convex/lib/features";
import {
  chosenDashboardWidgets,
  visibleDashboardWidgets,
  type DashboardWidgetKey,
} from "@/../convex/lib/dashboardWidgets";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  Armchair,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Banknote,
  BarChart3,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  CreditCard,
  IndianRupee,
  Loader2,
  Plus,
  Receipt,
  ShoppingBag,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import DashboardLoading from "./loading";
import { DailyReportDialog } from "./DailyReportDialog";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/../convex/lib/payments";
import { getRestaurantTheme } from "@/../convex/lib/themes";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
} from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const PAYMENT_ROWS: { method: PaymentMethod; barClass: string; icon: typeof Banknote }[] = [
  { method: "cash", barClass: "bg-[#2A1B14] dark:bg-white", icon: Banknote },
  { method: "upi", barClass: "bg-[#C85A32]", icon: Smartphone },
  { method: "card", barClass: "bg-[#D98A2B]", icon: CreditCard },
];

function getLocalDayBounds() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.getTime(), to: end.getTime() };
}

function getGreetingPrefix() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const cardClass =
  "rounded-3xl border border-[#EDE2D2] bg-[#FDFBF7] shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-white/5";

const kpiCardClass =
  "rounded-2xl border border-[#EDE2D2] bg-[#FDFBF7] p-5 shadow-sm transition-all hover:shadow-md dark:border-white/10 dark:bg-white/5";

export default function DashboardClient() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const [dayBounds] = useState(getLocalDayBounds);
  const [showTables, setShowTables] = useState(false);
  const [showOutOfStock, setShowOutOfStock] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);

  const expenseInputRef = useRef<HTMLInputElement>(null);
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [addingExpense, setAddingExpense] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [togglingStockId, setTogglingStockId] = useState<string | null>(null);

  const restaurantDoc = useQuery(api.functions.restaurants.get, { id: restaurantId });
  // Cards chosen for this cafe at onboarding, minus any whose feature is off.
  const widgets = visibleDashboardWidgets(chosenDashboardWidgets(restaurantDoc), featuresOf(restaurantDoc));
  const show = (key: DashboardWidgetKey) => widgets.includes(key);
  const showExpenses = show("expenses");

  const addExpense = useMutation(api.functions.expenses.addExpense);
  const removeExpense = useMutation(api.functions.expenses.removeExpense);
  const setItemAvailability = useMutation(api.functions.menu.setItemAvailability);

  const dashboardData = useQuery(api.functions.pages.getDashboardData, {
    restaurantId,
    from: dayBounds.from,
    to: dayBounds.to,
  });

  if (!dashboardData || restaurantDoc === undefined) {
    return <DashboardLoading />;
  }

  const {
    restaurant,
    today,
    week,
    tableSnapshot,
    paymentSplit,
    outOfStockItems,
    menuStock,
    expenses,
  } = dashboardData;

  const formatCurrency = (amount: number) => {
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: restaurant.currency || "INR",
        maximumFractionDigits: 0,
      }).format(amount);
    } catch {
      return `${restaurant.currency} ${amount.toFixed(0)}`;
    }
  };

  const netBalance = paymentSplit.collected - expenses.total;
  const totalFlow = paymentSplit.collected + expenses.total;
  const revenueSharePct = totalFlow > 0 ? Math.round((paymentSplit.collected / totalFlow) * 100) : 0;
  const expenseRatioPct = paymentSplit.collected > 0
    ? Math.round((expenses.total / paymentSplit.collected) * 100)
    : expenses.total > 0
      ? 100
      : 0;

  const activeOrdersCount = today.pendingOrders + today.inProgressOrders;

  const kpiCount = (["revenue", "orders", "avgOrderValue", "expenses", "outOfStock"] as const).filter(show).length;
  const kpiColsClass = ["", "", "sm:grid-cols-2", "sm:grid-cols-2 xl:grid-cols-3", "sm:grid-cols-2 xl:grid-cols-4", "sm:grid-cols-2 xl:grid-cols-5"][kpiCount];

  const scrollToAndFocusExpense = () => {
    document.getElementById("expense-add-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => expenseInputRef.current?.focus(), 250);
  };

  const scrollToSection = (id: string) => {
    if (id === "menu-stock-section") setShowOutOfStock(true);
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(expenseAmount);
    if (!expenseTitle.trim()) {
      toast.error("Enter an expense item");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    setAddingExpense(true);
    try {
      await addExpense({
        restaurantId,
        title: expenseTitle.trim(),
        amount: parsedAmount,
      });
      setExpenseTitle("");
      setExpenseAmount("");
      toast.success("Expense added");
    } catch {
      toast.error("Failed to add expense");
    } finally {
      setAddingExpense(false);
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

  const handleToggleStock = async (itemId: Id<"menuItems">, name: string, nextAvailable: boolean) => {
    setTogglingStockId(itemId);
    try {
      await setItemAvailability({ restaurantId, itemId, isAvailable: nextAvailable });
      toast.success(nextAvailable ? `${name} is back in stock` : `${name} marked out of stock`);
    } catch {
      toast.error("Failed to update availability");
    } finally {
      setTogglingStockId(null);
    }
  };

  const revenueChartConfig = {
    revenue: {
      label: "Revenue",
      color: "#C85A32",
    },
  } satisfies ChartConfig;

  const ordersChartConfig = {
    orders: {
      label: "Orders",
      color: "#754F3E",
    },
  } satisfies ChartConfig;

  const dailyOrdersData = week.revenueTrend.map((day) => ({
    date: day.date,
    orders: today.averageOrderValue > 0 ? Math.ceil(day.revenue / today.averageOrderValue) : 0,
  }));

  const cafeInitials = restaurant.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const revUp = today.revenueChange >= 0;
  const theme = getRestaurantTheme(restaurant.themeColor);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 pb-20 md:pb-6">
      {/* Café Hero Card */}
      <section
        className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg sm:p-6"
        style={{ backgroundColor: theme.hex }}
      >
        <ChefHat className="absolute -right-6 -bottom-8 h-40 w-40 text-white/10" aria-hidden />
        <div className="relative flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-md ring-4 ring-white/30">
            {restaurantDoc?.logoUrl ? (
              <Image
                src={restaurantDoc.logoUrl}
                alt={`${restaurant.name} logo`}
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xl font-extrabold" style={{ color: theme.hex }} aria-hidden>
                {cafeInitials}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-white/85">
              {getGreetingPrefix()} · {format(new Date(), "EEE, d MMM")}
            </p>
            <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">
              {restaurant.name}
            </h1>
          </div>
        </div>

        <div className="relative mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-white/85">Revenue · today</p>
            <p className="text-4xl font-extrabold tracking-tight">
              {formatCurrency(paymentSplit.collected)}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold ${
              revUp ? "text-zinc-900" : "text-red-500"
            }`}
          >
            {revUp ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
            )}
            {revUp ? "+" : ""}
            {Math.round(today.revenueChange)}% vs yesterday
          </span>
        </div>

        {/* Quick Action Buttons */}
        <div className="relative mt-5 flex flex-wrap items-center gap-2">
          {showExpenses && (
            <Button
              type="button"
              onClick={scrollToAndFocusExpense}
              className="gap-1.5 rounded-full bg-white shadow-sm hover:bg-white/90"
              style={{ color: theme.hex }}
            >
              <Plus className="h-4 w-4" />
              <span>Add Expense</span>
            </Button>
          )}

          <Button
            asChild
            variant="ghost"
            className="gap-1.5 rounded-full bg-white/20 text-white hover:bg-white/30 hover:text-white"
          >
            <Link href={`/manage/${restaurantId}/orders`}>
              <ShoppingBag className="h-4 w-4" />
              <span>Live Orders</span>
            </Link>
          </Button>

          {show("outOfStock") && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => scrollToSection("menu-stock-section")}
              className="gap-1.5 rounded-full bg-white/20 text-white hover:bg-white/30 hover:text-white"
            >
              <Ban className="h-4 w-4" />
              <span>Out of Stock</span>
            </Button>
          )}

          <DailyReportDialog
            restaurantId={restaurantId}
            restaurantName={restaurant.name}
            currency={restaurant.currency}
            totalOrdersToday={today.totalOrders}
            billedRevenueToday={today.totalRevenue}
            paymentSplit={paymentSplit}
            expenses={expenses}
            triggerLabel="Daily Report"
            triggerClassName="gap-1.5 rounded-full bg-white/20 text-white hover:bg-white/30 hover:text-white"
          />
        </div>
      </section>

      {/* KPI cards (each one optional) */}
      {kpiCount > 0 && (
      <section className={`grid grid-cols-1 gap-4 ${kpiColsClass}`}>
        {/* KPI: Today's Revenue */}
        {show("revenue") && (
        <div className={`${kpiCardClass} flex flex-col justify-between`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#754F3E] dark:text-muted-foreground">
                Today&apos;s Revenue
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#2A1B14] dark:text-white sm:text-3xl">
                {formatCurrency(paymentSplit.collected)}
              </h2>
            </div>
            <div className="rounded-xl bg-[#F7F1E8] p-2 text-[#3D271E] dark:bg-white/10 dark:text-white">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
        </div>
        )}

        {/* KPI: Orders Today */}
        {show("orders") && (
        <div className={`${kpiCardClass} flex flex-col justify-between`}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#754F3E] dark:text-muted-foreground">
                Orders Today
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <h2 className="text-2xl font-bold text-[#2A1B14] dark:text-white sm:text-3xl">
                  {today.totalOrders}
                </h2>
                <span className="rounded-full bg-[#FCECE6] px-2 py-0.5 text-xs font-semibold text-[#C85A32] dark:bg-orange-500/15 dark:text-orange-400">
                  {activeOrdersCount} active
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-[#F7F1E8] p-2 text-[#3D271E] dark:bg-white/10 dark:text-white">
              <ShoppingBag className="h-5 w-5" />
            </div>
          </div>
        </div>
        )}

        {/* KPI: Average Order Value */}
        {show("avgOrderValue") && (
        <div className={`${kpiCardClass} flex flex-col justify-between`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#754F3E] dark:text-muted-foreground">
                Avg. Order Value
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#2A1B14] dark:text-white sm:text-3xl">
                {formatCurrency(today.averageOrderValue)}
              </h2>
            </div>
            <div className="rounded-xl bg-[#F7F1E8] p-2 text-[#3D271E] dark:bg-white/10 dark:text-white">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
        </div>
        )}

        {/* KPI: Expenses & Net */}
        {showExpenses && (
        <div className={`${kpiCardClass} flex flex-col justify-between`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#754F3E] dark:text-muted-foreground">
                Today&apos;s Expenses
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#C85A32] sm:text-3xl">
                {formatCurrency(expenses.total)}
              </h2>
            </div>
            <div className="rounded-xl bg-[#F7F1E8] p-2 text-[#3D271E] dark:bg-white/10 dark:text-white">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-[#754F3E] dark:text-muted-foreground">
            <span>Net balance</span>
            <span className={`font-medium ${netBalance >= 0 ? "text-[#2A1B14] dark:text-white" : "text-[#C85A32]"}`}>
              {formatCurrency(netBalance)}
            </span>
          </div>
        </div>
        )}

        {/* KPI: Out of Stock Alert */}
        {show("outOfStock") && (
        <button
          type="button"
          onClick={() => scrollToSection("menu-stock-section")}
          className={`${kpiCardClass} group flex cursor-pointer flex-col justify-between border-[#D98A2B]/40 text-left hover:border-[#C85A32]`}
        >
          <div className="flex w-full items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#754F3E] dark:text-muted-foreground">
                Out of Stock
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#C85A32] sm:text-3xl">
                {outOfStockItems.items.length}{" "}
                {outOfStockItems.items.length === 1 ? "Item" : "Items"}
              </h2>
            </div>
            <div
              className={`rounded-xl p-2 transition ${
                outOfStockItems.items.length > 0
                  ? "bg-[#FDF3E3] text-[#D98A2B] group-hover:bg-[#C85A32] group-hover:text-white dark:bg-amber-500/15"
                  : "bg-[#F7F1E8] text-[#3D271E] group-hover:bg-[#2A1B14] group-hover:text-white dark:bg-white/10 dark:text-white"
              }`}
            >
              {outOfStockItems.items.length > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
          </div>
          <div className="mt-4 flex w-full items-center justify-between text-xs">
            <span className="truncate font-medium text-[#57392C] dark:text-muted-foreground">
              {outOfStockItems.items.length > 0
                ? outOfStockItems.items.map((i) => i.name).join(", ")
                : "All menu items available"}
            </span>
            <span className="ml-2 shrink-0 font-semibold text-[#C85A32] group-hover:underline">
              Inspect →
            </span>
          </div>
        </button>
        )}
      </section>
      )}

      {/* Primary Row: Payments (7 cols) + Expense Tracker (5 cols) */}
      {(show("payments") || showExpenses) && (
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Revenue (& Expenses) + Payment Split */}
        {show("payments") && (
        <div className={`${cardClass} flex flex-col justify-between p-5 sm:p-6 ${showExpenses ? "xl:col-span-7" : "xl:col-span-12"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE2D2] pb-4 dark:border-white/10">
            <h3 className="text-xl font-bold text-[#2A1B14] dark:text-white">
              {showExpenses ? <>Revenue &amp; Expenses</> : <>Revenue &amp; Payments</>}
            </h3>
          </div>

          <div className={`mt-4 grid grid-cols-1 gap-3 ${showExpenses ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            <div className="rounded-2xl border border-[#EDE2D2] bg-[#F7F1E8]/70 p-3.5 dark:border-white/10 dark:bg-white/5">
              <div className="flex items-center justify-between text-xs text-[#754F3E] dark:text-muted-foreground">
                <span>Collected</span>
                <IndianRupee className="h-3.5 w-3.5 text-[#2A1B14] dark:text-white" />
              </div>
              <p className="mt-1 text-xl font-bold text-[#2A1B14] dark:text-white">
                {formatCurrency(paymentSplit.collected)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#754F3E] dark:text-muted-foreground">
                {paymentSplit.bills} {paymentSplit.bills === 1 ? "bill" : "bills"}
              </p>
            </div>

            {showExpenses && (
            <div className="rounded-2xl border border-[#EDE2D2] bg-[#F7F1E8]/70 p-3.5 dark:border-white/10 dark:bg-white/5">
              <div className="flex items-center justify-between text-xs text-[#754F3E] dark:text-muted-foreground">
                <span>Expenses</span>
                <Receipt className="h-3.5 w-3.5 text-[#C85A32]" />
              </div>
              <p className="mt-1 text-xl font-bold text-[#C85A32]">
                {formatCurrency(expenses.total)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#754F3E] dark:text-muted-foreground">
                {expenses.items.length} {expenses.items.length === 1 ? "entry" : "entries"}
              </p>
            </div>
            )}

            <div className="rounded-2xl border border-[#EDE2D2] bg-[#F7F1E8]/70 p-3.5 dark:border-white/10 dark:bg-white/5">
              <div className="flex items-center justify-between text-xs text-[#754F3E] dark:text-muted-foreground">
                <span>Open / Unpaid</span>
                <Wallet className="h-3.5 w-3.5 text-[#D98A2B]" />
              </div>
              <p className="mt-1 text-xl font-bold text-[#2A1B14] dark:text-white">
                {formatCurrency(paymentSplit.unpaidAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#754F3E] dark:text-muted-foreground">
                {paymentSplit.unpaidCount} active orders
              </p>
            </div>
          </div>

          {/* Revenue vs Expense Bar */}
          {showExpenses && (
          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#754F3E] dark:text-muted-foreground">
              <span>Revenue vs Expense Ratio</span>
              <span>
                {totalFlow === 0
                  ? "No activity yet"
                  : `Expenses = ${expenseRatioPct}% of collected revenue`}
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EDE2D2] dark:bg-white/10">
              {totalFlow > 0 && (
                <>
                  <div className="h-full bg-[#2A1B14] transition-all dark:bg-white" style={{ width: `${revenueSharePct}%` }} />
                  <div className="h-full bg-[#C85A32] transition-all" style={{ width: `${100 - revenueSharePct}%` }} />
                </>
              )}
            </div>
          </div>
          )}

          {/* Payment Split Breakdown */}
          <div className="mt-5 space-y-2.5 border-t border-[#EDE2D2] pt-4 dark:border-white/10">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#754F3E] dark:text-muted-foreground">
              <span>Payment Split</span>
              <Link href={`/manage/${restaurantId}/billing`} className="text-[#C85A32] hover:underline">
                Open Billing →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {PAYMENT_ROWS.map(({ method, barClass, icon: Icon }) => {
                const bucket = paymentSplit[method];
                const pct = paymentSplit.collected > 0 ? Math.round((bucket.amount / paymentSplit.collected) * 100) : 0;
                return (
                  <div key={method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-[#2A1B14] dark:text-white">
                        <Icon className="h-3.5 w-3.5 text-[#754F3E] dark:text-muted-foreground" />
                        {PAYMENT_METHOD_LABELS[method]} ({bucket.count})
                      </span>
                      <span className="font-semibold text-[#2A1B14] dark:text-white">
                        {formatCurrency(bucket.amount)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#EDE2D2] dark:bg-white/10">
                      <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* Add Expense & Today's Expense Log */}
        {showExpenses && (
        <div id="expense-add-section" className={`${cardClass} flex flex-col p-5 sm:p-6 ${show("payments") ? "xl:col-span-5" : "xl:col-span-12"}`}>
          <div className="flex items-center justify-between border-b border-[#EDE2D2] pb-4 dark:border-white/10">
            <h3 className="text-xl font-bold text-[#2A1B14] dark:text-white">Add Expense</h3>
            <span className="rounded-full bg-[#FCECE6] px-2.5 py-1 text-xs font-semibold text-[#C85A32] dark:bg-red-500/15 dark:text-red-400">
              {formatCurrency(expenses.total)}
            </span>
          </div>

          <form onSubmit={handleAddExpense} className="mt-4 space-y-2.5">
            <Input
              ref={expenseInputRef}
              value={expenseTitle}
              onChange={(e) => setExpenseTitle(e.target.value)}
              placeholder="e.g. Oat Milk, Espresso Beans, Cups"
              className="rounded-xl border-[#DECBB3] bg-white dark:border-white/15 dark:bg-white/5"
            />
            <div className="flex gap-2">
              <Input
                type="number"
                step="0.01"
                min="0"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder="Amount"
                className="flex-1 rounded-xl border-[#DECBB3] bg-white dark:border-white/15 dark:bg-white/5"
              />
              <Button
                type="submit"
                disabled={addingExpense}
                className="gap-1.5 rounded-xl bg-[#C85A32] text-white hover:bg-[#AE4722]"
              >
                {addingExpense ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add
              </Button>
            </div>
          </form>

          <div className="mt-4 flex-1">
            {expenses.items.length === 0 ? (
              <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-[#DECBB3] bg-[#F7F1E8]/60 text-xs text-[#754F3E] dark:border-white/10 dark:bg-white/5 dark:text-muted-foreground">
                No expenses recorded today.
              </div>
            ) : (
              <div className="max-h-56 divide-y divide-[#EDE2D2] overflow-y-auto pr-1 dark:divide-white/10">
                {expenses.items.map((item) => (
                  <div key={item._id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#2A1B14] dark:text-white">{item.title}</p>
                      <p className="text-[11px] text-[#754F3E] dark:text-muted-foreground">
                        {format(item.createdAt, "hh:mm a")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-semibold text-[#C85A32]">
                        -{formatCurrency(item.amount)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-lg text-[#754F3E] hover:bg-[#FCECE6] hover:text-[#C85A32] dark:text-muted-foreground dark:hover:bg-red-500/10"
                        disabled={removingId === item._id}
                        onClick={() => handleRemoveExpense(item._id)}
                        aria-label={`Remove ${item.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        )}
      </section>
      )}

      {/* Table & Out of Stock Dropdown Row */}
      {(show("tables") || show("outOfStock")) && (
      <section className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Table Dropdown (7 cols) */}
        {show("tables") && (
        <div className={`${cardClass} p-4 sm:px-6 ${show("outOfStock") ? "xl:col-span-7" : "xl:col-span-12"}`}>
          <div
            role="button"
            tabIndex={0}
            aria-expanded={showTables}
            onClick={() => setShowTables((prev) => !prev)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowTables((prev) => !prev);
              }
            }}
            className="flex cursor-pointer items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7F1E8] text-[#2A1B14] dark:bg-white/10 dark:text-white">
                <Armchair className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-[#2A1B14] dark:text-white">Table</h3>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-full border border-[#EDE2D2] bg-[#F7F1E8] px-3 py-1 text-xs font-semibold text-[#2A1B14] dark:border-white/10 dark:bg-white/10 dark:text-white">
                {tableSnapshot.occupied} / {tableSnapshot.total} Occupied
              </span>
              {showTables ? (
                <ChevronUp className="h-4 w-4 text-[#754F3E] dark:text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#754F3E] dark:text-muted-foreground" />
              )}
            </div>
          </div>

          {showTables && (
            <div className="mt-4 border-t border-[#EDE2D2] pt-4 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#57392C] dark:text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2A1B14] dark:bg-white/70" />
                  Available ({tableSnapshot.available})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C85A32]" />
                  Occupied ({tableSnapshot.occupied})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D98A2B]" />
                  To Clean ({tableSnapshot.needsCleaning})
                </span>
              </div>

              {tableSnapshot.tables.length === 0 ? (
                <p className="mt-4 text-xs text-muted-foreground">No active tables configured.</p>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {tableSnapshot.tables.map((t) => {
                    const theme =
                      t.state === "occupied"
                        ? "border-[#C85A32]/35 bg-[#FCECE6]/80 dark:border-orange-500/30 dark:bg-orange-500/10"
                        : t.state === "needs_cleaning"
                          ? "border-[#D98A2B]/40 bg-[#FDF3E3]/80 dark:border-amber-500/30 dark:bg-amber-500/10"
                          : "border-[#EDE2D2] bg-[#F7F1E8]/70 dark:border-white/15 dark:bg-white/5";
                    const dot =
                      t.state === "occupied"
                        ? "bg-[#C85A32]"
                        : t.state === "needs_cleaning"
                          ? "bg-[#D98A2B]"
                          : "bg-[#2A1B14] dark:bg-white/70";
                    const label =
                      t.state === "occupied"
                        ? "Occupied"
                        : t.state === "needs_cleaning"
                          ? "To Clean"
                          : "Available";
                    return (
                      <div
                        key={t._id}
                        className={`flex flex-col justify-between rounded-2xl border p-3 ${theme}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-base font-bold text-[#2A1B14] dark:text-white">
                            T{t.number}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2A1B14] dark:text-white">
                            <span className={`h-2 w-2 rounded-full ${dot}`} />
                            {label}
                          </span>
                        </div>
                        <p className="mt-2 truncate text-[11px] text-[#57392C] dark:text-muted-foreground">
                          {t.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 flex items-center justify-end gap-4 text-xs">
                <Link href={`/manage/${restaurantId}/orders`} className="font-semibold text-[#C85A32] hover:underline">
                  Orders
                </Link>
                <Link href={`/manage/${restaurantId}/cleaning`} className="font-semibold text-[#C85A32] hover:underline">
                  Cleaning
                </Link>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Out of Stock Dropdown (5 cols) */}
        {show("outOfStock") && (
        <div id="menu-stock-section" className={`${cardClass} p-4 sm:px-6 ${show("tables") ? "xl:col-span-5" : "xl:col-span-12"}`}>
          <div
            role="button"
            tabIndex={0}
            aria-expanded={showOutOfStock}
            onClick={() => setShowOutOfStock((prev) => !prev)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowOutOfStock((prev) => !prev);
              }
            }}
            className="flex cursor-pointer items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF3E3] text-[#C85A32] dark:bg-amber-500/15">
                <Ban className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-[#2A1B14] dark:text-white">Out of Stock</h3>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-full bg-[#FCECE6] px-3 py-1 text-xs font-semibold text-[#C85A32] dark:bg-red-500/15 dark:text-red-400">
                {outOfStockItems.items.length} out of stock
              </span>
              {showOutOfStock ? (
                <ChevronUp className="h-4 w-4 text-[#754F3E] dark:text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#754F3E] dark:text-muted-foreground" />
              )}
            </div>
          </div>

          {showOutOfStock && (
            <div className="mt-4 border-t border-[#EDE2D2] pt-4 dark:border-white/10">
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {menuStock.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">No menu items yet.</p>
                ) : (
                  menuStock.map((item) => (
                    <div
                      key={item._id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border border-[#EDE2D2] bg-white p-3 dark:border-white/10 dark:bg-white/5 ${
                        !item.isAvailable ? "opacity-75" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border bg-white ${
                            item.type === "veg" ? "border-green-600" : "border-red-600"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              item.type === "veg" ? "bg-green-600" : "bg-red-600"
                            }`}
                          />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-semibold text-[#2A1B14] dark:text-white ${
                              !item.isAvailable ? "line-through" : ""
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-xs text-[#754F3E] dark:text-muted-foreground">
                            {formatCurrency(item.price)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={togglingStockId === item._id}
                        onClick={() => handleToggleStock(item._id, item.name, !item.isAvailable)}
                        className={`shrink-0 cursor-pointer rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                          item.isAvailable
                            ? "border-[#DECBB3] bg-[#F7F1E8] text-[#2A1B14] hover:bg-[#FCECE6] hover:text-[#C85A32] dark:border-white/15 dark:bg-white/10 dark:text-white"
                            : "border-[#C85A32] bg-[#C85A32] text-white hover:bg-[#AE4722]"
                        }`}
                      >
                        {item.isAvailable ? "In Stock" : "Out of Stock"}
                      </button>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-3 flex justify-end">
                <Link
                  href={`/manage/${restaurantId}/menu`}
                  className="text-xs font-semibold text-[#C85A32] hover:underline"
                >
                  Full Menu →
                </Link>
              </div>
            </div>
          )}
        </div>
        )}
      </section>
      )}

      {/* Small Collapsible Sales Analytics Card (Hidden by default) */}
      {show("salesAnalytics") && (
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7F1E8] text-[#2A1B14] dark:bg-white/10 dark:text-white">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-[#2A1B14] dark:text-white">Sales Analytics</h3>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/manage/${restaurantId}/analytics`}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#C85A32] hover:underline"
            >
              Full Analytics
              <ArrowRight className="h-3 w-3" />
            </Link>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAnalytics((prev) => !prev)}
              className="gap-1.5 rounded-xl border-[#DECBB3] bg-[#F7F1E8] text-[#2A1B14] hover:bg-[#EDE2D2] dark:border-white/15 dark:bg-white/10 dark:text-white"
            >
              {showAnalytics ? (
                <>
                  Hide
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Show
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>

        {showAnalytics && (
          <div className="grid grid-cols-1 gap-4 border-t border-[#EDE2D2] p-5 sm:p-6 lg:grid-cols-7 dark:border-white/10">
            <div className="rounded-2xl border border-[#EDE2D2] bg-white p-4 lg:col-span-4 dark:border-white/10 dark:bg-white/5">
              <p className="text-sm font-bold text-[#2A1B14] dark:text-white">Weekly Revenue</p>
              <p className="mb-3 text-xs text-[#754F3E] dark:text-muted-foreground">Last 7 days</p>
              <ChartContainer config={revenueChartConfig} className="min-h-[180px] w-full">
                <AreaChart accessibilityLayer data={week.revenueTrend} margin={{ left: 12, right: 12 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
                  <Area
                    dataKey="revenue"
                    type="natural"
                    fill="var(--color-revenue)"
                    fillOpacity={0.35}
                    stroke="var(--color-revenue)"
                  />
                </AreaChart>
              </ChartContainer>
            </div>

            <div className="rounded-2xl border border-[#EDE2D2] bg-white p-4 lg:col-span-3 dark:border-white/10 dark:bg-white/5">
              <p className="text-sm font-bold text-[#2A1B14] dark:text-white">Top Selling Items</p>
              <p className="mb-3 text-xs text-[#754F3E] dark:text-muted-foreground">This week</p>
              <div className="space-y-3">
                {week.topSellingItems.slice(0, 5).map((item, index) => (
                  <div key={index} className="flex items-center">
                    <div className="mr-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#FCECE6] text-xs font-bold text-[#C85A32] dark:bg-orange-500/15 dark:text-orange-400">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-medium leading-none text-[#2A1B14] dark:text-white">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#754F3E] dark:text-muted-foreground">
                        {item.quantity} sold
                      </p>
                    </div>
                    <div className="text-xs font-semibold text-[#2A1B14] dark:text-white">
                      {formatCurrency(item.revenue)}
                    </div>
                  </div>
                ))}
                {week.topSellingItems.length === 0 && (
                  <p className="py-4 text-center text-xs text-muted-foreground">No sales data yet.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#EDE2D2] bg-white p-4 lg:col-span-7 dark:border-white/10 dark:bg-white/5">
              <p className="text-sm font-bold text-[#2A1B14] dark:text-white">Daily Orders</p>
              <p className="mb-3 text-xs text-[#754F3E] dark:text-muted-foreground">Last 7 days</p>
              <ChartContainer config={ordersChartConfig} className="h-[150px] w-full">
                <BarChart accessibilityLayer data={dailyOrdersData}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="date" tickLine={false} tickMargin={10} axisLine={false} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
                  <Bar dataKey="orders" fill="var(--color-orders)" radius={8} />
                </BarChart>
              </ChartContainer>
            </div>
          </div>
        )}
      </section>
      )}
    </div>
  );
}

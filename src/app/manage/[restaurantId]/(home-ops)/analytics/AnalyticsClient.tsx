"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "convex/react";
import { useParams } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChefHat,
  Clock,
  ConciergeBell,
  Flame,
  Package,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BackButton } from "@/components/back-button";
import { getRestaurantTheme } from "@/../convex/lib/themes";
import { cn } from "@/lib/utils";
import AnalyticsLoading from "./loading";

type Range = "today" | "week" | "month";

type AnalyticsData = {
  totalRevenue: number;
  revenueChange: number;
  totalOrders: number;
  ordersChange: number;
  averageOrderValue: number;
  averageOrderValueChange: number;
  pendingOrders: number;
  inProgressOrders: number;
  orderStatusCount: { pending: number; preparing: number; ready: number; served: number; completed: number };
  revenueTrend: { date: string; revenue: number; orders: number }[];
  topSellingItems: { name: string; quantity: number; revenue: number }[];
  peakHours: { hour: string; count: number; rank: number }[];
};

const RANGES: { value: Range; label: string; compare: string; trend: string }[] = [
  { value: "today", label: "Today", compare: "yesterday", trend: "By hour" },
  { value: "week", label: "Week", compare: "last week", trend: "Last 7 days" },
  { value: "month", label: "Month", compare: "last month", trend: "Last 30 days" },
];

const revenueConfig = { revenue: { label: "Revenue", color: "#f97316" } } satisfies ChartConfig;
const ordersConfig = { orders: { label: "Orders", color: "#8b5cf6" } } satisfies ChartConfig;

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

// Axis labels: "13:00" -> "1pm" (today), "Mon, 01 Jan" -> "Mon" (week) or "01" (month).
function axisLabel(value: string, range: Range) {
  if (value.includes(":")) {
    const h = parseInt(value, 10);
    return `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;
  }
  return range === "month" ? value.split(" ")[1] ?? value : value.slice(0, 3);
}

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function AnalyticsClient() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const [range, setRange] = useState<Range>("today");

  const analytics = useQuery(api.functions.analytics.getAnalytics, { restaurantId, range }) as
    | AnalyticsData
    | undefined;
  const restaurant = useQuery(api.functions.restaurants.get, { id: restaurantId });

  if (!analytics) {
    return <AnalyticsLoading />;
  }

  const current = RANGES.find((r) => r.value === range)!;
  const name = restaurant?.name ?? "Your café";
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  const now = new Date();
  const base = `/manage/${restaurantId}`;
  const topRevenue = analytics.topSellingItems[0]?.revenue ?? 0;
  const busiest = analytics.peakHours[0]?.count ?? 0;
  const status = analytics.orderStatusCount;
  const theme = getRestaurantTheme(restaurant?.themeColor);

  return (
    <div className="flex flex-col gap-5 pb-20 md:pb-0">
      <div className="flex items-center gap-3">
        <BackButton href={`${base}/dashboard`} label="Home" />
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Analytics</h1>
      </div>

      {/* Café header: logo, name, range, revenue */}
      <section
        className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg sm:p-6"
        style={{ backgroundColor: theme.hex }}
      >
        <ChefHat className="absolute -right-6 -bottom-8 h-40 w-40 text-white/10" aria-hidden />
        <div className="relative flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-md ring-4 ring-white/30">
            {restaurant?.logoUrl ? (
              <Image
                src={restaurant.logoUrl}
                alt={`${name} logo`}
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xl font-extrabold" style={{ color: theme.hex }} aria-hidden>
                {initials}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-white/85">
              {greeting(now.getHours())} · {format(now, "EEE, d MMM")}
            </p>
            <h2 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{name}</h2>
          </div>
        </div>

        <div role="tablist" aria-label="Period" className="relative mt-5 inline-flex rounded-full bg-white/20 p-1">
          {RANGES.map((r) => (
            <button
              key={r.value}
              role="tab"
              aria-selected={range === r.value}
              onClick={() => setRange(r.value)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
                range === r.value ? "bg-white shadow-sm" : "text-white/90 hover:text-white"
              )}
              style={range === r.value ? { color: theme.hex } : undefined}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="relative mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-white/85">Revenue · {current.label.toLowerCase()}</p>
            <p className="text-4xl font-extrabold tracking-tight">{formatCurrency(analytics.totalRevenue)}</p>
          </div>
          <TrendChip value={analytics.revenueChange} compare={current.compare} onColor />
        </div>
      </section>

      {/* Live order flow */}
      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Orders right now</h2>
        <div className="grid grid-cols-3 gap-3">
          <LiveTile href={`${base}/orders`} icon={Clock} label="Pending" value={status.pending} tone="red" />
          <LiveTile href={`${base}/kitchen`} icon={ChefHat} label="Preparing" value={status.preparing} tone="orange" />
          <LiveTile href={`${base}/orders`} icon={ConciergeBell} label="Ready" value={status.ready} tone="green" />
        </div>
      </section>

      {/* Key numbers */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={Package}
          tile="bg-orange-500"
          label="Orders"
          value={String(analytics.totalOrders)}
          change={analytics.ordersChange}
          compare={current.compare}
        />
        <StatCard
          icon={TrendingUp}
          tile="bg-violet-500"
          label="Avg order value"
          value={formatCurrency(analytics.averageOrderValue)}
          change={analytics.averageOrderValueChange}
          compare={current.compare}
        />
        <StatCard icon={ConciergeBell} tile="bg-emerald-600" label="Served" value={String(status.served)} note="Waiting to be completed" />
        <StatCard icon={CheckCircle2} tile="bg-sky-500" label="Completed" value={String(status.completed)} note="Ready for billing" />
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
        <Panel className="lg:col-span-4" title="Revenue" subtitle={current.trend}>
          <ChartContainer config={revenueConfig} className="min-h-[200px] w-full">
            <AreaChart accessibilityLayer data={analytics.revenueTrend} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
                tickFormatter={(v: string) => axisLabel(v, range)}
              />
              <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
              <Area
                dataKey="revenue"
                type="monotone"
                fill="var(--color-revenue)"
                fillOpacity={0.15}
                stroke="var(--color-revenue)"
                strokeWidth={2.5}
              />
            </AreaChart>
          </ChartContainer>
        </Panel>

        <Panel className="lg:col-span-3" title="Orders" subtitle={current.trend}>
          <ChartContainer config={ordersConfig} className="min-h-[200px] w-full">
            <BarChart accessibilityLayer data={analytics.revenueTrend}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
                tickFormatter={(v: string) => axisLabel(v, range)}
              />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
              <Bar dataKey="orders" fill="var(--color-orders)" radius={6} />
            </BarChart>
          </ChartContainer>
        </Panel>

        <Panel className="lg:col-span-4" title="Top sellers" subtitle={current.label} icon={Trophy}>
          <div className="space-y-4">
            {analytics.topSellingItems.slice(0, 5).map((item, index) => (
              <div key={item.name} className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      index === 0
                        ? "bg-orange-500 text-white"
                        : "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300"
                    )}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.quantity} sold</p>
                  </div>
                  <span className="text-sm font-semibold">{formatCurrency(item.revenue)}</span>
                </div>
                <div className="ml-10 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-orange-500"
                    style={{ width: `${topRevenue ? (item.revenue / topRevenue) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
            {analytics.topSellingItems.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No sales yet for this period.</p>
            )}
          </div>
        </Panel>

        <Panel className="lg:col-span-3" title="Peak hours" subtitle="Busiest times" icon={Flame}>
          <div className="space-y-3">
            {analytics.peakHours.slice(0, 5).map((h) => (
              <div key={h.hour} className="flex items-center gap-3">
                <span className="w-16 shrink-0 text-sm font-medium">{h.hour}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                  <div
                    className={cn("h-full rounded-full", h.rank === 1 ? "bg-pink-500" : "bg-pink-300 dark:bg-pink-500/50")}
                    style={{ width: `${busiest ? (h.count / busiest) * 100 : 0}%` }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right text-xs text-muted-foreground">
                  {h.count} {h.count === 1 ? "order" : "orders"}
                </span>
              </div>
            ))}
            {analytics.peakHours.length === 0 && (
              <p className="py-4 text-center text-sm text-muted-foreground">No orders yet for this period.</p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function TrendChip({ value, compare, onColor }: { value: number; compare?: string; onColor?: boolean }) {
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  // Whole numbers once the change is large: "-100%" rather than "-100.0%".
  const pct = Math.abs(value) >= 10 ? value.toFixed(0) : value.toFixed(1);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        onColor
          ? "bg-white text-orange-600"
          : up
            ? "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400"
            : "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400"
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {up ? "+" : ""}
      {pct}%{compare ? ` vs ${compare}` : ""}
    </span>
  );
}

const LIVE_TONES = {
  red: { tile: "bg-red-500", text: "text-red-600 dark:text-red-400" },
  orange: { tile: "bg-orange-500", text: "text-orange-600 dark:text-orange-400" },
  green: { tile: "bg-green-500", text: "text-green-600 dark:text-green-400" },
} as const;

function LiveTile({
  href,
  icon: Icon,
  label,
  value,
  tone,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value: number;
  tone: keyof typeof LIVE_TONES;
}) {
  const t = LIVE_TONES[tone];
  return (
    <Link
      href={href}
      className="flex flex-col gap-2 rounded-2xl border border-gray-100 bg-white/70 p-3 shadow-sm backdrop-blur-md transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-white/5"
    >
      <span className={cn("flex h-8 w-8 items-center justify-center rounded-xl text-white", t.tile)}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <span className={cn("text-2xl font-bold", value > 0 ? t.text : "text-gray-400 dark:text-gray-500")}>{value}</span>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
    </Link>
  );
}

function StatCard({
  icon: Icon,
  tile,
  label,
  value,
  change,
  compare,
  note,
}: {
  icon: LucideIcon;
  tile: string;
  label: string;
  value: string;
  change?: number;
  compare?: string;
  note?: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white/70 p-4 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</span>
        <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg text-white shadow-sm", tile)}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <p className="truncate text-xl font-bold sm:text-2xl">{value}</p>
      {change !== undefined && compare ? (
        <span className="flex flex-wrap items-center gap-1.5">
          <TrendChip value={change} />
          <span className="text-xs text-muted-foreground">vs {compare}</span>
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">{note}</span>
      )}
    </div>
  );
}

function Panel({
  title,
  subtitle,
  icon: Icon,
  className,
  children,
}: {
  title: string;
  subtitle: string;
  icon?: LucideIcon;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-gray-100 bg-white/70 p-4 shadow-sm backdrop-blur-md sm:p-5 dark:border-white/10 dark:bg-white/5",
        className
      )}
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
        {Icon && <Icon className="h-5 w-5 text-orange-500" aria-hidden />}
      </div>
      {children}
    </section>
  );
}

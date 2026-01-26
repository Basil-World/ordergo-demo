"use client";

import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { useParams } from "next/navigation";
import { Id } from "@/../convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { IndianRupee, TrendingUp, TrendingDown, Clock, Package, Users } from "lucide-react";
import { useState } from "react";
import AnalyticsLoading from "./loading";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
} from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

type AnalyticsData = {
  totalRevenue: number;
  revenueChange: number;
  totalOrders: number;
  ordersChange: number;
  averageOrderValue: number;
  averageOrderValueChange: number;
  pendingOrders: number;
  inProgressOrders: number;
  orderStatusCount: {
    pending: number;
    preparing: number;
    ready: number;
    served: number;
    completed: number;
  };
  revenueTrend: { date: string; revenue: number; orders: number }[];
  topSellingItems: {
    name: string;
    quantity: number;
    revenue: number;
  }[];
  peakHours: {
    hour: string;
    count: number;
    rank: number;
  }[];
};

export default function AnalyticsClient() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const [range, setRange] = useState<"today" | "week" | "month">("today");

  const analytics = useQuery(api.functions.analytics.getAnalytics, {
    restaurantId,
    range,
  }) as AnalyticsData;

  if (!analytics) {
    return <AnalyticsLoading />;
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const chartConfig = {
    revenue: {
      label: "Revenue",
      color: "#f97316", // Orange-500
    },
    orders: {
      label: "Orders",
      color: "#8b5cf6", // Violet-500
    },
  } satisfies ChartConfig;

  const MetricCard = ({
    title,
    value,
    change,
    icon: Icon,
  }: {
    title: string;
    value: string | number;
    change?: number;
    icon: any;
  }) => (
    <div className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{title}</span>
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
          <Icon className="h-3.5 w-3.5 text-white" />
        </div>
      </div>
      <div className="text-xl font-bold text-gray-900 dark:text-white">{value}</div>
      {change !== undefined && (
        <div className="flex items-center text-[10px] sm:text-xs mt-1">
          {change > 0 ? (
            <TrendingUp className="mr-1 h-3 w-3 text-green-500" />
          ) : (
            <TrendingDown className="mr-1 h-3 w-3 text-red-500" />
          )}
          <span className={change > 0 ? "text-green-500" : "text-red-500"}>
            {Math.abs(change).toFixed(1)}%
          </span>
          <span className="ml-1 text-gray-500 dark:text-gray-400 hidden sm:inline">from last {range === "today" ? "day" : range}</span>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-2 md:pt-6">
      <div className="flex flex-col md:flex-row items-center justify-between space-y-2 md:space-y-0 text-center md:text-left">
        <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">
          Dashboard
        </h2>
        <div className="flex items-center gap-2 bg-white/50 p-1 rounded-full border border-gray-200 dark:border-white/10 dark:bg-white/5 backdrop-blur-md">
          <Button
            variant={range === "today" ? "default" : "ghost"}
            size="sm"
            onClick={() => setRange("today")}
            className={range === "today" ? "rounded-full bg-black text-white dark:bg-white dark:text-black" : "rounded-full hover:bg-transparent"}
          >
            Today
          </Button>
          <Button
            variant={range === "week" ? "default" : "ghost"}
            size="sm"
            onClick={() => setRange("week")}
            className={range === "week" ? "rounded-full bg-black text-white dark:bg-white dark:text-black" : "rounded-full hover:bg-transparent"}
          >
            Week
          </Button>
          <Button
            variant={range === "month" ? "default" : "ghost"}
            size="sm"
            onClick={() => setRange("month")}
            className={range === "month" ? "rounded-full bg-black text-white dark:bg-white dark:text-black" : "rounded-full hover:bg-transparent"}
          >
            Month
          </Button>
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Revenue"
          value={formatCurrency(analytics.totalRevenue)}
          change={analytics.revenueChange}
          icon={IndianRupee}
        />
        <MetricCard
          title="Orders"
          value={analytics.totalOrders.toString()}
          change={analytics.ordersChange}
          icon={Package}
        />
      </div>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-7">
        <Card className="col-span-1 lg:col-span-7">
          <CardHeader>
            <CardTitle>Performance Trend</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <ChartContainer config={chartConfig} className="min-h-[200px] w-full">
              <AreaChart
                accessibilityLayer
                data={analytics.revenueTrend}
                margin={{
                  left: 12,
                  right: 12,
                }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(value) => value.slice(0, 3)}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                <Area
                  dataKey="revenue"
                  type="monotone"
                  fill="var(--color-revenue)"
                  fillOpacity={0.4}
                  stroke="var(--color-revenue)"
                  stackId="a"
                />
                <Area
                  dataKey="orders"
                  type="monotone"
                  fill="var(--color-orders)"
                  fillOpacity={0.4}
                  stroke="var(--color-orders)"
                  stackId="b"
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 grid-cols-2">
        {/* Top Selling Items - Compact & Modal */}
        <Dialog>
          <DialogTrigger asChild>
            <div className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-95">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Top Items</span>
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Package className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                </div>
              </div>
              <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                {analytics.topSellingItems[0]?.name || "No data"}
              </div>
              <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                View Details
              </div>
            </div>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Top Selling Items</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              {analytics.topSellingItems.map((item, index) => (
                <div key={index} className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-3 last:border-0">
                  <div className="flex items-center space-x-4">
                    <div className="w-8 h-8 bg-muted rounded flex items-center justify-center text-sm font-medium">
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.quantity} sold</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">{formatCurrency(item.revenue)}</p>
                  </div>
                </div>
              ))}
              {analytics.topSellingItems.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">No sales data available yet.</p>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Peak Hours - Compact & Modal */}
        <Dialog>
          <DialogTrigger asChild>
            <div className="bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-95">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Peak Hours</span>
                <div className="w-8 h-8 rounded-lg bg-pink-100 dark:bg-pink-900/30 flex items-center justify-center">
                  <Clock className="h-3.5 w-3.5 text-pink-600 dark:text-pink-400" />
                </div>
              </div>
              <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                {analytics.peakHours[0]?.hour || "No data"}
              </div>
              <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                View Details
              </div>
            </div>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Peak Hours</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              {analytics.peakHours.map((hour, index) => (
                <div key={index} className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-3 last:border-0">
                  <div className="flex items-center space-x-3">
                    <Badge variant={hour.rank === 1 ? "default" : "secondary"}>#{hour.rank}</Badge>
                    <span className="text-sm font-medium">{hour.hour}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm">{hour.count} orders</span>
                    {hour.rank === 1 && (
                      <Badge variant="outline" className="text-xs">Busiest</Badge>
                    )}
                  </div>
                </div>
              ))}
              {analytics.peakHours.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">No data available yet.</p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

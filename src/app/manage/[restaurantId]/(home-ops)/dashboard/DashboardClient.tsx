"use client";

import { useQuery } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { IndianRupee, ShoppingBag, Users, Activity, TrendingUp } from "lucide-react";
import DashboardLoading from "./loading";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export default function DashboardClient() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  // Single consolidated query instead of two separate calls
  const dashboardData = useQuery(api.functions.pages.getDashboardData, {
    restaurantId,
  });

  if (!dashboardData) {
    return <DashboardLoading />;
  }

  const { today, week } = dashboardData;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const revenueChartConfig = {
    revenue: {
      label: "Revenue",
      color: "#f97316",
    },
  } satisfies ChartConfig;

  const ordersChartConfig = {
    orders: {
      label: "Orders",
      color: "#f97316",
    },
  } satisfies ChartConfig;

  // Transform data for daily orders chart
  const dailyOrdersData = week.revenueTrend.map((day) => ({
    date: day.date,
    orders: today.averageOrderValue > 0
      ? Math.ceil(day.revenue / today.averageOrderValue)
      : 0,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="hidden md:block">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your restaurant's performance.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="relative overflow-hidden border-orange-500/15 bg-orange-500/5 hover:border-orange-500/25">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Orders</CardTitle>
            <ShoppingBag className="h-4 w-4 text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{today.totalOrders}</div>
            <p className="text-xs text-muted-foreground">
              {today.ordersChange >= 0 ? "+" : ""}{today.ordersChange.toFixed(1)}% from yesterday
            </p>
          </CardContent>
        </Card>
        <Card className="relative overflow-hidden border-orange-500/15 bg-orange-500/5 hover:border-orange-500/25">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Revenue</CardTitle>
            <IndianRupee className="h-4 w-4 text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(today.totalRevenue)}</div>
            <p className="text-xs text-muted-foreground">
              {today.revenueChange >= 0 ? "+" : ""}{today.revenueChange.toFixed(1)}% from yesterday
            </p>
          </CardContent>
        </Card>
        <Card className="relative overflow-hidden border-orange-500/15 bg-orange-500/5 hover:border-orange-500/25">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Order Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(today.averageOrderValue)}</div>
            <p className="text-xs text-muted-foreground">
              {today.averageOrderValueChange > 0 ? '+' : ''}{today.averageOrderValueChange.toFixed(1)}% from yesterday
            </p>
          </CardContent>
        </Card>
        <Card className="relative overflow-hidden border-orange-500/15 bg-orange-500/5 hover:border-orange-500/25">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
            <Activity className="h-4 w-4 text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{today.pendingOrders}</div>
            <p className="text-xs text-muted-foreground">
              {today.inProgressOrders} in progress
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-7">
        <Card className="col-span-1 lg:col-span-4">
          <CardHeader>
            <CardTitle>Weekly Revenue</CardTitle>
            <CardDescription>Revenue trend for the last 7 days</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <ChartContainer config={revenueChartConfig} className="min-h-[200px] w-full">
              <AreaChart
                accessibilityLayer
                data={week.revenueTrend}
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
                  tickFormatter={(value) => value.slice(5)} // Show MM-DD
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="line" />}
                />
                <Area
                  dataKey="revenue"
                  type="natural"
                  fill="var(--color-revenue)"
                  fillOpacity={0.4}
                  stroke="var(--color-revenue)"
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="col-span-1 lg:col-span-3">
          <CardHeader>
            <CardTitle>Top Selling Items</CardTitle>
            <CardDescription>Most popular items this week</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {week.topSellingItems.slice(0, 5).map((item, index) => (
                <div key={index} className="flex items-center">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs mr-4">
                    {index + 1}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium leading-none">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity} sold
                    </p>
                  </div>
                  <div className="font-medium text-sm">{formatCurrency(item.revenue)}</div>
                </div>
              ))}
              {week.topSellingItems.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">No sales data available yet.</p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="col-span-1 lg:col-span-7">
          <CardHeader>
            <CardTitle>Daily Orders</CardTitle>
            <CardDescription>Number of orders per day</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={ordersChartConfig} className="h-[160px] w-full">
              <BarChart
                accessibilityLayer
                data={dailyOrdersData}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  tickMargin={10}
                  axisLine={false}
                  tickFormatter={(value) => value.slice(5)}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel />}
                />
                <Bar dataKey="orders" fill="var(--color-orders)" radius={8} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

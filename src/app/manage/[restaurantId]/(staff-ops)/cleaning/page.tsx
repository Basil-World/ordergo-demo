"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Brush, Check, Clock, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CleaningFilter = "needs_cleaning" | "all";

export default function CleaningPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  const tables = useQuery(api.functions.tables.list, { restaurantId });
  const setCleaningStatus = useMutation(api.functions.tables.setCleaningStatus);
  const [filter, setFilter] = useState<CleaningFilter>("needs_cleaning");

  const activeTables = (tables ?? [])
    .filter((t) => t.status === "active")
    .sort((a, b) => a.number - b.number);
  const dirtyCount = activeTables.filter((t) => t.cleaningStatus === "needs_cleaning").length;
  const visible = filter === "all" ? activeTables : activeTables.filter((t) => t.cleaningStatus === "needs_cleaning");

  const update = async (tableId: Id<"tables">, cleaningStatus: "clean" | "needs_cleaning") => {
    try {
      await setCleaningStatus({ restaurantId, tableId, cleaningStatus });
      toast.success(cleaningStatus === "clean" ? "Table marked clean" : "Table flagged for cleaning");
    } catch (e: any) {
      toast.error(e?.message || "Failed to update table");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center">
            <Brush className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Cleaning</h1>
        </div>
        <span className="px-3 py-1 rounded-full text-sm font-medium bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400">
          {dirtyCount} to clean
        </span>
      </div>

      <div className="flex p-1.5 bg-white/80 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-full shadow-sm">
        {([
          { value: "needs_cleaning", label: `Needs cleaning (${dirtyCount})` },
          { value: "all", label: `All tables (${activeTables.length})` },
        ] as const).map((tab) => (
          <button
            key={tab.value}
            onClick={() => setFilter(tab.value)}
            className={cn(
              "flex-1 px-4 py-2 text-sm font-medium rounded-full transition-all text-center",
              filter === tab.value
                ? "bg-black dark:bg-white text-white dark:text-black shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {tables !== undefined && visible.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
          <div className="p-4 bg-gray-100 dark:bg-white/5 rounded-full">
            <Sparkles className="h-10 w-10 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-500 dark:text-gray-400">
            {filter === "needs_cleaning" ? "All tables are clean" : "No tables yet"}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map((table) => {
          const dirty = table.cleaningStatus === "needs_cleaning";
          return (
            <div
              key={table._id}
              className={cn(
                "bg-white/70 dark:bg-white/5 backdrop-blur-md border rounded-2xl p-4 shadow-sm space-y-4",
                dirty ? "border-amber-300 dark:border-amber-500/30" : "border-gray-100 dark:border-white/10"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{table.label}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Table {table.number}</p>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
                    dirty ? "bg-amber-500 text-white" : "bg-green-500 text-white"
                  )}
                >
                  {dirty ? <TriangleAlert className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                  {dirty ? "Needs cleaning" : "Clean"}
                </span>
              </div>

              {table.cleaningUpdatedAt && (
                <p className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                  <Clock className="h-3 w-3" />
                  {formatDistanceToNow(table.cleaningUpdatedAt, { addSuffix: true })}
                </p>
              )}

              {dirty ? (
                <Button
                  className="w-full rounded-full bg-green-500 hover:bg-green-600 text-white"
                  onClick={() => update(table._id, "clean")}
                >
                  <Check className="mr-2 h-4 w-4" />
                  Mark clean
                </Button>
              ) : (
                <Button
                  variant="outline"
                  className="w-full rounded-full"
                  onClick={() => update(table._id, "needs_cleaning")}
                >
                  <Brush className="mr-2 h-4 w-4" />
                  Flag for cleaning
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Broom, Check, Clock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CleaningFilter = "needs_cleaning" | "all";

// "just now", "15 min ago", "3 h ago", "2 d ago"
function timeAgo(ms: number) {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

// Current time, refreshed every 30 seconds so the times stay live.
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function CleaningPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;

  const tables = useQuery(api.functions.tables.list, { restaurantId });
  const setCleaningStatus = useMutation(api.functions.tables.setCleaningStatus);
  const [filter, setFilter] = useState<CleaningFilter>("needs_cleaning");
  const now = useNow();

  const isDirty = (t: { cleaningStatus?: string }) => t.cleaningStatus === "needs_cleaning";
  // Priority: tables waiting longest come first, so the table that most
  // recently finished is cleaned last. Clean tables follow in table order.
  const activeTables = (tables ?? [])
    .filter((t) => t.status === "active")
    .sort((a, b) => {
      if (isDirty(a) !== isDirty(b)) return isDirty(a) ? -1 : 1;
      if (isDirty(a)) return (a.cleaningUpdatedAt ?? 0) - (b.cleaningUpdatedAt ?? 0) || a.number - b.number;
      return a.number - b.number;
    });
  const dirtyCount = activeTables.filter(isDirty).length;
  const visible = filter === "all" ? activeTables : activeTables.filter(isDirty);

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
      {/* Desktop heading; on phones the shared staff heading shows "Cleaning" */}
      <div className="hidden md:flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400 flex items-center justify-center shadow-sm">
            <Broom className="h-5 w-5 text-yellow-950" aria-hidden />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Cleaning</h1>
        </div>
        <span className="px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400">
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

      {dirtyCount > 1 && filter === "needs_cleaning" && (
        <p className="-mt-2 px-1 text-xs text-muted-foreground">Longest waiting first</p>
      )}

      {visible.length > 0 && (
        <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-100 bg-white/70 shadow-sm backdrop-blur-md dark:divide-white/10 dark:border-white/10 dark:bg-white/5">
          {visible.map((table, index) => {
            const dirty = isDirty(table);
            // Dirty tables are sorted first, so their index is their priority.
            const priority = dirty ? index + 1 : null;
            return (
              <div
                key={table._id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {priority !== null ? (
                    <span
                      className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-yellow-400 px-2 text-xs font-bold text-yellow-950"
                      aria-label={`Priority ${priority}`}
                    >
                      {priority}
                    </span>
                  ) : (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-500/15 text-green-600 dark:text-green-400">
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  )}

                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900 dark:text-white">
                      {table.label}
                    </p>
                    <p className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span>Table {table.number}</span>
                      {dirty && table.cleaningUpdatedAt !== undefined && (
                        <span className="inline-flex items-center gap-1 font-medium text-yellow-600 dark:text-yellow-400">
                          <Clock className="h-3 w-3" aria-hidden />
                          {timeAgo(now - table.cleaningUpdatedAt)}
                        </span>
                      )}
                      {!dirty && (
                        <span className="font-medium text-green-600 dark:text-green-400">Clean</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {dirty ? (
                    <Button
                      size="sm"
                      className="rounded-full bg-green-500 px-3.5 text-white hover:bg-green-600"
                      onClick={() => update(table._id, "clean")}
                    >
                      <Check className="mr-1.5 h-3.5 w-3.5" />
                      Mark clean
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full px-3.5"
                      onClick={() => update(table._id, "needs_cleaning")}
                    >
                      <Broom className="mr-1.5 h-3.5 w-3.5" />
                      Flag
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

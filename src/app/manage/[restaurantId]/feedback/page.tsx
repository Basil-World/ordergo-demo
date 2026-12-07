"use client";

// Customer feedback: guests' star ratings and comments from the QR menu.
import { useQuery } from "convex/react";
import { useParams } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import { Loader2, MessageSquareText, Star } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { BackButton } from "@/components/back-button";
import { cn } from "@/lib/utils";

function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex", className)} aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn("h-4 w-4", n <= Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-gray-300 dark:text-gray-600")}
        />
      ))}
    </span>
  );
}

export default function FeedbackPage() {
  const params = useParams();
  const restaurantId = params.restaurantId as Id<"restaurants">;
  const data = useQuery(api.functions.feedback.summary, { restaurantId });

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-28">
      <div className="flex items-center gap-3">
        <BackButton href={`/manage/${restaurantId}/settings`} />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Customer feedback</h1>
          <p className="text-sm text-muted-foreground">Ratings guests leave from the QR menu.</p>
        </div>
      </div>

      {data === undefined ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : data.count === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed p-10 text-center">
          <MessageSquareText className="h-8 w-8 text-muted-foreground" />
          <p className="font-medium">No ratings yet</p>
          <p className="max-w-xs text-sm text-muted-foreground">
            Guests can rate their meal once it is served, or any time from the bell button on the menu.
          </p>
        </div>
      ) : (
        <>
          <section className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="flex flex-col items-center gap-1 sm:px-6">
              <p className="text-5xl font-bold tabular-nums">{data.average.toFixed(1)}</p>
              <Stars rating={data.average} />
              <p className="text-xs text-muted-foreground">
                {data.count} rating{data.count === 1 ? "" : "s"}
                {data.count >= 300 ? " (latest 300)" : ""}
              </p>
            </div>
            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((n) => {
                const count = data.stars[n - 1];
                const pct = data.count ? (count / data.count) * 100 : 0;
                return (
                  <div key={n} className="flex items-center gap-2 text-sm">
                    <span className="w-3 text-right tabular-nums text-muted-foreground">{n}</span>
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right tabular-nums text-muted-foreground">{count}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Latest</h2>
            {data.latest.map((f) => (
              <article key={f._id} className="rounded-2xl border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Stars rating={f.rating} />
                  <time
                    dateTime={new Date(f.createdAt).toISOString()}
                    title={format(f.createdAt, "d MMM yyyy, h:mm a")}
                    className="text-xs text-muted-foreground"
                  >
                    {formatDistanceToNow(f.createdAt, { addSuffix: true })}
                  </time>
                </div>
                {f.comment && <p className="mt-2 text-sm">{f.comment}</p>}
                <p className="mt-2 text-xs text-muted-foreground">
                  {[f.customerName, f.tableLabel, f.orderNumber !== undefined ? `Order ${f.orderNumber}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

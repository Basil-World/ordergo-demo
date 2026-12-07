"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { CheckCircle2, Hand, Loader2, Receipt, Star } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import { BottomSheet } from "./shared";

const errorText = (e: unknown, fallback: string) =>
  e instanceof ConvexError && typeof e.data === "string" ? e.data : fallback;

const RATING_WORDS = ["", "Poor", "Could be better", "Good", "Great", "Loved it!"];

// Five tappable stars plus an optional comment. Used after an order and from
// the menu's "Need help?" sheet.
export function FeedbackForm({
  restaurantId,
  tableId,
  orderId,
  initialRating = 0,
  onDone,
  tone = "dark",
}: {
  restaurantId: Id<"restaurants">;
  tableId: Id<"tables">;
  orderId?: Id<"orders">;
  initialRating?: number;
  onDone?: () => void;
  tone?: "dark" | "light";
}) {
  const submit = useMutation(api.functions.feedback.submit);
  const [rating, setRating] = useState(initialRating);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const light = tone === "light";

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-2 py-4 text-center">
        <CheckCircle2 className="h-8 w-8 text-green-500" />
        <p className="font-semibold">Thanks for your feedback!</p>
        <p className={cn("text-xs", light ? "text-neutral-500" : "text-neutral-500")}>
          It helps the cafe get better.
        </p>
      </div>
    );
  }

  const send = async () => {
    if (rating < 1) return toast.error("Tap the stars to rate");
    setBusy(true);
    try {
      await submit({ restaurantId, tableId, orderId, rating, comment: comment.trim() || undefined });
      setSent(true);
      onDone?.();
    } catch (e) {
      toast.error(errorText(e, "Couldn't send your feedback"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex gap-1.5" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n === 1 ? "" : "s"}`}
              onClick={() => setRating(n)}
              className="p-1 transition-transform active:scale-90"
            >
              <Star
                className={cn(
                  "h-8 w-8",
                  n <= rating ? "fill-amber-400 text-amber-600" : light ? "text-neutral-600" : "text-neutral-600"
                )}
              />
            </button>
          ))}
        </div>
        <p className={cn("h-4 text-xs font-medium", light ? "text-neutral-500" : "text-neutral-500")}>
          {RATING_WORDS[rating]}
        </p>
      </div>
      {rating > 0 && (
        <>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell us more (optional)"
            maxLength={500}
            rows={2}
            className={cn(
              "w-full resize-none rounded-2xl border px-4 py-3 text-sm outline-none focus:border-orange-500",
              light
                ? "border-neutral-200 bg-neutral-50 text-neutral-900 placeholder:text-neutral-500"
                : "border-neutral-200 bg-neutral-100 text-neutral-900 placeholder:text-neutral-500"
            )}
          />
          <button
            type="button"
            onClick={send}
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-orange-500 text-sm font-semibold text-white disabled:opacity-70"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Send feedback
          </button>
        </>
      )}
    </div>
  );
}

// Header button + sheet: call a waiter, ask for the bill, rate the visit.
export function GuestServiceButton({
  restaurantId,
  tableId,
  serviceCalls,
  feedback,
  className,
}: {
  restaurantId: Id<"restaurants">;
  tableId: Id<"tables">;
  serviceCalls: boolean;
  feedback: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(false);
  const status = useQuery(api.functions.service.tableStatus, serviceCalls ? { tableId } : "skip");
  const request = useMutation(api.functions.service.request);
  const [busy, setBusy] = useState<"waiter" | "bill" | null>(null);

  if (!serviceCalls && !feedback) return null;
  const waiting = !!status?.waiter || !!status?.bill;

  const ask = async (kind: "waiter" | "bill") => {
    setBusy(kind);
    try {
      await request({ restaurantId, tableId, kind });
      toast.success(kind === "waiter" ? "A waiter is on the way" : "Your bill is on the way");
    } catch (e) {
      toast.error(errorText(e, "Couldn't reach the staff. Please wave to a waiter."));
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    setOpen(false);
    setRating(false);
  };

  const actions = [
    {
      kind: "waiter" as const,
      label: "Call waiter",
      pending: "Waiter notified",
      icon: Hand,
      active: !!status?.waiter,
    },
    { kind: "bill" as const, label: "Ask for bill", pending: "Bill requested", icon: Receipt, active: !!status?.bill },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={serviceCalls ? "Call waiter or ask for bill" : "Rate your visit"}
        className={cn(
          "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 text-neutral-900",
          className
        )}
      >
        {serviceCalls ? <Hand className="h-4 w-4" /> : <Star className="h-4 w-4" />}
        {waiting && (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white" />
        )}
      </button>

      <BottomSheet
        open={open}
        onClose={close}
        title={
          <div>
            <h2 className="text-lg font-semibold">{rating ? "Rate your visit" : "Need anything?"}</h2>
            {!rating && serviceCalls && (
              <p className="text-xs text-neutral-500">Staff will see this on their screen right away.</p>
            )}
          </div>
        }
      >
        {rating ? (
          <FeedbackForm restaurantId={restaurantId} tableId={tableId} />
        ) : (
          <div className="space-y-3">
            {serviceCalls && (
              <div className="grid grid-cols-2 gap-3">
                {actions.map((a) => (
                  <button
                    key={a.kind}
                    type="button"
                    disabled={busy !== null || a.active}
                    onClick={() => ask(a.kind)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-3xl border px-3 py-5 text-sm font-semibold transition-colors disabled:cursor-default",
                      a.active ? "border-green-500/40 bg-green-500/10 text-green-700" : "border-neutral-200 bg-neutral-100 text-neutral-900 active:bg-neutral-200/70"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-full",
                        a.active ? "bg-green-500/20" : "bg-orange-500 text-white"
                      )}
                    >
                      {busy === a.kind ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : a.active ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : (
                        <a.icon className="h-5 w-5" />
                      )}
                    </span>
                    {a.active ? a.pending : a.label}
                  </button>
                ))}
              </div>
            )}
            {feedback && (
              <button
                type="button"
                onClick={() => setRating(true)}
                className="flex w-full items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-100 px-4 py-3.5 text-left text-sm font-medium"
              >
                <Star className="h-5 w-5 text-amber-600" />
                Rate your visit
              </button>
            )}
          </div>
        )}
      </BottomSheet>
    </>
  );
}

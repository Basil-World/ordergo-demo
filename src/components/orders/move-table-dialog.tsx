"use client";

// Change or merge tables at the guest's request: every open order (and any
// waiter/bill call) on one table moves to another. If the other table has
// open orders too, the two are merged and billed together.
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowRight, Loader2, Merge } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import { Id } from "@/../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { convexErrorText } from "@/lib/convex-error";
import { cn } from "@/lib/utils";

const money = (n: number) => `₹${n}`;

export function MoveTableDialog({
  restaurantId,
  open,
  onOpenChange,
  initialFromTableId,
}: {
  restaurantId: Id<"restaurants">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFromTableId?: Id<"tables">;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-md flex-col gap-4 overflow-hidden">
        {open && (
          <MoveForm restaurantId={restaurantId} initialFromTableId={initialFromTableId} onDone={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function MoveForm({
  restaurantId,
  initialFromTableId,
  onDone,
}: {
  restaurantId: Id<"restaurants">;
  initialFromTableId?: Id<"tables">;
  onDone: () => void;
}) {
  const tables = useQuery(api.functions.orders.tablesWithOpenOrders, { restaurantId });
  const moveTable = useMutation(api.functions.orders.moveTable);
  const [from, setFrom] = useState<Id<"tables"> | undefined>(initialFromTableId);
  const [to, setTo] = useState<Id<"tables"> | undefined>();
  const [saving, setSaving] = useState(false);

  const busy = (tables ?? []).filter((t) => t.openOrders > 0);
  const targets = (tables ?? []).filter((t) => t.active && t._id !== from);
  const fromTable = tables?.find((t) => t._id === from);
  const toTable = tables?.find((t) => t._id === to);
  const merging = !!toTable && toTable.openOrders > 0;

  const submit = async () => {
    if (!from || !to) return;
    setSaving(true);
    try {
      const { moved, merged } = await moveTable({ restaurantId, fromTableId: from, toTableId: to });
      toast.success(
        merged
          ? `${fromTable?.label} merged into ${toTable?.label}`
          : `${moved} order${moved === 1 ? "" : "s"} moved to ${toTable?.label}`
      );
      onDone();
    } catch (e) {
      toast.error(convexErrorText(e, "Couldn't move the table"));
    } finally {
      setSaving(false);
    }
  };

  const chip = (active: boolean) =>
    cn(
      "rounded-xl border px-3 py-2 text-left text-sm transition-colors",
      active
        ? "border-orange-500 bg-orange-500 text-white"
        : "border-gray-200 bg-white hover:border-orange-300 dark:border-white/10 dark:bg-white/5"
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle>Change or merge table</DialogTitle>
        <DialogDescription>
          Moves the open orders to another table. Pick a table that already has orders to merge the two bills.
        </DialogDescription>
      </DialogHeader>

      {tables === undefined ? (
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">From</p>
            {busy.length === 0 ? (
              <p className="text-sm text-muted-foreground">No table has open orders right now.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {busy.map((t) => (
                  <button
                    key={t._id}
                    type="button"
                    className={chip(from === t._id)}
                    onClick={() => {
                      setFrom(t._id);
                      if (to === t._id) setTo(undefined);
                    }}
                  >
                    <span className="block font-semibold">{t.label}</span>
                    <span className="text-[11px] opacity-80">
                      {t.openOrders} order{t.openOrders === 1 ? "" : "s"} · {money(t.openAmount)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {from && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">To</p>
              {targets.length === 0 && (
                <p className="text-sm text-muted-foreground">No other table is switched on. Add one in Tables.</p>
              )}
              <div className="grid grid-cols-3 gap-2 empty:hidden">
                {targets.map((t) => (
                  <button key={t._id} type="button" className={chip(to === t._id)} onClick={() => setTo(t._id)}>
                    <span className="block font-semibold">{t.label}</span>
                    <span className="text-[11px] opacity-80">{t.openOrders > 0 ? `Merge · ${money(t.openAmount)}` : "Free"}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {fromTable && toTable && (
        <p className="flex items-center justify-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm">
          {fromTable.label}
          {merging ? <Merge className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
          {toTable.label}
          <span className="text-muted-foreground">· {merging ? "one bill" : "change table"}</span>
        </p>
      )}

      <Button
        className="h-11 w-full rounded-full bg-orange-500 text-white hover:bg-orange-600"
        disabled={!from || !to || saving}
        onClick={submit}
      >
        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {merging ? "Merge tables" : "Move orders"}
      </Button>
    </>
  );
}

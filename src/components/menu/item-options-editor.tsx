"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_OPTIONS } from "@/../convex/lib/itemOptions";

// One row of the editor; price kept as typed until saving.
export type OptionRow = { name: string; price: string };

export const optionRowsOf = (list?: { name: string; price: number }[]): OptionRow[] =>
  (list ?? []).map((o) => ({ name: o.name, price: String(o.price) }));

// Rows to send to Convex: blank rows dropped. Returns an error for the form.
export function optionsFromRows(
  rows: OptionRow[],
  what: string
): { options: { name: string; price: number }[]; error?: string } {
  const options: { name: string; price: number }[] = [];
  for (const row of rows) {
    const name = row.name.trim();
    if (!name && !row.price.trim()) continue;
    if (!name) return { options, error: `Give every ${what} a name` };
    const price = Number(row.price || 0);
    if (!Number.isFinite(price) || price < 0) return { options, error: `Enter a price of 0 or more for "${name}"` };
    options.push({ name, price });
  }
  return { options };
}

function OptionList({
  title,
  hint,
  rows,
  onChange,
  namePlaceholder,
  pricePlaceholder,
  addLabel,
  currencySymbol,
  firstAdd = 1,
}: {
  // Rows the first "add" creates (variants come at least in twos).
  firstAdd?: number;
  title: string;
  hint: string;
  rows: OptionRow[];
  onChange: (rows: OptionRow[]) => void;
  namePlaceholder: string;
  pricePlaceholder: string;
  addLabel: string;
  currencySymbol: string;
}) {
  const update = (index: number, patch: Partial<OptionRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-2.5 p-4">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      {rows.map((row, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            value={row.name}
            onChange={(e) => update(index, { name: e.target.value })}
            placeholder={namePlaceholder}
            aria-label={`${title} name`}
            maxLength={40}
            className="h-9 flex-1"
          />
          <div className="relative w-28 shrink-0">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {currencySymbol}
            </span>
            <Input
              value={row.price}
              onChange={(e) => update(index, { price: e.target.value })}
              placeholder={pricePlaceholder}
              aria-label={`${title} price`}
              inputMode="decimal"
              className="h-9 pl-7 tabular-nums"
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0 text-muted-foreground"
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
            aria-label={`Remove ${row.name || title.toLowerCase()}`}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      {rows.length < MAX_OPTIONS && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() =>
            onChange([
              ...rows,
              ...Array.from({ length: rows.length === 0 ? firstAdd : 1 }, () => ({ name: "", price: "" })),
            ])
          }
        >
          <Plus className="h-3.5 w-3.5" />
          {addLabel}
        </Button>
      )}
    </div>
  );
}

// Variants (Half/Full, sizes) and add-ons (extra cheese) for the Edit Item
// dialog.
export function ItemOptionsEditor({
  variants,
  addons,
  onVariantsChange,
  onAddonsChange,
  currencySymbol = "₹",
}: {
  variants: OptionRow[];
  addons: OptionRow[];
  onVariantsChange: (rows: OptionRow[]) => void;
  onAddonsChange: (rows: OptionRow[]) => void;
  currencySymbol?: string;
}) {
  return (
    <section className="space-y-2">
      <Label>Variants & add-ons</Label>
      <div className="divide-y rounded-lg border">
        <OptionList
          title="Variants"
          hint={
            variants.length > 0
              ? "Guests pick one. Its price replaces the item price."
              : "Like Half / Full or Small / Large. Guests pick one."
          }
          rows={variants}
          onChange={onVariantsChange}
          namePlaceholder="Half"
          pricePlaceholder="Price"
          addLabel={variants.length === 0 ? "Add variants" : "Add variant"}
          firstAdd={2}
          currencySymbol={currencySymbol}
        />
        <OptionList
          title="Add-ons"
          hint="Optional extras guests can add, like extra cheese."
          rows={addons}
          onChange={onAddonsChange}
          namePlaceholder="Extra cheese"
          pricePlaceholder="+ Price"
          addLabel="Add add-on"
          currencySymbol={currencySymbol}
        />
      </div>
    </section>
  );
}

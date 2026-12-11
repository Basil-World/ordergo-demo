"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Check, IndianRupee, LoaderCircle } from "lucide-react";
import { api } from "@/../convex/_generated/api";
import {
    DEFAULT_PRICING,
    FEATURE_GROUPS,
    FEATURES,
    PLAN_ADDONS,
    PRESETS,
    featureInfo,
    monthlyPrice,
    toggleFeature,
    type FeatureKey,
    type Pricing,
} from "@/../convex/lib/features";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { handleError, handleSuccess } from "@/lib/error-handler";

function formatPrice(amount: number, currency: string) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

// Current feature prices for super admins (defaults while loading).
export function usePricing(skip = false): Pricing {
    const pricing = useQuery(api.functions.pricing.get, skip ? "skip" : {});
    if (!pricing) return DEFAULT_PRICING;
    return pricing as Pricing;
}

const sameSet = (a: readonly FeatureKey[], b: readonly FeatureKey[]) =>
    a.length === b.length && a.every((k) => b.includes(k));

// Feature checklist for onboarding and editing a cafe, with presets, the
// dependencies between features kept consistent, and the monthly price.
export function FeatureChecklist({
    value,
    onChange,
    hidePrices = false,
}: {
    value: FeatureKey[];
    onChange: (value: FeatureKey[]) => void;
    // Public "Get started" page: feature prices are for super admins only.
    hidePrices?: boolean;
}) {
    const pricing = usePricing(hidePrices);
    const [note, setNote] = useState<string | null>(null);
    const price = (amount: number) => formatPrice(amount, pricing.currency);

    const toggle = (key: FeatureKey, on: boolean) => {
        const next = toggleFeature(value, key, on);
        const added = next.filter((k) => !value.includes(k) && k !== key);
        const removed = value.filter((k) => !next.includes(k) && k !== key);
        setNote(
            added.length
                ? `Also added ${added.map((k) => featureInfo(k).label).join(", ")}: ${featureInfo(key).label} needs it.`
                : removed.length
                  ? `Also removed ${removed.map((k) => featureInfo(k).label).join(", ")}: it needs ${featureInfo(key).label}.`
                  : null
        );
        onChange(next);
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => {
                    // Add-ons (food photos) are chosen on their own, so a plan button
                    // keeps whatever add-ons are ticked.
                    const addons = value.filter((k) => PLAN_ADDONS.includes(k));
                    const active = sameSet(
                        value.filter((k) => !PLAN_ADDONS.includes(k)),
                        preset.features
                    );
                    return (
                        <Button
                            key={preset.id}
                            type="button"
                            size="sm"
                            variant={active ? "default" : "outline"}
                            className="rounded-full"
                            onClick={() => {
                                setNote(null);
                                onChange([...preset.features, ...addons]);
                            }}
                        >
                            {active && <Check className="h-3.5 w-3.5" />}
                            {preset.label}
                        </Button>
                    );
                })}
            </div>

            <div className="rounded-xl border">
                <div className="flex items-center gap-3 border-b px-3 py-2.5">
                    <Checkbox checked disabled aria-label="Always included" />
                    <div className="min-w-0 flex-1 leading-tight">
                        <p className="text-sm font-semibold">Digital menu &amp; QR codes</p>
                        <p className="text-xs text-muted-foreground">
                            Menu editor, tables, QR codes, customer menu, settings. Always included.
                        </p>
                    </div>
                    {!hidePrices && (
                        <span className="text-sm tabular-nums text-muted-foreground">{price(pricing.basePrice)}</span>
                    )}
                </div>

                {FEATURE_GROUPS.map((group) => (
                    <div key={group} className="border-b last:border-b-0">
                        <p className="px-3 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {group}
                        </p>
                        {FEATURES.filter((f) => f.group === group).map((feature) => {
                            const checked = value.includes(feature.key);
                            const needs = feature.requires.map((k) => featureInfo(k).label).join(", ");
                            const id = `feature-${feature.key}`;
                            return (
                                <div key={feature.key} className="flex items-start gap-3 px-3 py-2">
                                    <Checkbox
                                        id={id}
                                        checked={checked}
                                        onCheckedChange={(on) => toggle(feature.key, on === true)}
                                        className="mt-0.5"
                                    />
                                    <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer leading-tight">
                                        <span className="block text-sm font-semibold">{feature.label}</span>
                                        <span className="block text-xs text-muted-foreground">{feature.description}</span>
                                        {needs && (
                                            <span className="block text-[11px] text-muted-foreground/80">Needs {needs}</span>
                                        )}
                                    </label>
                                    {!hidePrices && (
                                        <span className="text-sm tabular-nums text-muted-foreground">
                                            {price(pricing.featurePrices[feature.key])}
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>

            {note && <p className="text-xs text-muted-foreground">{note}</p>}

            {!hidePrices && (
                <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5">
                    <span className="text-sm font-medium">Monthly price</span>
                    <span className="text-lg font-bold tabular-nums">{price(monthlyPrice(value, pricing))}</span>
                </div>
            )}
        </div>
    );
}

// Super admin screen to edit the base price and each feature's price.
export function PricingDialog() {
    const pricing = useQuery(api.functions.pricing.get);
    const updatePricing = useMutation(api.functions.pricing.update);
    const [open, setOpen] = useState(false);
    const [base, setBase] = useState("");
    const [prices, setPrices] = useState<Record<string, string>>({});
    const [plans, setPlans] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const startEditing = () => {
        const current = (pricing as Pricing | undefined) ?? DEFAULT_PRICING;
        setBase(String(current.basePrice));
        setPrices(Object.fromEntries(FEATURES.map((f) => [f.key, String(current.featurePrices[f.key])])));
        setPlans(Object.fromEntries(PRESETS.map((p) => [p.id, String(current.planPrices[p.id] ?? "")])));
    };

    const parse = (text: string) => (text.trim() === "" ? NaN : Number(text));
    const invalid = [base, ...Object.values(prices), ...Object.values(plans)].some((t) => {
        const n = parse(t);
        return !Number.isFinite(n) || n < 0;
    });

    const save = async () => {
        setSaving(true);
        try {
            await updatePricing({
                basePrice: parse(base),
                featurePrices: Object.fromEntries(Object.entries(prices).map(([k, t]) => [k, parse(t)])),
                planPrices: Object.fromEntries(Object.entries(plans).map(([k, t]) => [k, parse(t)])),
            });
            handleSuccess("Prices saved");
            setOpen(false);
        } catch (error) {
            handleError(error, "Could not save prices");
        } finally {
            setSaving(false);
        }
    };

    const field = (id: string, label: string, valueText: string, set: (v: string) => void, hint?: string) => (
        <div key={id} className="flex items-center gap-3">
            <Label htmlFor={id} className="min-w-0 flex-1 leading-tight">
                <span className="block text-sm font-medium">{label}</span>
                {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
            </Label>
            <div className="relative w-32">
                <IndianRupee className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                    id={id}
                    inputMode="decimal"
                    value={valueText}
                    onChange={(e) => set(e.target.value)}
                    className="pl-7 text-right tabular-nums"
                />
            </div>
        </div>
    );

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (next) startEditing();
                setOpen(next);
            }}
        >
            <DialogTrigger asChild>
                <Button variant="outline" disabled={pricing === undefined}>
                    <IndianRupee className="mr-2 h-4 w-4" /> Pricing
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-125 max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Pricing</DialogTitle>
                    <DialogDescription>
                        Monthly price per cafe. A cafe on a plan pays the plan price plus any feature beyond it;
                        a custom setup pays the base price plus each feature. Changes apply from now on.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Plans</p>
                    {PRESETS.map((p) =>
                        field(`price-plan-${p.id}`, p.label, plans[p.id] ?? "", (v) =>
                            setPlans((s) => ({ ...s, [p.id]: v }))
                        )
                    )}
                    <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Features
                    </p>
                    {field("price-base", "Digital menu & QR codes", base, setBase, "Base price, always included")}
                    {FEATURE_GROUPS.map((group) => (
                        <div key={group} className="space-y-2">
                            <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                {group}
                            </p>
                            {FEATURES.filter((f) => f.group === group).map((f) =>
                                field(`price-${f.key}`, f.label, prices[f.key] ?? "", (v) =>
                                    setPrices((p) => ({ ...p, [f.key]: v }))
                                )
                            )}
                        </div>
                    ))}
                    {invalid && <p className="text-xs text-destructive">Every price must be a number, 0 or more.</p>}
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button type="button" onClick={save} disabled={saving || invalid}>
                        {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                        Save prices
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// "6 features · ₹2,091/mo" for a cafe card.
export function FeatureSummary({ features }: { features: FeatureKey[] }) {
    const pricing = usePricing();
    return (
        <span>
            {features.length} feature{features.length === 1 ? "" : "s"} ·{" "}
            {formatPrice(monthlyPrice(features, pricing), pricing.currency)}/mo
        </span>
    );
}


"use client";

import { Checkbox } from "@/components/ui/checkbox";
import {
    DASHBOARD_WIDGETS,
    normalizeDashboardWidgets,
    type DashboardWidgetKey,
} from "@/../convex/lib/dashboardWidgets";
import { featureInfo, type FeatureKey } from "@/../convex/lib/features";

// Which cards the owner sees on the Home dashboard. Used when onboarding a
// cafe and when a super admin edits one.
export function DashboardWidgetChecklist({
    value,
    onChange,
    features,
}: {
    value: DashboardWidgetKey[];
    onChange: (value: DashboardWidgetKey[]) => void;
    // The cafe's features, to grey out widgets it cannot show yet.
    features: readonly FeatureKey[];
}) {
    const toggle = (key: DashboardWidgetKey, on: boolean) =>
        onChange(normalizeDashboardWidgets(on ? [...value, key] : value.filter((k) => k !== key)));

    return (
        <div className="rounded-xl border">
            <div className="flex items-center gap-3 border-b px-3 py-2.5">
                <Checkbox checked disabled aria-label="Always shown" />
                <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-sm font-semibold">Welcome card</p>
                    <p className="text-xs text-muted-foreground">
                        Cafe name, today&apos;s revenue, Live Orders and Daily Report. Always shown.
                    </p>
                </div>
            </div>
            {DASHBOARD_WIDGETS.map((widget) => {
                const id = `dashboard-widget-${widget.key}`;
                const missing = widget.requires && !features.includes(widget.requires) ? widget.requires : null;
                return (
                    <div key={widget.key} className="flex items-start gap-3 border-b px-3 py-2 last:border-b-0">
                        <Checkbox
                            id={id}
                            checked={value.includes(widget.key)}
                            onCheckedChange={(on) => toggle(widget.key, on === true)}
                            className="mt-0.5"
                        />
                        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer leading-tight">
                            <span className="block text-sm font-semibold">{widget.label}</span>
                            <span className="block text-xs text-muted-foreground">{widget.description}</span>
                            {missing && (
                                <span className="block text-[11px] text-muted-foreground/80">
                                    Shows once {featureInfo(missing).label} is switched on
                                </span>
                            )}
                        </label>
                    </div>
                );
            })}
        </div>
    );
}

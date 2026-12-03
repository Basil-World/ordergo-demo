"use client";

import { Check } from "lucide-react";
import { DEFAULT_RESTAURANT_THEME, RESTAURANT_THEMES } from "@/../convex/lib/themes";

// Colour theme for a cafe: used on its staff screens and customer menu.
export function ThemeColorPicker({
    value,
    onChange,
}: {
    value?: string;
    onChange: (value: string) => void;
}) {
    const active = value || DEFAULT_RESTAURANT_THEME;
    return (
        <div className="grid grid-cols-3 gap-2">
            {RESTAURANT_THEMES.map((theme) => {
                const selected = active === theme.id;
                return (
                    <button
                        key={theme.id}
                        type="button"
                        onClick={() => onChange(theme.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                            selected
                                ? "border-foreground bg-muted font-semibold"
                                : "border-border hover:bg-muted/50"
                        }`}
                    >
                        <span
                            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: theme.hex }}
                        >
                            {selected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                        </span>
                        <span className="truncate">{theme.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

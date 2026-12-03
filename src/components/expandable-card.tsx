"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// Card used on every staff board: a compact header row that opens a
// dropdown with the details (items, progress, actions) when tapped.
export function ExpandableCard({
    title,
    meta,
    children,
    className,
    headerClassName,
}: {
    /** Left side of the header, e.g. the table name. */
    title: ReactNode;
    /** Right side of the header, before the chevron, e.g. order number and status. */
    meta?: ReactNode;
    children: ReactNode;
    /** Extra classes for the card, e.g. a status-coloured border. */
    className?: string;
    /** Extra classes for the header button, e.g. a tinted background. */
    headerClassName?: string;
}) {
    const [open, setOpen] = useState(false);
    const panelId = useId();

    return (
        <div
            className={cn(
                "self-start bg-white/70 dark:bg-white/5 backdrop-blur-md border border-gray-100 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm transition-shadow",
                open && "shadow-md",
                className
            )}
        >
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls={panelId}
                className={cn(
                    "w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors hover:bg-gray-50 dark:hover:bg-white/5",
                    headerClassName
                )}
            >
                <span className="font-bold text-lg text-gray-900 dark:text-white truncate">{title}</span>
                <span className="flex items-center gap-2 shrink-0">
                    {meta}
                    <ChevronDown
                        className={cn(
                            "h-4 w-4 text-gray-500 dark:text-gray-400 transition-transform duration-200",
                            open && "rotate-180"
                        )}
                    />
                </span>
            </button>

            {/* grid-rows trick animates height without measuring */}
            <div
                id={panelId}
                className={cn(
                    "grid transition-[grid-template-rows] duration-200 ease-out",
                    open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                )}
            >
                <div className="overflow-hidden" inert={!open}>
                    <div className="px-4 pb-4 pt-3">{children}</div>
                </div>
            </div>
        </div>
    );
}

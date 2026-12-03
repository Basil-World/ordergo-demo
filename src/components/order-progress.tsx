import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Road map of an order up to "served", shared by every staff panel.
const STEPS = [
    { status: "pending", label: "Placed" },
    { status: "preparing", label: "Preparing" },
    { status: "ready", label: "Ready" },
    { status: "served", label: "Served" },
] as const;

// Index of the step the order is currently on. Anything past "served"
// (completed, paid) counts as the whole road map being done.
function currentStep(status: string): number {
    const index = STEPS.findIndex((s) => s.status === status);
    if (index !== -1) return index;
    return status === "completed" || status === "paid" ? STEPS.length : 0;
}

export function OrderProgress({ status, className }: { status: string; className?: string }) {
    if (status === "cancelled") {
        return (
            <div
                className={cn(
                    "flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400",
                    className
                )}
            >
                <X className="h-3.5 w-3.5" />
                Order cancelled
            </div>
        );
    }

    const current = currentStep(status);

    return (
        <ol className={cn("flex items-start", className)} aria-label="Order progress">
            {STEPS.map((step, index) => {
                const done = index < current || (index === current && step.status === "served");
                const active = index === current && !done;
                const isLast = index === STEPS.length - 1;
                return (
                    <li
                        key={step.status}
                        className="relative flex flex-1 flex-col items-center gap-1"
                        aria-current={active ? "step" : undefined}
                    >
                        {/* connector to the next step, drawn from this dot's centre */}
                        {!isLast && (
                            <span
                                aria-hidden
                                className={cn(
                                    "absolute top-2.5 left-1/2 h-0.5 w-full",
                                    index < current ? "bg-emerald-500" : "bg-gray-200 dark:bg-white/10"
                                )}
                            />
                        )}
                        <span
                            className={cn(
                                "relative z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] font-bold",
                                done && "border-emerald-500 bg-emerald-500 text-white",
                                active && "border-orange-500 bg-orange-500 text-white ring-4 ring-orange-500/20",
                                !done && !active && "border-gray-300 bg-white text-gray-400 dark:border-white/20 dark:bg-transparent"
                            )}
                        >
                            {done ? <Check className="h-3 w-3" strokeWidth={3} /> : index + 1}
                        </span>
                        <span
                            className={cn(
                                "text-[10px] leading-tight whitespace-nowrap",
                                active ? "font-semibold text-orange-600 dark:text-orange-400" : done ? "text-gray-700 dark:text-gray-300" : "text-gray-400 dark:text-gray-500"
                            )}
                        >
                            {step.label}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

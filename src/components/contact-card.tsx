import { ChevronRight, type LucideIcon } from "lucide-react";
import { BackButton } from "@/components/back-button";

export type ContactDetail = {
    icon: LucideIcon;
    label: string;
    value: string;
    /** tel:, mailto: or https: link; the row becomes tappable when set. */
    href?: string;
};

// Shared layout for the Contact (café owner) and Help & Support (developer) pages.
export function ContactPage({
    backHref,
    title,
    subtitle,
    name,
    tagline,
    icon: Icon,
    tile,
    details,
    note,
}: {
    backHref: string;
    title: string;
    subtitle: string;
    name: string;
    tagline: string;
    icon: LucideIcon;
    /** Solid colour for the header band, e.g. "bg-emerald-500". */
    tile: string;
    details: ContactDetail[];
    note?: string;
}) {
    return (
        <div className="space-y-6 pb-20 md:pb-0 max-w-xl">
            <div className="space-y-2">
                <div className="flex items-center gap-3">
                    <BackButton href={backHref} />
                    <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
                </div>
                <p className="text-sm text-muted-foreground">{subtitle}</p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white/70 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5">
                <div className={`relative flex items-center gap-4 p-5 text-white ${tile}`}>
                    <Icon className="absolute -right-3 -bottom-5 h-28 w-28 text-white/15" aria-hidden />
                    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-2 ring-white/40">
                        <Icon className="h-7 w-7" aria-hidden />
                    </div>
                    <div className="relative min-w-0">
                        <p className="truncate text-xl font-bold">{name}</p>
                        <p className="truncate text-sm text-white/85">{tagline}</p>
                    </div>
                </div>

                <ul className="divide-y divide-gray-100 dark:divide-white/10">
                    {details.map((detail) => {
                        const body = (
                            <>
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 dark:bg-white/10">
                                    <detail.icon className="h-5 w-5 text-orange-500" aria-hidden />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs text-gray-500 dark:text-gray-400">{detail.label}</p>
                                    <p className="truncate font-medium text-gray-900 dark:text-white">{detail.value}</p>
                                </div>
                                {detail.href && <ChevronRight className="h-5 w-5 shrink-0 text-gray-400" aria-hidden />}
                            </>
                        );
                        return (
                            <li key={detail.label}>
                                {detail.href ? (
                                    <a
                                        href={detail.href}
                                        className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-gray-50 dark:hover:bg-white/5"
                                    >
                                        {body}
                                    </a>
                                ) : (
                                    <div className="flex items-center gap-4 px-5 py-4">{body}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>

            {note && <p className="px-1 text-center text-xs text-muted-foreground">{note}</p>}
        </div>
    );
}

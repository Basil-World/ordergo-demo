import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// Round back button for the top-left of inner pages (Profile, Contact,
// Menu, ...). Links to the page they were opened from, usually Settings.
export function BackButton({ href, label = "Settings" }: { href: string; label?: string }) {
    return (
        <Link
            href={href}
            aria-label={`Back to ${label}`}
            title={`Back to ${label}`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition-all hover:-translate-x-0.5 hover:border-orange-300 hover:text-orange-600 active:scale-95 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:text-orange-400"
        >
            <ArrowLeft className="h-5 w-5" aria-hidden />
        </Link>
    );
}

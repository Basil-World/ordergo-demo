"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { ChefHat } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const PATHS = 36;
// Fixed, varied speeds for the background lines (no randomness, so the
// server and client render the same thing).
const DURATIONS = Array.from({ length: PATHS }, (_, i) => 20 + ((i * 37) % 100) / 10);

// Card + animated background shared by every sign-in page.
export function AuthShell({
    title,
    description,
    children,
    footer,
}: {
    title: string;
    description?: ReactNode;
    children: ReactNode;
    footer?: ReactNode;
}) {
    return (
        <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-background py-10">
            <div className="absolute inset-0 opacity-10" aria-hidden>
                <svg className="w-full h-full text-orange-500" viewBox="0 0 696 316" fill="none">
                    {DURATIONS.map((duration, i) => (
                        <motion.path
                            key={i}
                            d={`M-${380 - i * 5} -${189 + i * 6}C-${380 - i * 5} -${189 + i * 6} -${312 - i * 5} ${216 - i * 6} ${152 - i * 5} ${343 - i * 6}C${616 - i * 5} ${470 - i * 6} ${684 - i * 5} ${875 - i * 6} ${684 - i * 5} ${875 - i * 6}`}
                            stroke="currentColor"
                            strokeWidth={0.5 + i * 0.03}
                            strokeOpacity={0.4 + i * 0.01}
                            initial={{ pathLength: 0.3, opacity: 0.6 }}
                            animate={{ pathLength: 1, opacity: [0.3, 0.6, 0.3], pathOffset: [0, 1, 0] }}
                            transition={{ duration, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
                        />
                    ))}
                </svg>
            </div>

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="relative z-10 w-full max-w-md px-4"
            >
                <Card className="backdrop-blur-md bg-card/90 border-orange-500/20 shadow-xl">
                    <CardHeader className="space-y-4 flex flex-col items-center text-center pb-2">
                        <div className="w-16 h-16 bg-orange-100 dark:bg-orange-900/20 rounded-full flex items-center justify-center">
                            <ChefHat className="w-8 h-8 text-orange-600 dark:text-orange-500" />
                        </div>
                        <div className="space-y-2">
                            <CardTitle className="text-2xl font-bold">{title}</CardTitle>
                            {description && <CardDescription>{description}</CardDescription>}
                        </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-4">{children}</CardContent>
                </Card>
                {footer && <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div>}
            </motion.div>
        </div>
    );
}

export function AuthFallback() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-background">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600" />
        </div>
    );
}

export function FormMessage({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
    return (
        <p
            role={tone === "error" ? "alert" : "status"}
            className={
                tone === "error"
                    ? "rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    : "rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400"
            }
        >
            {children}
        </p>
    );
}

// Only same-site paths, so ?redirect= cannot send people to another site.
export function safeRedirect(value: string | null, fallback = "/manage") {
    if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
    return value;
}

export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
export const GOOGLE_SIGN_IN = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true";

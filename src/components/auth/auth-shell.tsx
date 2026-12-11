"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { TaalbeIcon } from "@/components/brand/taalbe-logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Card shared by every sign-in page, on a plain background.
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
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="relative z-10 w-full max-w-md px-4"
            >
                <Card className="bg-card border-orange-500/20 shadow-xl">
                    <CardHeader className="space-y-4 flex flex-col items-center text-center pb-2">
                        <TaalbeIcon size={64} priority className="shadow-lg shadow-orange-500/20 rounded-[22%]" />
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

export { safeRedirect } from "@/lib/safe-redirect";

// Google sign-in is off for now: owners and staff get a username and
// password from Taalbe. To bring it back, set NEXT_PUBLIC_GOOGLE_SIGN_IN=true
// and change `false` below to that check.
export const GOOGLE_SIGN_IN = false as boolean;

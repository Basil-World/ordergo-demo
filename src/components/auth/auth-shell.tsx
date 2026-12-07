"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { ChefHat } from "lucide-react";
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

export { safeRedirect } from "@/lib/safe-redirect";

export const GOOGLE_SIGN_IN = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "true";

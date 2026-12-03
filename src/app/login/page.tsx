"use client";

import { authClient } from "@/lib/auth/auth-client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    BriefcaseBusiness,
    ChefHat,
    ConciergeBell,
    CookingPot,
    Crown,
    LoaderCircle,
    Receipt,
    ShieldCheck,
    SprayCan,
    type LucideIcon,
} from "lucide-react";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, type DemoAccount } from "@/../convex/lib/demoAccounts";
import { ROLE_LABELS, type AccessRole } from "@/../convex/lib/roles";

// Demo buttons only show when this frontend is pointed at a demo deployment.
// The Convex side enforces the same rule (DEMO_MODE), so hiding them is not
// the only protection.
const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

const ROLE_ICONS: Record<AccessRole, LucideIcon> = {
    super_admin: ShieldCheck,
    owner: Crown,
    manager: BriefcaseBusiness,
    cashier: Receipt,
    waiter: ConciergeBell,
    kitchen: CookingPot,
    cleaner: SprayCan,
};

function LoginContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirect = searchParams.get("redirect") || "/manage";
    const [durations, setDurations] = useState(() =>
        Array.from({ length: 36 }, (_, i) => 20 + (i % 10))
    );

    useEffect(() => {
        const nextDurations = Array.from({ length: 36 }, () => {
            const value = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
            return 20 + value * 10;
        });
        setDurations(nextDurations);
    }, []);

    useEffect(() => {
        const checkAuth = async () => {
            const { data } = await authClient.getSession();
            if (data?.user) {
                router.push(redirect);
            }
        };
        checkAuth();
    }, [router, redirect]);

    const [pendingEmail, setPendingEmail] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleDemoSignIn = async (account: DemoAccount) => {
        setPendingEmail(account.email);
        setError(null);
        const { error } = await authClient.signIn.email({
            email: account.email,
            password: DEMO_PASSWORD,
        });
        if (error) {
            setError(
                `${ROLE_LABELS[account.role]} sign-in failed: ${error.message ?? "unknown error"}. ` +
                    "Has the demo seed been run on the Convex deployment?"
            );
            setPendingEmail(null);
            return;
        }
        router.push(redirect);
    };

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSignIn = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitting(true);
        setError(null);
        const { error } = await authClient.signIn.email({ email: email.trim(), password });
        if (error) {
            setError(error.message ?? "Sign-in failed. Check your email and password.");
            setSubmitting(false);
            return;
        }
        router.push(redirect);
    };

    return (
        <div className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-background">
            <div className="absolute inset-0 opacity-10">
                <svg
                    className="w-full h-full text-orange-500"
                    viewBox="0 0 696 316"
                    fill="none"
                >
                    {Array.from({ length: 36 }, (_, i) => (
                        <motion.path
                            key={i}
                            d={`M-${380 - i * 5} -${189 + i * 6}C-${380 - i * 5} -${189 + i * 6} -${312 - i * 5} ${216 - i * 6} ${152 - i * 5} ${343 - i * 6}C${616 - i * 5} ${470 - i * 6} ${684 - i * 5} ${875 - i * 6} ${684 - i * 5} ${875 - i * 6}`}
                            stroke="currentColor"
                            strokeWidth={0.5 + i * 0.03}
                            strokeOpacity={0.4 + i * 0.01}
                            initial={{ pathLength: 0.3, opacity: 0.6 }}
                            animate={{
                                pathLength: 1,
                                opacity: [0.3, 0.6, 0.3],
                                pathOffset: [0, 1, 0],
                            }}
                            transition={{
                                duration: durations[i],
                                repeat: Number.POSITIVE_INFINITY,
                                ease: "linear",
                            }}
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
                            <CardTitle className="text-2xl font-bold">
                                Welcome to OrderGo
                            </CardTitle>
                            <CardDescription>
                                Sign in to manage your restaurant
                            </CardDescription>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-3">
                        {DEMO_MODE ? (
                            <>
                            <p className="text-xs text-muted-foreground text-center">
                                Demo mode: pick a role to sign in.
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                                {DEMO_ACCOUNTS.map((account) => {
                                    const Icon = ROLE_ICONS[account.role];
                                    const isPending = pendingEmail === account.email;
                                    return (
                                        <Button
                                            key={account.email}
                                            variant="outline"
                                            disabled={pendingEmail !== null}
                                            onClick={() => handleDemoSignIn(account)}
                                            className={`h-auto py-3 justify-start gap-3 hover:border-orange-500/60 ${
                                                account.role === "super_admin" ? "col-span-2" : ""
                                            }`}
                                        >
                                            {isPending ? (
                                                <LoaderCircle className="w-4 h-4 animate-spin text-orange-600" />
                                            ) : (
                                                <Icon className="w-4 h-4 text-orange-600" />
                                            )}
                                            <span className="flex flex-col items-start leading-tight min-w-0">
                                                <span className="font-medium">{ROLE_LABELS[account.role]}</span>
                                                <span className="text-[11px] text-muted-foreground font-normal truncate max-w-full">
                                                    {account.email}
                                                </span>
                                            </span>
                                        </Button>
                                    );
                                })}
                            </div>
                            {error && (
                                <p role="alert" className="text-sm text-destructive text-center">
                                    {error}
                                </p>
                            )}
                            <p className="text-[11px] text-muted-foreground text-center">
                                Password for every demo account: <code>{DEMO_PASSWORD}</code>
                            </p>
                            </>
                        ) : (
                            <form onSubmit={handleSignIn} className="space-y-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        autoComplete="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="password">Password</Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        autoComplete="current-password"
                                        required
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                </div>
                                {error && (
                                    <p role="alert" className="text-sm text-destructive text-center">
                                        {error}
                                    </p>
                                )}
                                <Button type="submit" className="w-full" disabled={submitting}>
                                    {submitting && <LoaderCircle className="w-4 h-4 animate-spin" />}
                                    Sign in
                                </Button>
                            </form>
                        )}
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
            </div>
        }>
            <LoginContent />
        </Suspense>
    );
}

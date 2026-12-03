"use client";

import { authClient } from "@/lib/auth/auth-client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    BriefcaseBusiness,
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
import {
    AuthFallback,
    AuthShell,
    DEMO_MODE,
    FormMessage,
    GOOGLE_SIGN_IN,
    safeRedirect,
} from "@/components/auth/auth-shell";
import { GoogleIcon, authErrorMessage } from "@/components/auth/auth-helpers";

const ROLE_ICONS: Record<AccessRole, LucideIcon> = {
    super_admin: ShieldCheck,
    owner: Crown,
    manager: BriefcaseBusiness,
    cashier: Receipt,
    waiter: ConciergeBell,
    kitchen: CookingPot,
    cleaner: SprayCan,
};

// Messages for ?error= values that Better Auth adds when a Google sign-in
// or an email link fails and it sends the person back here.
function linkErrorMessage(code: string | null) {
    if (!code) return null;
    const c = code.toLowerCase();
    if (c.includes("token")) return "That link has expired or was already used. Sign in to get a new one.";
    if (c.includes("create_user") || c.includes("invite") || c.includes("forbidden")) {
        return "This Google account's email has not been invited to OrderGo. Ask your restaurant owner or manager to add it first.";
    }
    return "Sign-in did not finish. Please try again.";
}

function LoginContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirect = safeRedirect(searchParams.get("redirect"));
    const verified = searchParams.get("verified") === "1" && !searchParams.get("error");

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(() => linkErrorMessage(searchParams.get("error")));
    const [notice, setNotice] = useState<string | null>(
        verified ? "Email confirmed. You can sign in now." : null
    );

    useEffect(() => {
        authClient.getSession().then(({ data }) => {
            if (data?.user) router.replace(redirect);
        });
    }, [router, redirect]);

    const signInWithPassword = async (signInEmail: string, signInPassword: string, key: string) => {
        setBusy(key);
        setError(null);
        setNotice(null);
        const { error } = await authClient.signIn.email({
            email: signInEmail.trim(),
            password: signInPassword,
            // Where to go after signing in, and where the confirmation link
            // (emailed when the address is not verified yet) lands.
            callbackURL: redirect,
        });
        if (error) {
            if (error.code === "EMAIL_NOT_VERIFIED") {
                setNotice(`Please confirm your email first. We sent a new link to ${signInEmail.trim()}.`);
            } else {
                setError(authErrorMessage(error));
            }
            setBusy(null);
            return;
        }
        router.replace(redirect);
    };

    const signInWithGoogle = async () => {
        setBusy("google");
        setError(null);
        const { error } = await authClient.signIn.social({
            provider: "google",
            callbackURL: redirect,
            errorCallbackURL: "/login",
        });
        if (error) {
            setError(authErrorMessage(error));
            setBusy(null);
        }
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        signInWithPassword(email, password, "password");
    };

    const handleDemoSignIn = (account: DemoAccount) => signInWithPassword(account.email, DEMO_PASSWORD, account.email);

    return (
        <AuthShell
            title="Welcome to OrderGo"
            description="Sign in to manage your restaurant"
            footer={
                <>
                    First time here?{" "}
                    <Link href="/signup" className="font-medium text-orange-600 hover:underline">
                        Create your account
                    </Link>
                </>
            }
        >
            {error && <FormMessage tone="error">{error}</FormMessage>}
            {notice && <FormMessage tone="success">{notice}</FormMessage>}

            {DEMO_MODE && (
                <div className="space-y-3">
                    <p className="text-xs text-muted-foreground text-center">Demo mode: pick a role to sign in.</p>
                    <div className="grid grid-cols-2 gap-2">
                        {DEMO_ACCOUNTS.map((account) => {
                            const Icon = ROLE_ICONS[account.role];
                            return (
                                <Button
                                    key={account.email}
                                    variant="outline"
                                    disabled={busy !== null}
                                    onClick={() => handleDemoSignIn(account)}
                                    className={`h-auto py-3 justify-start gap-3 hover:border-orange-500/60 ${
                                        account.role === "super_admin" ? "col-span-2" : ""
                                    }`}
                                >
                                    {busy === account.email ? (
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
                    <p className="text-[11px] text-muted-foreground text-center">
                        Password for every demo account: <code>{DEMO_PASSWORD}</code>
                    </p>
                    <Divider label="or sign in with your account" />
                </div>
            )}

            {GOOGLE_SIGN_IN && (
                <>
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full gap-2"
                        disabled={busy !== null}
                        onClick={signInWithGoogle}
                    >
                        {busy === "google" ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
                        Continue with Google
                    </Button>
                    <Divider label="or" />
                </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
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
                    <div className="flex items-center justify-between">
                        <Label htmlFor="password">Password</Label>
                        <Link href="/forgot-password" className="text-xs text-orange-600 hover:underline">
                            Forgot password?
                        </Link>
                    </div>
                    <Input
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>
                <Button type="submit" className="w-full" disabled={busy !== null}>
                    {busy === "password" && <LoaderCircle className="w-4 h-4 animate-spin" />}
                    Sign in
                </Button>
            </form>
        </AuthShell>
    );
}

function Divider({ label }: { label: string }) {
    return (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {label}
            <span className="h-px flex-1 bg-border" />
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={<AuthFallback />}>
            <LoginContent />
        </Suspense>
    );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, FormMessage } from "@/components/auth/auth-shell";
import { authClient } from "@/lib/auth/auth-client";
import { isSuperAdminEmail } from "../../../super-admin";

// Super admin entry: username and password, then straight to the cafe list
// with super admin controls. The account itself is set on the server
// (SUPER_ADMIN_EMAIL), see src/app/api/superadmin/sign-in/route.ts.
export default function SuperAdminPage() {
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resetBusy, setResetBusy] = useState(false);
    const [resetSentTo, setResetSentTo] = useState<string | null>(null);

    // Already signed in as someone: go on only if it is a super admin.
    useEffect(() => {
        authClient.getSession().then(({ data }) => {
            if (isSuperAdminEmail(data?.user?.email)) router.replace("/manage");
        });
    }, [router]);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const res = await fetch("/api/superadmin/sign-in", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password }),
            });
            const data = (await res.json().catch(() => ({}))) as { error?: string };
            if (!res.ok) {
                setError(data.error ?? "Sign-in failed. Please try again.");
                setPassword("");
                setBusy(false);
                return;
            }
            // Full page load, so the live Convex connection starts with the
            // new session instead of whoever was signed in before.
            window.location.replace("/manage");
        } catch {
            setError("Sign-in failed. Check your connection and try again.");
            setBusy(false);
        }
    };

    // Emails a reset link to the super admin account (its address stays on
    // the server, see src/app/api/superadmin/forgot-password/route.ts).
    const handleForgot = async () => {
        setResetBusy(true);
        setError(null);
        try {
            const res = await fetch("/api/superadmin/forgot-password", { method: "POST" });
            const data = (await res.json().catch(() => ({}))) as { error?: string; sentTo?: string };
            if (!res.ok) setError(data.error ?? "Could not send the reset link. Please try again.");
            else setResetSentTo(data.sentTo ?? "the super admin's email");
        } catch {
            setError("Could not send the reset link. Check your connection and try again.");
        }
        setResetBusy(false);
    };

    return (
        <AuthShell title="Super admin" description="Sign in with the super admin username and password.">
            {error && <FormMessage tone="error">{error}</FormMessage>}
            {resetSentTo && (
                <FormMessage tone="success">
                    Reset link sent to {resetSentTo}. It works for one hour.
                </FormMessage>
            )}
            <form onSubmit={handleSubmit} className="space-y-3">
                <div className="space-y-1.5">
                    <Label htmlFor="username">Username</Label>
                    <Input
                        id="username"
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoFocus
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                    />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="password">Password</Label>
                    <PasswordInput
                        id="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>
                <Button type="submit" className="w-full gap-2" disabled={busy || username.trim().length === 0 || password.length === 0}>
                    {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    Continue
                </Button>
                <button
                    type="button"
                    onClick={handleForgot}
                    disabled={resetBusy || resetSentTo !== null}
                    className="mx-auto flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:underline disabled:pointer-events-none disabled:opacity-60"
                >
                    {resetBusy && <LoaderCircle className="w-3.5 h-3.5 animate-spin" />}
                    {resetSentTo ? "Reset link sent" : "Forgot password?"}
                </button>
            </form>
        </AuthShell>
    );
}

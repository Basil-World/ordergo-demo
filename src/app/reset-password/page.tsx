"use client";

import { authClient } from "@/lib/auth/auth-client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { AuthFallback, AuthShell, FormMessage } from "@/components/auth/auth-shell";
import { authErrorMessage } from "@/components/auth/auth-helpers";

// Opened from the reset email. Better Auth checks the token and sends the
// person here with ?token=..., or with ?error=INVALID_TOKEN if it is bad.
function ResetPasswordContent() {
    const searchParams = useSearchParams();
    const token = searchParams.get("token");
    const linkBroken = !token || !!searchParams.get("error");

    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState(false);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        if (password.length < 8) return setError("Use at least 8 characters for your password.");
        if (password !== confirm) return setError("The two passwords do not match.");
        setBusy(true);
        const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
        setBusy(false);
        if (error) return setError(authErrorMessage(error));
        setDone(true);
    };

    const backToLogin = (
        <Link href="/login" className="font-medium text-orange-600 hover:underline">
            Back to sign in
        </Link>
    );

    if (linkBroken) {
        return (
            <AuthShell title="Link expired" footer={backToLogin}>
                <FormMessage tone="error">
                    This reset link has expired or was already used.{" "}
                    <Link href="/forgot-password" className="underline">
                        Ask for a new one
                    </Link>
                    .
                </FormMessage>
            </AuthShell>
        );
    }

    if (done) {
        return (
            <AuthShell title="Password changed" footer={backToLogin}>
                <FormMessage tone="success">
                    Your new password is set and you were signed out on other devices. Sign in with it now.
                </FormMessage>
            </AuthShell>
        );
    }

    return (
        <AuthShell title="Choose a new password" footer={backToLogin}>
            {error && <FormMessage tone="error">{error}</FormMessage>}
            <form onSubmit={handleSubmit} className="space-y-3">
                <div className="space-y-1.5">
                    <Label htmlFor="password">New password</Label>
                    <PasswordInput
                        id="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="confirm">Confirm new password</Label>
                    <PasswordInput
                        id="confirm"
                        autoComplete="new-password"
                        required
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                    />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                    {busy && <LoaderCircle className="w-4 h-4 animate-spin" />}
                    Save new password
                </Button>
            </form>
        </AuthShell>
    );
}

export default function ResetPasswordPage() {
    return (
        <Suspense fallback={<AuthFallback />}>
            <ResetPasswordContent />
        </Suspense>
    );
}

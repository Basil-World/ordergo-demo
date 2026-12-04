"use client";

import { authClient } from "@/lib/auth/auth-client";
import Link from "next/link";
import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, FormMessage } from "@/components/auth/auth-shell";
import { authErrorMessage } from "@/components/auth/auth-helpers";

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sent, setSent] = useState(false);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const { error } = await authClient.requestPasswordReset({
            email: email.trim(),
            redirectTo: `${window.location.origin}/reset-password`,
        });
        setBusy(false);
        if (error) return setError(authErrorMessage(error));
        // Same message whether or not the account exists, so this page
        // cannot be used to find out who has an account.
        setSent(true);
    };

    return (
        <AuthShell
            title="Reset your password"
            description="We'll email you a link to choose a new password."
            footer={
                <Link href="/login" className="font-medium text-orange-600 hover:underline">
                    Back to sign in
                </Link>
            }
        >
            {error && <FormMessage tone="error">{error}</FormMessage>}
            {sent ? (
                <FormMessage tone="success">
                    If an account exists for {email.trim()}, a reset link is on its way. It works for one hour.
                </FormMessage>
            ) : (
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
                    <Button type="submit" className="w-full" disabled={busy}>
                        {busy && <LoaderCircle className="w-4 h-4 animate-spin" />}
                        Send reset link
                    </Button>
                </form>
            )}
        </AuthShell>
    );
}

"use client";

import { authClient } from "@/lib/auth/auth-client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoaderCircle, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { AuthShell, FormMessage, GOOGLE_SIGN_IN } from "@/components/auth/auth-shell";
import { GoogleIcon, authErrorMessage } from "@/components/auth/auth-helpers";

// Accounts are invite-only: the server refuses any email that an owner,
// manager or super admin has not added. This page is where an invited
// person sets their password.
export default function SignupPage() {
    const router = useRouter();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [busy, setBusy] = useState<"form" | "google" | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [sentTo, setSentTo] = useState<string | null>(null);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        if (password.length < 8) return setError("Use at least 8 characters for your password.");
        if (password !== confirm) return setError("The two passwords do not match.");

        setBusy("form");
        const { data, error } = await authClient.signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
            callbackURL: "/manage", // confirmation link signs them in and lands here
        });
        setBusy(null);
        if (error) return setError(authErrorMessage(error));
        // With email verification on, no session is created until the
        // person clicks the link we just emailed them.
        if (data?.token) router.replace("/manage");
        else setSentTo(email.trim());
    };

    const signUpWithGoogle = async () => {
        setBusy("google");
        setError(null);
        const { error } = await authClient.signIn.social({
            provider: "google",
            callbackURL: "/manage",
            errorCallbackURL: "/login",
        });
        if (error) {
            setError(authErrorMessage(error));
            setBusy(null);
        }
    };

    if (sentTo) {
        return (
            <AuthShell
                title="Check your email"
                description={<>We sent a confirmation link to <strong>{sentTo}</strong>.</>}
                footer={<Link href="/login" className="font-medium text-orange-600 hover:underline">Back to sign in</Link>}
            >
                <div className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
                    <MailCheck className="w-10 h-10 text-orange-600" />
                    <p>Open the link to confirm your email and finish signing in. It works for 24 hours.</p>
                    <p>No email? Check spam, or sign in again later to get a new link.</p>
                </div>
            </AuthShell>
        );
    }

    return (
        <AuthShell
            title="Create your account"
            description="Use the email your cafe was approved with, or the one your owner or manager added you with."
            footer={
                <>
                    Already have an account?{" "}
                    <Link href="/login" className="font-medium text-orange-600 hover:underline">
                        Sign in
                    </Link>
                </>
            }
        >
            {error && <FormMessage tone="error">{error}</FormMessage>}

            {GOOGLE_SIGN_IN && (
                <>
                    <Button type="button" variant="outline" className="w-full gap-2" disabled={busy !== null} onClick={signUpWithGoogle}>
                        {busy === "google" ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
                        Continue with Google
                    </Button>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="h-px flex-1 bg-border" />
                        or set a password
                        <span className="h-px flex-1 bg-border" />
                    </div>
                </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
                <div className="space-y-1.5">
                    <Label htmlFor="name">Your name</Label>
                    <Input id="name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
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
                    <Label htmlFor="confirm">Confirm password</Label>
                    <PasswordInput
                        id="confirm"
                        autoComplete="new-password"
                        required
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                    />
                </div>
                <Button type="submit" className="w-full" disabled={busy !== null}>
                    {busy === "form" && <LoaderCircle className="w-4 h-4 animate-spin" />}
                    Create account
                </Button>
            </form>
        </AuthShell>
    );
}

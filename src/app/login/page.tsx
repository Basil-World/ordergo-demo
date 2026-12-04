"use client";

import { authClient } from "@/lib/auth/auth-client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { LoaderCircle } from "lucide-react";
import {
    AuthFallback,
    AuthShell,
    FormMessage,
    GOOGLE_SIGN_IN,
    safeRedirect,
} from "@/components/auth/auth-shell";
import { GoogleIcon, authErrorMessage } from "@/components/auth/auth-helpers";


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

    // One box takes either: anything with an "@" is an email, anything else
    // a username that an owner or manager set up on the Staff page.
    const signInWithPassword = async (identifier: string, signInPassword: string, key: string) => {
        setBusy(key);
        setError(null);
        setNotice(null);
        const id = identifier.trim();
        const { error } = id.includes("@")
            ? await authClient.signIn.email({
                  email: id,
                  password: signInPassword,
                  // Where to go after signing in, and where the confirmation link
                  // (emailed when the address is not verified yet) lands.
                  callbackURL: redirect,
              })
            : await authClient.signIn.username({
                  username: id,
                  password: signInPassword,
                  callbackURL: redirect,
              });
        if (error) {
            if (error.code === "EMAIL_NOT_VERIFIED") {
                setNotice(`Please confirm your email first. We sent a new link to ${id}.`);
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
                    <Label htmlFor="email">Email or username</Label>
                    <Input
                        id="email"
                        type="text"
                        inputMode="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        autoComplete="username"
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
                    <PasswordInput
                        id="password"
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

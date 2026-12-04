"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { AuthShell, FormMessage } from "@/components/auth/auth-shell";
import { authClient } from "@/lib/auth/auth-client";
import { isSuperAdminEmail } from "../../../super-admin";

// Super admin entry: one password, then straight to the cafe list with
// super admin controls. The account itself is set on the server
// (SUPER_ADMIN_EMAIL), see src/app/api/superadmin/sign-in/route.ts.
export default function SuperAdminPage() {
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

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
                body: JSON.stringify({ password }),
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

    return (
        <AuthShell title="Super admin" description="Enter the super admin password to continue.">
            {error && <FormMessage tone="error">{error}</FormMessage>}
            <form onSubmit={handleSubmit} className="space-y-3">
                <div className="space-y-1.5">
                    <Label htmlFor="password">Password</Label>
                    <PasswordInput
                        id="password"
                        autoComplete="current-password"
                        autoFocus
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>
                <Button type="submit" className="w-full gap-2" disabled={busy || password.length === 0}>
                    {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    Continue
                </Button>
            </form>
        </AuthShell>
    );
}

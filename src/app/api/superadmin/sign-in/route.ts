import { handler } from "@/lib/auth/auth-server";
import { headersWithClientIp } from "@/lib/auth/client-ip";
import { isSuperAdminEmail } from "../../../../../super-admin";

// Password-only sign-in for the super admin, used by the /superadmin page.
// The account's email stays on the server (SUPER_ADMIN_EMAIL); the visitor
// only types the password. It goes through the normal Better Auth sign-in,
// so the same rate limits, password hashing and session cookie apply.
export async function POST(request: Request) {
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
    if (!email || !isSuperAdminEmail(email, demoMode)) {
        return Response.json(
            { error: "Super admin sign-in is not set up on this site." },
            { status: 503 }
        );
    }

    let password: unknown;
    try {
        password = ((await request.json()) as { password?: unknown }).password;
    } catch {
        password = undefined;
    }
    if (typeof password !== "string" || password.length === 0 || password.length > 256) {
        return Response.json({ error: "Enter the password." }, { status: 400 });
    }

    const headers = headersWithClientIp(request.headers);
    headers.set("content-type", "application/json");
    headers.delete("content-length");
    const signIn = await handler.POST(
        new Request(new URL("/api/auth/sign-in/email", request.url), {
            method: "POST",
            headers,
            body: JSON.stringify({ email, password }),
        })
    );

    // Pass the session cookie through; keep the account details private.
    const responseHeaders = new Headers({ "cache-control": "no-store" });
    for (const cookie of signIn.headers.getSetCookie()) responseHeaders.append("set-cookie", cookie);

    if (signIn.ok) {
        return Response.json({ ok: true }, { headers: responseHeaders });
    }
    const error =
        signIn.status === 429
            ? "Too many attempts. Wait a minute and try again."
            : signIn.status === 403
              ? "The super admin account's email is not confirmed yet."
              : signIn.status === 401
                ? "Wrong password."
                : "Sign-in failed. Please try again.";
    return Response.json({ error }, { status: signIn.status === 401 ? 401 : signIn.status, headers: responseHeaders });
}

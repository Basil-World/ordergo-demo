import { handler } from "@/lib/auth/auth-server";
import { headersWithClientIp, superAdminHeader } from "@/lib/auth/client-ip";
import { isSuperAdminEmail } from "../../../../../super-admin";

// Username + password sign-in for the super admin, used by the /superadmin
// page. The username is SUPER_ADMIN_USERNAME (default "taalbe_admin"); the
// account's email stays on the server (SUPER_ADMIN_EMAIL). It goes through the normal Better Auth sign-in,
// so the same rate limits, password hashing and session cookie apply.
export async function POST(request: Request) {
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    if (!email || !isSuperAdminEmail(email)) {
        return Response.json(
            { error: "Super admin sign-in is not set up on this site." },
            { status: 503 }
        );
    }

    let username: unknown;
    let password: unknown;
    try {
        ({ username, password } = (await request.json()) as { username?: unknown; password?: unknown });
    } catch {
        username = password = undefined;
    }
    if (typeof username !== "string" || username.trim().length === 0 || username.length > 64) {
        return Response.json({ error: "Enter the username." }, { status: 400 });
    }
    if (typeof password !== "string" || password.length === 0 || password.length > 256) {
        return Response.json({ error: "Enter the password." }, { status: 400 });
    }
    const expected = (process.env.SUPER_ADMIN_USERNAME || "taalbe_admin").trim().toLowerCase();
    if (username.trim().toLowerCase() !== expected) {
        return Response.json({ error: "Wrong username or password." }, { status: 401 });
    }

    const headers = headersWithClientIp(request.headers);
    headers.set("content-type", "application/json");
    // Lets this sign-in work from any address the site is served on.
    if (superAdminHeader) headers.set(superAdminHeader, "1");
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
    // A 403 is either an unconfirmed email or a request from a site address
    // the auth server does not trust (SITE_URL on Convex); tell them apart.
    const code = ((await signIn.clone().json().catch(() => ({}))) as { code?: string }).code;
    if (signIn.status === 403 && code !== "EMAIL_NOT_VERIFIED") {
        console.error("Super admin sign-in refused by the auth server:", code);
    }
    const error =
        signIn.status === 429
            ? "Too many attempts. Wait a minute and try again."
            : signIn.status === 403
              ? code === "EMAIL_NOT_VERIFIED"
                  ? "The super admin account's email is not confirmed yet."
                  : `Sign-in was refused by the server (${code ?? "403"}). Check that SITE_URL on Convex matches this site's address.`
              : signIn.status === 401
                ? "Wrong username or password."
                : "Sign-in failed. Please try again.";
    return Response.json({ error }, { status: signIn.status === 401 ? 401 : signIn.status, headers: responseHeaders });
}

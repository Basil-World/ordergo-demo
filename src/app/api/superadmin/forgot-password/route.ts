import { handler } from "@/lib/auth/auth-server";
import { headersWithClientIp } from "@/lib/auth/client-ip";
import { isSuperAdminEmail } from "../../../../../super-admin";

// "Forgot password?" on the /superadmin page. The visitor never types the
// super admin's email (it stays in SUPER_ADMIN_EMAIL), so this sends Better
// Auth's normal reset link to that account. Same rate limits and one-hour
// link as /forgot-password; the reply only shows a masked address.
export async function POST(request: Request) {
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    if (!email || !isSuperAdminEmail(email)) {
        return Response.json(
            { error: "Super admin sign-in is not set up on this site." },
            { status: 503 }
        );
    }

    const origin = new URL(request.url).origin;
    const headers = headersWithClientIp(request.headers);
    headers.set("content-type", "application/json");
    headers.delete("content-length");
    const reset = await handler.POST(
        new Request(new URL("/api/auth/request-password-reset", request.url), {
            method: "POST",
            headers,
            body: JSON.stringify({ email, redirectTo: `${origin}/reset-password` }),
        })
    );

    if (reset.status === 429) {
        return Response.json({ error: "Too many attempts. Wait a minute and try again." }, { status: 429 });
    }
    if (!reset.ok) {
        return Response.json({ error: "Could not send the reset link. Please try again." }, { status: 502 });
    }
    return Response.json({ ok: true, sentTo: maskEmail(email) }, { headers: { "cache-control": "no-store" } });
}

// "ordergo@gmail.com" -> "or*****@gmail.com"
function maskEmail(email: string) {
    const [name, domain] = email.split("@");
    const shown = name.slice(0, 2);
    return `${shown}${"*".repeat(Math.max(name.length - shown.length, 3))}@${domain}`;
}

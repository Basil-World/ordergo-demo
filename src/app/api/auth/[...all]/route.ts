import { handler } from "@/lib/auth/auth-server";

// Passes the visitor's IP on to Convex so sign-in rate limits are per
// visitor rather than shared by everyone (see convex/auth.ts). The header
// name contains AUTH_PROXY_SECRET, which must match the Convex deployment.
const secret = process.env.AUTH_PROXY_SECRET;
const clientIpHeader =
    secret && /^[A-Za-z0-9_-]{16,}$/.test(secret) ? `x-ordergo-client-ip-${secret.toLowerCase()}` : null;

function withClientIp(request: Request): Request {
    if (!clientIpHeader) return request;
    const headers = new Headers(request.headers);
    for (const name of [...headers.keys()]) {
        if (name.startsWith("x-ordergo-client-ip")) headers.delete(name);
    }
    // Vercel and most hosts set x-forwarded-for to the real client IP.
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
    if (ip) headers.set(clientIpHeader, ip);
    return new Request(request.url, {
        method: request.method,
        headers,
        body: request.body,
        signal: request.signal,
        // Needed by Node when forwarding a streamed body.
        duplex: "half",
    } as RequestInit);
}

export const GET = (request: Request) => handler.GET(withClientIp(request));
export const POST = (request: Request) => handler.POST(withClientIp(request));

// Passes the visitor's IP on to Convex so sign-in rate limits are per
// visitor rather than shared by everyone (see convex/auth.ts). The header
// name contains AUTH_PROXY_SECRET, which must match the Convex deployment.
const secret = process.env.AUTH_PROXY_SECRET;
const clientIpHeader =
    secret && /^[A-Za-z0-9_-]{16,}$/.test(secret) ? `x-ordergo-client-ip-${secret.toLowerCase()}` : null;

// Copy of `headers` with the visitor's IP in the trusted header (and any
// header claiming to be it removed).
export function headersWithClientIp(source: Headers): Headers {
    const headers = new Headers(source);
    for (const name of [...headers.keys()]) {
        if (name.startsWith("x-ordergo-client-ip")) headers.delete(name);
    }
    if (!clientIpHeader) return headers;
    // Vercel and most hosts set x-forwarded-for to the real client IP.
    const ip = source.get("x-forwarded-for")?.split(",")[0]?.trim() || source.get("x-real-ip");
    if (ip) headers.set(clientIpHeader, ip);
    return headers;
}

export function withClientIp(request: Request): Request {
    if (!clientIpHeader) return request;
    return new Request(request.url, {
        method: request.method,
        headers: headersWithClientIp(request.headers),
        body: request.body,
        signal: request.signal,
        // Needed by Node when forwarding a streamed body.
        duplex: "half",
    } as RequestInit);
}

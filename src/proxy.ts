import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Cheap gate for /manage: only checks that a Better Auth session cookie is
// present. The Convex adapter does not support Better Auth's cookie cache, so
// the session itself is validated by Convex (permissions.ts) and the pages.
export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    if (pathname.startsWith("/manage")) {
        if (!getSessionCookie(request)) {
            const loginUrl = new URL("/login", request.url);
            loginUrl.searchParams.set("redirect", pathname);
            return NextResponse.redirect(loginUrl);
        }
    }
    return NextResponse.next();
}

export const config = {
    matcher: ["/manage/:path*"],
};

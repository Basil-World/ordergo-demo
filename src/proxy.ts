import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCookieCache } from "better-auth/cookies";
import { SUPER_ADMINS } from "../super-admin";

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    // console.log("MIDDLE")
    if (pathname.startsWith("/manage")) {
        const session = await getCookieCache(request);
        // console.log(session);
        if (!session) {
            const loginUrl = new URL("/login", request.url);
            loginUrl.searchParams.set("redirect", pathname);
            return NextResponse.redirect(loginUrl);
        }

        const email = session.user?.email;

        // super admins can access any admin route
        if (email && SUPER_ADMINS.includes(email)) {
            return NextResponse.next();
        }

        // for non-super-admins, allow through middleware
        // page-level checks will validate restaurant-specific permissions
        return NextResponse.next();
    }
    
    return NextResponse.next();
}

export const config = {
    matcher: ["/manage/:path*"],
};

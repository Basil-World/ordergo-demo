import { handler } from "@/lib/auth/auth-server";
import { withClientIp } from "@/lib/auth/client-ip";

export const GET = (request: Request) => handler.GET(withClientIp(request));
export const POST = (request: Request) => handler.POST(withClientIp(request));

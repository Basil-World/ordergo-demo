import { ConvexError } from "convex/values";

// Readable text for an error thrown by a Convex function. ConvexError carries
// the message as data; other server errors arrive wrapped as
// "[CONVEX ...] Uncaught Error: <message>\n  at ...".
export function convexErrorText(e: unknown, fallback: string): string {
    if (e instanceof ConvexError && typeof e.data === "string") return e.data;
    if (e instanceof Error && e.message) {
        const match = e.message.match(/Uncaught (?:Convex)?Error:\s*([^\n]*)/);
        return match ? match[1] : e.message;
    }
    return fallback;
}

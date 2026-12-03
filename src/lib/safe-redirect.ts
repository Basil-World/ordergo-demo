// Only same-site paths, so ?redirect= cannot send people to another site.
export function safeRedirect(value: string | null | undefined, fallback = "/manage") {
    if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
    return value;
}

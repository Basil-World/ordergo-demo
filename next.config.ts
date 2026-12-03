import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Origins of this app's Convex deployment, for the Content Security Policy.
// Falls back to any Convex Cloud deployment if the URLs are not set at build.
function origin(url: string | undefined, fallback: string) {
  try {
    return url ? new URL(url).origin : fallback;
  } catch {
    return fallback;
  }
}
const convexCloud = origin(process.env.NEXT_PUBLIC_CONVEX_URL, "https://*.convex.cloud");
const convexSite = origin(process.env.NEXT_PUBLIC_CONVEX_SITE_URL, "https://*.convex.site");
const convexSocket = convexCloud.replace(/^https:/, "wss:");
// Sentry's ingest host, only when error reporting is configured.
const sentryIngest = origin(process.env.NEXT_PUBLIC_SENTRY_DSN, "");

// 'unsafe-inline' scripts: Next.js and the theme script are inline; moving to
// nonces would make every page dynamic. 'unsafe-eval' only in dev (HMR).
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${convexCloud} ${convexSite} https://images.unsplash.com https://api.qrserver.com`,
  "font-src 'self' data:",
  `connect-src 'self' ${convexCloud} ${convexSocket} ${convexSite}${sentryIngest ? ` ${sentryIngest}` : ""}${isDev ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.convex.cloud",
      },
      {
        protocol: "https",
        hostname: "**.convex.site",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          // Browsers ignore this over plain http, so it is safe in dev too.
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

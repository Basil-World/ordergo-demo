import { describe, expect, it } from "vitest";
import { DEMO_SUPER_ADMIN, SUPER_ADMINS, isSuperAdminEmail } from "../super-admin";
import { isDemoEmail } from "../convex/lib/demoAccounts";
import { safeRedirect } from "../src/lib/safe-redirect";

describe("isSuperAdminEmail", () => {
  it("matches real super admins regardless of case or spaces", () => {
    const [admin] = SUPER_ADMINS;
    expect(isSuperAdminEmail(admin, false)).toBe(true);
    expect(isSuperAdminEmail(`  ${admin.toUpperCase()} `, false)).toBe(true);
  });

  it("treats the demo super admin as one only in demo mode", () => {
    expect(isSuperAdminEmail(DEMO_SUPER_ADMIN, true)).toBe(true);
    expect(isSuperAdminEmail(DEMO_SUPER_ADMIN, false)).toBe(false);
  });

  it("rejects everyone else", () => {
    expect(isSuperAdminEmail("someone@example.com", true)).toBe(false);
    expect(isSuperAdminEmail(undefined, true)).toBe(false);
  });
});

describe("isDemoEmail", () => {
  it("matches only the demo domain", () => {
    expect(isDemoEmail("Owner@OrderGo.Demo")).toBe(true);
    expect(isDemoEmail("owner@ordergo.demo.evil.com")).toBe(false);
    expect(isDemoEmail("owner@example.com")).toBe(false);
    expect(isDemoEmail(null)).toBe(false);
  });
});

describe("safeRedirect", () => {
  it("allows same-site paths", () => {
    expect(safeRedirect("/manage/abc/orders")).toBe("/manage/abc/orders");
  });

  it("refuses other sites and falls back to /manage", () => {
    for (const value of ["https://evil.example.com", "//evil.example.com", "/\\evil.example.com", "javascript:alert(1)", "", null]) {
      expect(safeRedirect(value)).toBe("/manage");
    }
  });
});

describe("scrubUrl", async () => {
  const { scrubUrl } = await import("../src/lib/sentry-scrub");
  it("removes one-time tokens from URLs", () => {
    expect(scrubUrl("https://app.example.com/reset-password?token=abc123&x=1")).toBe(
      "https://app.example.com/reset-password?token=[removed]&x=1"
    );
    expect(scrubUrl("/api/auth/callback/google?state=s1&code=c2")).toBe(
      "/api/auth/callback/google?state=[removed]&code=[removed]"
    );
    expect(scrubUrl("/manage/abc/orders")).toBe("/manage/abc/orders");
  });
});

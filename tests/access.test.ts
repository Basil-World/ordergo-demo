import { describe, expect, it } from "vitest";
import { SUPER_ADMINS, isSuperAdminEmail } from "../super-admin";
import { safeRedirect } from "../src/lib/safe-redirect";

describe("isSuperAdminEmail", () => {
  it("matches the super admins regardless of case or spaces", () => {
    const [admin] = SUPER_ADMINS;
    expect(isSuperAdminEmail(admin)).toBe(true);
    expect(isSuperAdminEmail(`  ${admin.toUpperCase()} `)).toBe(true);
  });

  it("rejects everyone else, including the old demo account", () => {
    expect(isSuperAdminEmail("someone@example.com")).toBe(false);
    expect(isSuperAdminEmail("superadmin@ordergo.demo")).toBe(false);
    expect(isSuperAdminEmail(undefined)).toBe(false);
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

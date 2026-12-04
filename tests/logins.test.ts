import { describe, expect, it } from "vitest";
import { mayChangeExistingLogin, placeholderEmail } from "../convex/lib/logins";

describe("mayChangeExistingLogin", () => {
  it("allows the placeholder login made for a staff row", () => {
    expect(mayChangeExistingLogin(placeholderEmail("abc123"), undefined, "cook1")).toBe(true);
  });

  it("allows the login whose username is saved on the staff row", () => {
    expect(mayChangeExistingLogin("cook@example.com", "cook1", "cook1")).toBe(true);
  });

  it("refuses someone's own account added as staff (no username saved)", () => {
    expect(mayChangeExistingLogin("owner@example.com", undefined, undefined)).toBe(false);
    expect(mayChangeExistingLogin("owner@example.com", undefined, "owner")).toBe(false);
  });

  it("refuses when the saved username does not match the account", () => {
    expect(mayChangeExistingLogin("owner@example.com", "cook1", "owner")).toBe(false);
    expect(mayChangeExistingLogin("owner@example.com", "cook1", undefined)).toBe(false);
  });

  it("does not treat look-alike domains as placeholders", () => {
    expect(mayChangeExistingLogin("x@no-email.ordergo.app.evil.com", undefined, undefined)).toBe(false);
  });
});

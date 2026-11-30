import { describe, expect, it } from "vitest";
import { totpAt } from "../lib/mfa.ts";
import { totp } from "../scripts/lib/e2e-auth.mjs";

describe("helper TOTP untuk E2E/CI", () => {
  it("menghasilkan kode yang sama dengan lib/mfa", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const now = Date.UTC(2026, 10, 30, 3, 0, 0);
    const counter = Math.floor(now / 1000 / 30);

    expect(totp(secret, now)).toBe(totpAt(secret, counter));
    expect(totp(secret, now)).toMatch(/^\d{6}$/);
  });
});

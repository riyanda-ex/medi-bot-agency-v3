import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  mfaRequired: vi.fn(() => false),
  auditFailure: vi.fn(),
  logWarn: vi.fn()
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.findUnique, update: mocks.update }
  }
}));

vi.mock("@/lib/env", () => ({
  assertSecureEnvironment: vi.fn(() => ({
    production: false,
    outboundAllowed: false,
    approvalRequired: true,
    mfaRequiredForPrivileged: true,
    queueMode: "sync",
    rateLimitMode: "memory"
  })),
  isMfaRequiredForPrivileged: mocks.mfaRequired
}));

vi.mock("@/lib/audit", () => ({
  getRequestIp: vi.fn(() => "127.0.0.1"),
  recordAuthFailure: mocks.auditFailure
}));

vi.mock("@/lib/logger", () => ({
  logger: { warn: mocks.logWarn, error: mocks.logWarn, info: mocks.logWarn }
}));

import { authConfig } from "@/lib/auth";
import { isMfaRequiredForPrivileged } from "@/lib/env";
import { isPrivilegedRole } from "@/lib/rbac";
import { getProxySessionState, isProxySessionValid } from "@/lib/sessionGuard";

const jwtCallback = authConfig.callbacks?.jwt as unknown as (
  args: Record<string, unknown>
) => Promise<Record<string, unknown>>;
const sessionCallback = authConfig.callbacks?.session as unknown as (
  args: Record<string, unknown>
) => Promise<{ user: Record<string, unknown> }>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.mfaRequired.mockReturnValue(true);
});

describe("MFA wajib untuk peran privileged", () => {
  it("hanya ADMIN/DOKTER yang termasuk privileged", () => {
    expect(isPrivilegedRole("ADMIN")).toBe(true);
    expect(isPrivilegedRole("DOKTER")).toBe(true);
    expect(isPrivilegedRole("PERAWAT")).toBe(false);
    expect(isPrivilegedRole("PASIEN")).toBe(false);
    expect(isPrivilegedRole(" ADMIN ")).toBe(false);
    expect(isPrivilegedRole(undefined)).toBe(false);
  });

  it("flag env mengikuti mode produksi atau opt-in eksplisit", () => {
    expect(isMfaRequiredForPrivileged()).toBe(true);
    mocks.mfaRequired.mockReturnValue(false);
    expect(isMfaRequiredForPrivileged()).toBe(false);
  });

  it("proxy menandai ADMIN tanpa MFA sebagai pending, bukan sesi invalid", async () => {
    mocks.findUnique.mockResolvedValue({
      role: "ADMIN",
      status: "AKTIF",
      tokenVersion: 0,
      mfaEnabled: false
    });
    const state = await getProxySessionState({ sub: "u1", tokenVersion: 0 });
    expect(state).toEqual({ valid: true, role: "ADMIN", mfaPending: true });
    expect(await isProxySessionValid({ sub: "u1", tokenVersion: 0 })).toBe(true);
  });

  it("proxy tidak menandai pending bila MFA aktif atau peran non-privileged", async () => {
    mocks.findUnique.mockResolvedValueOnce({
      role: "DOKTER",
      status: "AKTIF",
      tokenVersion: 0,
      mfaEnabled: true
    });
    expect((await getProxySessionState({ sub: "u1", tokenVersion: 0 })).mfaPending).toBe(false);

    mocks.findUnique.mockResolvedValueOnce({
      role: "PERAWAT",
      status: "AKTIF",
      tokenVersion: 0,
      mfaEnabled: false
    });
    expect((await getProxySessionState({ sub: "u2", tokenVersion: 0 })).mfaPending).toBe(false);
  });

  it("token dan session membawa klaim MFA dari database", async () => {
    mocks.findUnique.mockResolvedValue({
      role: "ADMIN",
      status: "AKTIF",
      tokenVersion: 0,
      patientId: null,
      doctorId: null,
      mfaEnabled: false
    });
    const token = await jwtCallback({
      token: { sub: "u1", tokenVersion: 0 },
      user: { id: "u1" }
    });
    expect(token.mfaRequired).toBe(true);
    expect(token.mfaEnrolled).toBe(false);

    const session = await sessionCallback({
      session: { user: {} },
      token
    });
    expect(session.user.mfaRequired).toBe(true);
    expect(session.user.mfaEnrolled).toBe(false);
  });

  it("tokenVersion lama dan peran non-privileged tidak mewarisi klaim MFA", async () => {
    mocks.findUnique.mockResolvedValueOnce({
      role: "ADMIN",
      status: "AKTIF",
      tokenVersion: 1,
      patientId: null,
      doctorId: null,
      mfaEnabled: true
    });
    const stale = await jwtCallback({
      token: { sub: "u1", tokenVersion: 0 },
      user: { id: "u1" }
    });
    expect(stale.invalid).toBe(true);
    expect(stale.mfaRequired).toBe(false);
    expect(stale.mfaEnrolled).toBe(false);

    mocks.findUnique.mockResolvedValueOnce({
      role: "PASIEN",
      status: "AKTIF",
      tokenVersion: 0,
      patientId: "p1",
      doctorId: null,
      mfaEnabled: false
    });
    const patient = await jwtCallback({
      token: { sub: "u2", tokenVersion: 0 },
      user: { id: "u2" }
    });
    expect(patient.mfaRequired).toBe(false);
    expect(patient.mfaEnrolled).toBe(false);
  });
});

import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { isMfaRequiredForPrivileged } from "@/lib/env";
import { isPrivilegedRole, normalizeRole } from "@/lib/rbac";

export interface ProxyTokenShape {
  sub?: string;
  role?: unknown;
  invalid?: unknown;
  tokenVersion?: number;
  mfaRequired?: unknown;
  mfaEnrolled?: unknown;
}

export interface ProxySessionState {
  valid: boolean;
  role: string;
  /** Peran privileged yang belum enrol MFA saat MFA wajib aktif. */
  mfaPending: boolean;
}

/**
 * `getToken()` di proxy hanya membaca cookie; callback JWT NextAuth tidak dijalankan di sana.
 * Karena itu status/role/tokenVersion/mfaEnabled harus diverifikasi ulang ke DB sebelum halaman
 * dibuka. Fail-closed bila DB bermasalah.
 */
export async function getProxySessionState(
  token: ProxyTokenShape | null
): Promise<ProxySessionState> {
  const denied: ProxySessionState = { valid: false, role: "TIDAK_AKTIF", mfaPending: false };
  if (!token || token.invalid === true || !token.sub) return denied;
  try {
    const user = await prisma.user.findUnique({
      where: { id: token.sub },
      select: { role: true, status: true, tokenVersion: true, mfaEnabled: true }
    });
    if (!user || user.status !== "AKTIF") return denied;
    if (user.tokenVersion !== (token.tokenVersion ?? 0)) return denied;
    const role = normalizeRole(user.role);
    return {
      valid: true,
      role,
      mfaPending: isMfaRequiredForPrivileged() && isPrivilegedRole(role) && !user.mfaEnabled
    };
  } catch {
    return denied;
  }
}

/** Kompatibilitas dengan pemanggil lama yang hanya butuh boolean. */
export async function isProxySessionValid(token: ProxyTokenShape | null): Promise<boolean> {
  return (await getProxySessionState(token)).valid;
}

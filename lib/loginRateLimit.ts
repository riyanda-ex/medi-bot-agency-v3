/** Kunci rate limit login sengaja dipisah per IP dan per email. */

export const LOGIN_WINDOW_MS = 5 * 60_000;
export const LOGIN_LIMIT = 8;
/** IP "unknown" dipakai bersama di dev; jangan sampai 8 gagalan mengunci semua akun. */
export const UNKNOWN_IP_LOGIN_LIMIT = 100;
/** Batas email lebih longgar: mencegah password spraying tanpa memberi attacker lockout. */
export const EMAIL_LOGIN_LIMIT = 30;

export interface LoginRateKey {
  key: string;
  limit: number;
  windowMs: number;
  scope: "ip" | "email";
}

export function loginRateKeys(email: string, ip: string): LoginRateKey[] {
  const normalizedEmail = email.trim().toLowerCase();
  const unknownIp = !ip || ip === "unknown";
  return [
    {
      key: unknownIp ? "login:unknown-ip" : `login:ip:${ip}`,
      limit: unknownIp ? UNKNOWN_IP_LOGIN_LIMIT : LOGIN_LIMIT,
      windowMs: LOGIN_WINDOW_MS,
      scope: "ip"
    },
    {
      key: `login:email:${normalizedEmail}`,
      limit: EMAIL_LOGIN_LIMIT,
      windowMs: LOGIN_WINDOW_MS,
      scope: "email"
    }
  ];
}

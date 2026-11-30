import { createHmac } from "node:crypto";

// Environment asli (CI/operator) menang; .env hanya mengisi yang belum ada.
export const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.E2E_PASSWORD;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function createCookieJar() {
  return new Map();
}

export function storeCookies(response, jar) {
  for (const raw of response.headers.getSetCookie()) {
    const pair = raw.split(";")[0];
    const separator = pair.indexOf("=");
    if (separator > 0) jar.set(pair.slice(0, separator), pair.slice(separator + 1));
  }
}

export function cookieHeader(jar) {
  return [...jar.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
}

export function authHeaders(jar) {
  // Browser mengirim Origin otomatis pada request mutasi; script harus menirunya
  // karena enforceSameOrigin aktif untuk semua endpoint cookie-auth.
  return { cookie: cookieHeader(jar), origin: BASE };
}

function base32Decode(input) {
  const normalized = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of normalized) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error("Secret TOTP tidak valid untuk E2E.");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** TOTP RFC 6238, 6 digit, SHA1, langkah 30 detik (sama dengan lib/mfa.ts). */
export function totp(secret, now = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const digest = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    (((digest[offset] & 0x7f) << 24) |
      ((digest[offset + 1] & 0xff) << 16) |
      ((digest[offset + 2] & 0xff) << 8) |
      (digest[offset + 3] & 0xff)) >>>
    0;
  return String(binary % 1_000_000).padStart(6, "0");
}

async function loginRaw(email, password, mfaCode) {
  const jar = createCookieJar();
  const csrfResponse = await fetch(`${BASE}/api/auth/csrf`, {
    headers: { cookie: cookieHeader(jar) }
  });
  storeCookies(csrfResponse, jar);
  const { csrfToken } = await csrfResponse.json();

  const body = new URLSearchParams({
    csrfToken,
    email,
    password,
    callbackUrl: BASE,
    json: "true"
  });
  if (mfaCode) body.set("mfaCode", mfaCode);

  const response = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      cookie: cookieHeader(jar)
    },
    body,
    redirect: "manual"
  });
  storeCookies(response, jar);
  if (!jar.has("authjs.session-token") && !jar.has("__Secure-authjs.session-token")) {
    return { jar: null, status: response.status };
  }
  return { jar, status: response.status };
}

export async function loginSession(email, password = PASSWORD) {
  if (!password) throw new Error("Password uji wajib diisi (E2E_PASSWORD).");
  const result = await loginRaw(email, password);
  if (!result.jar) throw new Error(`Login gagal untuk ${email} (status=${result.status}).`);
  return result.jar;
}

/**
 * Login akun privileged. Jika MFA wajib aktif dan akun belum enrol, daftarkan TOTP
 * sekali lalu login ulang memakai kode tersebut. Ini diperlukan karena production
 * runtime selalu memaksa MFA untuk ADMIN/DOKTER, termasuk di CI yang memakai build
 * produksi dengan seed throwaway.
 */
export async function ensurePrivilegedSession(email, password = PASSWORD) {
  if (!password) throw new Error("Password uji wajib diisi (E2E_PASSWORD).");

  let result = await loginRaw(email, password, process.env.E2E_MFA_CODE);
  if (!result.jar) throw new Error(`Login gagal untuk ${email} (status=${result.status}).`);

  const probe = await fetch(`${BASE}/api/patients`, { headers: authHeaders(result.jar) });
  if (probe.status === 200) return result.jar;
  if (probe.status !== 403) {
    throw new Error(`Probe akses ${email} gagal dengan status ${probe.status}.`);
  }

  const begin = await fetch(`${BASE}/api/me/mfa`, {
    method: "POST",
    headers: { ...authHeaders(result.jar), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "BEGIN" })
  });
  if (!begin.ok) {
    throw new Error(`MFA BEGIN gagal untuk ${email} (status=${begin.status}).`);
  }
  const setup = await begin.json();
  if (typeof setup.secret !== "string") {
    throw new Error(`MFA BEGIN tidak mengembalikan secret untuk ${email}.`);
  }

  const enable = await fetch(`${BASE}/api/me/mfa`, {
    method: "POST",
    headers: { ...authHeaders(result.jar), "Content-Type": "application/json" },
    body: JSON.stringify({ action: "ENABLE", code: totp(setup.secret) })
  });
  if (!enable.ok) {
    throw new Error(`MFA ENABLE gagal untuk ${email} (status=${enable.status}).`);
  }

  // ENABLE menaikkan tokenVersion, sehingga sesi lama dicabut. Login ulang memakai TOTP.
  result = await loginRaw(email, password, totp(setup.secret));
  if (!result.jar)
    throw new Error(`Login ulang MFA gagal untuk ${email} (status=${result.status}).`);

  const verified = await fetch(`${BASE}/api/patients`, { headers: authHeaders(result.jar) });
  if (verified.status !== 200) {
    throw new Error(`Verifikasi sesi MFA ${email} gagal (status=${verified.status}).`);
  }
  return result.jar;
}

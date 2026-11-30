/**
 * Pembantu audit untuk endpoint API.
 * Setiap akses (termasuk yang ditolak) tercatat: aktor, peran, waktu, target,
 * metod, path, IP, dan user agent. Kegagalan audit tidak menggagalkan respons.
 */

import { randomBytes } from "node:crypto";
import { BlockList, isIP } from "node:net";
import { auditAccess } from "@/agents/securityGuard";
import { normalizeRole, type Role } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export interface ApiAuditSession {
  user?: {
    id?: string;
    role?: unknown;
  };
}

export interface ApiAuditInput {
  request: Request;
  session: ApiAuditSession | null | undefined;
  action: string;
  targetPatientId?: string;
  detail?: string;
  requestId?: string;
}

interface ProxyTrust {
  wildcard: boolean;
  list: BlockList | null;
}

/** TRUST_PROXY menerima IP/CIDR proxy yang benar-benar kita kontrol. */
function proxyTrust(): ProxyTrust {
  const list = new BlockList();
  let wildcard = false;
  let validEntries = 0;

  for (const entry of (process.env.TRUST_PROXY ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)) {
    if (entry === "*") {
      wildcard = true;
      continue;
    }
    try {
      if (entry.includes("/")) {
        const [address, prefix] = entry.split("/");
        list.addSubnet(address, Number(prefix));
      } else if (isIP(entry)) {
        list.addAddress(entry);
      } else {
        continue;
      }
      validEntries += 1;
    } catch {
      // Entri tidak valid diabaikan; jangan pernah jatuh ke trust-all.
    }
  }

  return { wildcard, list: validEntries > 0 ? list : null };
}

type HeaderBag = Headers | Record<string, string | string[] | undefined>;

function headerValue(headers: HeaderBag, name: string): string | null {
  if (headers instanceof Headers) return headers.get(name);
  const raw = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(raw) ? (raw[0] ?? null) : (raw ?? null);
}

function normalizeIp(value: string | null | undefined): string | null {
  if (!value) return null;
  let candidate = value.trim();
  if (candidate.startsWith("[")) {
    const end = candidate.indexOf("]");
    if (end < 0) return null;
    candidate = candidate.slice(1, end);
  } else {
    const parts = candidate.split(":");
    if (parts.length === 2 && isIP(parts[0] ?? "")) candidate = parts[0] ?? "";
  }
  if (!candidate || candidate.length > 45 || !isIP(candidate)) return null;
  return candidate;
}

/**
 * Header forwarding hanya dipercaya bila TRUST_PROXY dikonfigurasi.
 *
 * - Kosong/invalid: semua header diabaikan ("unknown"), mencegah spoofing.
 * - IP/CIDR: X-Forwarded-For dibaca dari kanan ke kiri. Proxy yang benar
 *   mengkonfigurasi `proxy_add_x_forwarded_for` akan menambahkan IP klien nyata
 *   di ujung kanan (nilai ini tidak bisa dikontrol klien). Hop yang termasuk
 *   TRUST_PROXY dilewati; hop pertama di luar daftar itulah IP klien.
 * - "*": mempercayai XFF/X-Real-IP apa adanya. Hanya aman bila edge network
 *   menjamin header klien dihapus sebelum masuk ke aplikasi.
 */
export function getRequestIp(source: Request | HeaderBag): string {
  const headers = source instanceof Request ? source.headers : source;
  const trust = proxyTrust();

  if (trust.wildcard) {
    const forwarded = headerValue(headers, "x-forwarded-for");
    const firstHop = forwarded ? forwarded.split(",")[0] : null;
    return normalizeIp(firstHop) ?? normalizeIp(headerValue(headers, "x-real-ip")) ?? "unknown";
  }

  if (!trust.list) return "unknown";
  const forwarded = headerValue(headers, "x-forwarded-for");
  if (!forwarded) return "unknown";

  const hops = forwarded.split(",").map((hop) => normalizeIp(hop));
  let index = hops.length - 1;
  if (index < 0 || hops[index] === null) return "unknown";

  while (index >= 0 && hops[index] !== null && trust.list.check(hops[index] as string)) {
    index -= 1;
  }
  if (index < 0) return "unknown";
  return hops[index] as string;
}

export async function ensureSystemActor(): Promise<string> {
  const email = "system@medi-bot.local";
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Sistem Audit",
      role: "TIDAK_AKTIF",
      passwordHash: randomBytes(32).toString("hex")
    },
    select: { id: true }
  });
  return user.id;
}

export async function auditApiAccess(input: ApiAuditInput): Promise<void> {
  try {
    const actorId = input.session?.user?.id || (await ensureSystemActor());
    const anonymous = !input.session?.user?.id;
    const url = new URL(input.request.url);
    const userAgent = (input.request.headers.get("user-agent") ?? "").slice(0, 300);
    const role: Role | "ANONYMOUS" = anonymous
      ? "ANONYMOUS"
      : normalizeRole(input.session?.user?.role);

    await auditAccess({
      actorId,
      role,
      action: input.action,
      ip: getRequestIp(input.request),
      targetPatientId: input.targetPatientId,
      method: input.request.method,
      path: url.pathname,
      userAgent,
      detail: anonymous ? `AKSES_TANPA_SESI | ${input.detail ?? ""}` : input.detail
    });
  } catch (error) {
    console.error("[AUDIT] Gagal mencatat akses API:", (error as Error).message);
  }
}

/** Catat kegagalan login tanpa pernah menulis kata sandi. */
export async function recordAuthFailure(input: {
  email: string;
  ip: string;
  reason: "RATE_LIMITED" | "INVALID_CREDENTIALS" | "ACCOUNT_INACTIVE";
}): Promise<void> {
  try {
    const actorId = await ensureSystemActor();
    await auditAccess({
      actorId,
      role: "ANONYMOUS",
      action: "LOGIN_FAILED",
      ip: input.ip,
      method: "POST",
      path: "/api/auth/callback/credentials",
      userAgent: "-",
      detail: `email=${input.email} | alasan=${input.reason}`
    });
  } catch (error) {
    console.error("[AUDIT] Gagal mencatat kegagalan login:", (error as Error).message);
  }
}

/**
 * Gate konfigurasi produksi. Menjalankan pemeriksaan yang bisa dibuktikan dari
 * environment dan file yang tergenerate. Item yang butuh tindakan manusia
 * (SOP ditandatangani, DPA, KMS/SIEM, pentest) sengaja dicetak sebagai MANUAL:
 * script ini tidak pernah mengklaim item tersebut selesai.
 *
 *   npm run preflight:production
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { isIP } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  isInsecureSecret,
  isKnownCiSecret,
  isPlaceholderSecret,
  isProductionSecret
} from "../lib/env";

interface Result {
  errors: string[];
  warnings: string[];
  manual: string[];
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const result: Result = { errors: [], warnings: [], manual: [] };
const env = process.env;

function fail(label: string, detail: string): void {
  result.errors.push(`${label}: ${detail}`);
}

function warn(label: string, detail: string): void {
  result.warnings.push(`${label}: ${detail}`);
}

function strong(value: string | undefined): boolean {
  return isProductionSecret(value) && !isKnownCiSecret(value);
}

function checkSecret(label: string, value: string | undefined): void {
  if (!strong(value)) fail(label, "wajib acak, >=32 byte, bukan placeholder/DEV/CI");
  else if (isPlaceholderSecret(value)) fail(label, "masih placeholder");
  else if (isInsecureSecret(value)) fail(label, "mengandung penanda DEV/CI");
}

function checkHttpsUrl(label: string, value: string | undefined): void {
  if (!value) {
    fail(label, "wajib diisi");
    return;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    fail(label, "bukan URL yang valid");
    return;
  }
  if (url.protocol !== "https:") {
    fail(label, "wajib https://");
    return;
  }
  const host = url.hostname.toLowerCase();
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  const reserved =
    host === "example.com" ||
    host.endsWith(".example") ||
    host.endsWith(".test") ||
    host.endsWith(".invalid") ||
    host.endsWith(".localhost");
  if ((local || reserved) && env.PREFLIGHT_ALLOW_TEST_DOMAIN !== "1") {
    fail(label, `host ${host} bukan domain produksi nyata`);
  }
}

function isIpOrCidr(value: string): boolean {
  const [address, bits, ...extra] = value.split("/");
  if (extra.length > 0) return false;
  const version = isIP(address);
  if (version === 0) return false;
  if (bits === undefined) return true;
  const maximum = version === 4 ? 32 : 128;
  const prefix = Number(bits);
  return Number.isInteger(prefix) && prefix >= 0 && prefix <= maximum;
}

function isLoopbackHost(host: string): boolean {
  const normalized = host.toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "[::1]";
}

function hostOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

function expectedProvider(url: string): "sqlite" | "postgresql" | null {
  if (url.startsWith("file:")) return "sqlite";
  if (/^postgres(?:ql)?:\/\//i.test(url)) return "postgresql";
  return null;
}

async function generatedProvider(): Promise<string | null> {
  const marker = join(root, "generated", "prisma", "internal", "class.ts");
  const source = await readFile(marker, "utf8").catch(() => "");
  return source.match(/"activeProvider"\s*:\s*"([^"]+)"/)?.[1] ?? null;
}

async function main(): Promise<void> {
  // --- Runtime & origin -----------------------------------------------------
  if (env.NODE_ENV !== "production") fail("NODE_ENV", "wajib production");
  if (env.NEXT_PHASE === "phase-production-build") {
    warn("NEXT_PHASE", "preflight dijalankan saat build; jalankan juga saat runtime");
  }
  checkHttpsUrl("NEXTAUTH_URL", env.NEXTAUTH_URL);
  if (env.AUTH_URL) checkHttpsUrl("AUTH_URL", env.AUTH_URL);
  const authUrl = hostOf(env.AUTH_URL);
  const nextAuthUrl = hostOf(env.NEXTAUTH_URL);
  if (authUrl && nextAuthUrl && authUrl !== nextAuthUrl) {
    fail("AUTH_URL/NEXTAUTH_URL", "keduanya harus menunjuk host yang sama");
  }

  // --- Secrets --------------------------------------------------------------
  checkSecret("NEXTAUTH_SECRET/AUTH_SECRET", env.AUTH_SECRET ?? env.NEXTAUTH_SECRET);
  checkSecret("FIELD_ENCRYPTION_KEY", env.FIELD_ENCRYPTION_KEY);
  checkSecret("APP_SIGNING_KEY", env.APP_SIGNING_KEY);
  const secrets = [env.AUTH_SECRET, env.NEXTAUTH_SECRET, env.FIELD_ENCRYPTION_KEY];
  if (env.APP_SIGNING_KEY && secrets.some((key) => key?.trim() === env.APP_SIGNING_KEY?.trim())) {
    fail("APP_SIGNING_KEY", "tidak boleh sama dengan auth/field key");
  }
  if (
    env.METRICS_ENABLED !== "false" &&
    (!env.METRICS_TOKEN ||
      isPlaceholderSecret(env.METRICS_TOKEN) ||
      isInsecureSecret(env.METRICS_TOKEN))
  ) {
    fail(
      "METRICS_TOKEN",
      "isi dari secret manager atau set METRICS_ENABLED=false bila scrape tidak dipakai"
    );
  }

  // --- Safety flags ---------------------------------------------------------
  if (env.SYNC_MODE !== "false") fail("SYNC_MODE", "wajib false di produksi");
  if (env.REQUIRE_HUMAN_APPROVAL !== "true") fail("REQUIRE_HUMAN_APPROVAL", "wajib true");
  if (env.REQUIRE_MFA_FOR_PRIVILEGED !== "true") {
    fail("REQUIRE_MFA_FOR_PRIVILEGED", "wajib true (MFA ADMIN/DOKTER)");
  }
  if (env.ALLOW_REAL_OUTBOUND === "true" && env.PREFLIGHT_ALLOW_REAL_OUTBOUND !== "1") {
    fail(
      "ALLOW_REAL_OUTBOUND",
      "true hanya dengan approval tertulis dan PREFLIGHT_ALLOW_REAL_OUTBOUND=1"
    );
  }
  const seedFlag = env.ALLOW_DESTRUCTIVE_SEED ?? "";
  if (seedFlag !== "" && seedFlag !== "0" && seedFlag !== "false") {
    fail("ALLOW_DESTRUCTIVE_SEED", "wajib kosong/0/false di produksi");
  }
  if (env.SEED_ADMIN_PASSWORD) fail("SEED_ADMIN_PASSWORD", "tidak boleh ada di produksi");
  if (env.ALLOW_INSECURE_MEMORY_RATE_LIMIT === "true") {
    fail("ALLOW_INSECURE_MEMORY_RATE_LIMIT", "tidak boleh true di produksi");
  }

  // --- Email & proxy --------------------------------------------------------
  if (!env.SMTP_HOST) fail("SMTP_HOST", "wajib diisi untuk reset kata sandi");
  const smtpPort = Number(env.SMTP_PORT ?? 587);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    fail("SMTP_PORT", "harus port 1-65535");
  }
  if (!env.SMTP_FROM) fail("SMTP_FROM", "wajib diisi");
  if ((!env.SMTP_USER || !env.SMTP_PASS) && env.SMTP_ALLOW_NO_AUTH !== "1") {
    fail("SMTP_USER/SMTP_PASS", "wajib diisi, atau set SMTP_ALLOW_NO_AUTH=1 untuk relay internal");
  }
  const proxies = (env.TRUST_PROXY ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (proxies.length === 0) fail("TRUST_PROXY", "wajib berisi IP/CIDR proxy terpercaya");
  else if (proxies.some((entry) => entry === "*")) fail("TRUST_PROXY", "tidak boleh * di produksi");
  else if (proxies.some((entry) => !isIpOrCidr(entry))) {
    fail("TRUST_PROXY", "memuat nilai yang bukan IP/CIDR");
  }

  // --- Datastore & queue ----------------------------------------------------
  if (env.RATE_LIMIT_MODE !== "redis") fail("RATE_LIMIT_MODE", "wajib redis di produksi");
  if (!env.REDIS_URL) fail("REDIS_URL", "wajib diisi di produksi");
  if (env.QUEUE_MODE !== "redis") fail("QUEUE_MODE", "wajib redis untuk worker terpisah");
  if (env.RATE_LIMIT_REDIS_URL && !/^rediss?:\/\//i.test(env.RATE_LIMIT_REDIS_URL)) {
    fail("RATE_LIMIT_REDIS_URL", "harus redis:// atau rediss://");
  }
  if (env.REDIS_URL) {
    let redis: URL;
    try {
      redis = new URL(env.REDIS_URL);
    } catch {
      fail("REDIS_URL", "bukan URL yang valid");
      redis = new URL("redis://invalid");
    }
    if (!/^rediss?:$/.test(redis.protocol)) fail("REDIS_URL", "harus redis:// atau rediss://");
    const hasPassword = Boolean(redis.password || env.REDIS_PASSWORD || env.REDIS_PASSWORD_FILE);
    if (!hasPassword) fail("REDIS_URL", "wajib memakai kata sandi/secret");
    if (
      !isLoopbackHost(redis.hostname) &&
      redis.protocol !== "rediss:" &&
      env.REDIS_TLS !== "true"
    ) {
      fail("REDIS_URL", "host non-lokal wajib rediss:// atau REDIS_TLS=true");
    }
  }
  if (env.POSTGRES_PASSWORD && isInsecureSecret(env.POSTGRES_PASSWORD)) {
    fail("POSTGRES_PASSWORD", "masih placeholder/DEV; pakai secret manager atau *_FILE");
  }
  const databaseUrl = env.DATABASE_URL ?? "";
  const provider = expectedProvider(databaseUrl);
  if (provider !== "postgresql") fail("DATABASE_URL", "produksi wajib postgresql://");
  else {
    const actual = await generatedProvider();
    if (actual !== "postgresql") {
      fail(
        "generated/prisma",
        `client ${actual ?? "belum ada"} tidak cocok; jalankan npm run prisma:generate:pg`
      );
    }
  }
  if (env.DATABASE_URL && /:[^:@/]+@/.test(env.DATABASE_URL)) {
    const credentials = env.DATABASE_URL.match(/:\/\/[^:@/]+:([^@/]+)@/)?.[1] ?? "";
    if (isInsecureSecret(decodeURIComponent(credentials))) {
      fail("DATABASE_URL", "kata sandi masih placeholder/DEV");
    }
  }

  // --- Manual evidence (tidak pernah dicentang otomatis) --------------------
  result.manual = [
    "TLS termination, DNS, dan firewall/private network sudah diverifikasi operator",
    "KMS/HSM untuk backup + restore drill tercatat; rotasi kunci diuji",
    "SIEM/WORM sink, retensi, dan aturan alert (401/403, approval, consent, restore, ready 503) aktif",
    "RBAC least-privilege dan CSP terhadap UI nyata ditinjau",
    `audit:verify mingguan + alert kegagalan; DLQ \`npm run queue:replay -- --list\` ditinjau`,
    "Dependency scanning/Dependabot dan penetration test eksternal selesai",
    "PDP/DPA provider ditandatangani; DSR 72 jam dan alur deletion/anonymization diuji",
    "Incident response + on-call alerting diaktifkan",
    "SOP klinik ditandatangani dan ambang triage divalidasi dokter/perawat (blocker eksternal)",
    "DPO/DPP ditunjuk dan validasi klinis dicatat (blocker eksternal)",
    "Change management: PR review, CI wajib, protected main, reviewer area sensitif"
  ];

  if (result.errors.length > 0) {
    console.error(`[PREFLIGHT] GAGAL: ${result.errors.length} item konfigurasi.`);
    for (const item of result.errors) console.error(`  [FAIL] ${item}`);
  }
  for (const item of result.warnings) console.warn(`  [WARN] ${item}`);
  for (const item of result.manual) console.log(`  [MANUAL] ${item}`);

  if (result.errors.length > 0) process.exit(1);
  console.log(
    `[PREFLIGHT] OK untuk konfigurasi yang dapat diverifikasi otomatis. ${result.manual.length} item manual wajib dibuktikan operator.`
  );
}

main().catch((error: Error) => {
  console.error(`[PREFLIGHT] ${error.message}`);
  process.exit(1);
});

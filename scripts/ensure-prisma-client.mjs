/**
 * Pastikan client Prisma yang tergenerate sesuai DATABASE_URL.
 *
 * `prisma:generate` (SQLite) dan `prisma:generate:pg` (PostgreSQL) menulis ke
 * folder yang sama. Tanpa pemeriksaan ini, peralihan env bisa membuat adapter
 * SQLite bertemu client PostgreSQL (atau sebaliknya). Script ini dipanggil
 * lewat hook npm sebelum dev/verify/e2e/worker dan tidak boleh dipanggil dari
 * dalam `prisma:generate`/`prisma:generate:pg` (recursive).
 */
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const marker = join(root, "generated", "prisma", "internal", "class.ts");

const url = process.env.DATABASE_URL ?? "";
const expected = url.startsWith("file:")
  ? "sqlite"
  : /^postgres(?:ql)?:\/\//i.test(url)
    ? "postgresql"
    : null;

if (!expected) {
  throw new Error(`DATABASE_URL tidak dikenali: ${url || "(kosong)"}`);
}

const generated = await readFile(marker, "utf8").catch(() => "");
const current = generated.match(/"activeProvider"\s*:\s*"([^"]+)"/)?.[1] ?? null;

if (current === expected) {
  console.log(`[PRISMA] client ${expected} sudah sesuai DATABASE_URL.`);
  process.exit(0);
}

const task = expected === "sqlite" ? "prisma:generate" : "prisma:generate:pg";
console.log(
  `[PRISMA] DATABASE_URL=${expected}, client=${current ?? "belum ada"}; regenerate via npm run ${task}...`
);

// npm menambahkan direktori Node-nya sendiri ke PATH saat menjalankan script.
// Memanggil `npm.cmd` lagi bisa kembali ke Node yang berbeda dari process ini.
// `npm_execpath` + `process.execPath` menjaga satu runtime yang sama.
const npmCli = process.env.npm_execpath;
if (npmCli && /\.(?:js|cjs|mjs)$/i.test(npmCli)) {
  execFileSync(process.execPath, [npmCli, "run", task], { cwd: root, stdio: "inherit" });
} else {
  execFileSync(npmCli ?? (process.platform === "win32" ? "npm.cmd" : "npm"), ["run", task], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32"
  });
}

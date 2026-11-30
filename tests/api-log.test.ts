import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma";
import { purgeOldApiLogs } from "../lib/apiLog";

const original = {
  API_LOG_PURGE_ENABLED: process.env.API_LOG_PURGE_ENABLED,
  API_LOG_RETENTION_DAYS: process.env.API_LOG_RETENTION_DAYS
};

afterEach(async () => {
  await prisma.apiLog.deleteMany({ where: { requestId: { startsWith: "purge-test-" } } });
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Retensi log API", () => {
  it("purge bisa dimatikan lewat env", async () => {
    process.env.API_LOG_PURGE_ENABLED = "false";
    const result = await purgeOldApiLogs();
    expect(result.deleted).toBe(0);
  });

  it("purge menghapus baris yang lebih tua dari retensi", async () => {
    process.env.API_LOG_PURGE_ENABLED = "true";
    process.env.API_LOG_RETENTION_DAYS = "1";
    await prisma.apiLog.create({
      data: {
        requestId: `purge-test-${Date.now()}`,
        method: "GET",
        path: "/api/health",
        statusCode: 200,
        durationMs: 1,
        createdAt: new Date(Date.now() - 3 * 86_400_000)
      }
    });
    const result = await purgeOldApiLogs();
    expect(result.deleted).toBeGreaterThanOrEqual(1);
    expect(Date.parse(result.cutoff)).toBeLessThan(Date.now());
  });
});

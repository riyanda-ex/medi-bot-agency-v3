import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": root
    }
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "fixes/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      reportsDirectory: "coverage",
      include: ["lib/**/*.ts", "agents/**/*.ts"],
      exclude: ["**/*.d.ts", "**/*.test.ts"],
      thresholds: {
        // Baseline hardening: 22/29/22/23 -> 35/42/35/32 -> 39/44/38/37.
        // Bug RBAC, approval replay, dan duplikasi triase tidak lagi lolos diam-diam.
        lines: 39,
        functions: 44,
        statements: 38,
        branches: 37
      }
    }
  }
});

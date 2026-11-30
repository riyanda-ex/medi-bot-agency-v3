export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Guard produksi dijalankan sekali saat server starts, bukan hanya saat login.
  // NEXT_PHASE=phase-production-build membuat isProductionRuntime() false saat build.
  const { assertSecureEnvironment } = await import("./lib/env");
  assertSecureEnvironment();

  if (process.env.ENABLE_SCHEDULER !== "true") return;
  const { startScheduler } = await import("./agents/orchestrator");
  startScheduler();
}

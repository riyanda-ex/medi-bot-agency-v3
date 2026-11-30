import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma";
import { encryptField, fieldHash, maskNik } from "../lib/crypto";
import { checkRedPatients } from "../agents/orchestrator";

const original = {
  ALLOW_REAL_OUTBOUND: process.env.ALLOW_REAL_OUTBOUND,
  SYNC_MODE: process.env.SYNC_MODE,
  REQUIRE_HUMAN_APPROVAL: process.env.REQUIRE_HUMAN_APPROVAL
};
const runId = `orchestrator-test-${Date.now()}`;
let patientId = "";
let triageLogId = "";

beforeAll(async () => {
  process.env.ALLOW_REAL_OUTBOUND = "false";
  process.env.SYNC_MODE = "true";
  process.env.REQUIRE_HUMAN_APPROVAL = "true";

  const nik = `990000000000${String(Date.now()).slice(-4)}`;
  const patient = await prisma.patient.create({
    data: {
      nikEncrypted: encryptField(nik),
      nikHash: fieldHash(nik),
      nikMasked: maskNik(nik),
      name: "Pasien Uji Orkestrator",
      birthDate: new Date("1990-01-01T00:00:00.000Z"),
      address: "Jl. Uji No. 1",
      phoneEncrypted: encryptField("081234567890"),
      allergies: "-"
    }
  });
  patientId = patient.id;

  const log = await prisma.triageLog.create({
    data: {
      patientId,
      level: "MERAH",
      reasons: JSON.stringify(["TEKANAN_DARAH_TINGGI"]),
      score: 90,
      dataComplete: true,
      source: "ORCHESTRATOR_TEST"
    }
  });
  triageLogId = log.id;
});

afterAll(async () => {
  await prisma.urgentCall.deleteMany({ where: { patientId } });
  await prisma.triageLog.deleteMany({ where: { patientId } });
  await prisma.agentLog.deleteMany({ where: { runId: { startsWith: runId } } });
  await prisma.patient.delete({ where: { id: patientId } });
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Orkestrator MERAH tanpa duplikasi triase", () => {
  it("menindaklanjuti log MERAH yang ada tanpa membuat TriageLog baru", async () => {
    const before = await prisma.triageLog.count({ where: { patientId } });

    const first = await checkRedPatients(runId);
    const after = await prisma.triageLog.count({ where: { patientId } });
    const calls = await prisma.urgentCall.count({ where: { triageLogId } });

    expect(before).toBe(1);
    expect(after).toBe(1);
    expect(calls).toBe(4);
    expect(first.found).toBeGreaterThanOrEqual(1);
    expect(first.logged).toBeGreaterThanOrEqual(1);
  });

  it("tidak mengulang follow-up untuk log yang sama", async () => {
    const second = await checkRedPatients(`${runId}-second`);
    const calls = await prisma.urgentCall.count({ where: { triageLogId } });

    expect(second.logged).toBe(0);
    expect(calls).toBe(4);
  });
});

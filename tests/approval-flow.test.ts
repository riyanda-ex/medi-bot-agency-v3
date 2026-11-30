import { afterAll, beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { createApproval, verifyApproval } from "../lib/approval";
import { dispatchDueNotifications, sendApprovedNotification } from "../agents/engagement";

const EMAIL = "approval-flow-test@example.com";
const originalEnv = {
  REQUIRE_HUMAN_APPROVAL: process.env.REQUIRE_HUMAN_APPROVAL,
  ALLOW_REAL_OUTBOUND: process.env.ALLOW_REAL_OUTBOUND,
  SYNC_MODE: process.env.SYNC_MODE
};
let approverId = "";

beforeAll(async () => {
  process.env.REQUIRE_HUMAN_APPROVAL = "true";
  process.env.SYNC_MODE = "true";
  process.env.ALLOW_REAL_OUTBOUND = "false";
  const passwordHash = await bcrypt.hash("approval-flow-test-password", 10);
  const user = await prisma.user.upsert({
    where: { email: EMAIL },
    update: { role: "DOKTER", status: "AKTIF" },
    create: { email: EMAIL, name: "Approval Test", role: "DOKTER", passwordHash }
  });
  approverId = user.id;
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { actorId: approverId } });
  await prisma.notification.deleteMany({ where: { template: "APPROVAL_PROBE" } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

async function makeApproval(
  scope: "REPORT" | "NOTIFICATION",
  resourceId: string,
  channels: string[]
) {
  return createApproval({
    scope,
    resourceId,
    approverId,
    role: "DOKTER",
    channels
  });
}

describe("Approval sekali pakai dan alur notifikasi", () => {
  it("approval tidak bisa di-replay untuk aksi yang sama", async () => {
    const resourceId = `report-${Date.now()}`;
    const approval = await makeApproval("REPORT", resourceId, ["EMAIL"]);
    const options = { channels: ["EMAIL"], actionKey: "email:probe" };

    const first = await verifyApproval(approval.approvalId, "REPORT", resourceId, options);
    const replay = await verifyApproval(approval.approvalId, "REPORT", resourceId, options);

    expect(first.ok).toBe(true);
    expect(replay.ok).toBe(false);
    expect(replay.reason).toContain("sudah dipakai");
  });

  it("satu approval masih sah untuk actionKey berbeda, tapi kanal salah ditolak", async () => {
    const resourceId = `report-${Date.now()}`;
    const approval = await makeApproval("REPORT", resourceId, ["EMAIL"]);

    const emailOnly = await verifyApproval(approval.approvalId, "REPORT", resourceId, {
      channels: ["EMAIL"],
      actionKey: "email:a"
    });
    const otherAction = await verifyApproval(approval.approvalId, "REPORT", resourceId, {
      channels: ["EMAIL"],
      actionKey: "email:b"
    });
    const wrongChannel = await verifyApproval(approval.approvalId, "REPORT", resourceId, {
      channels: ["WHATSAPP"],
      actionKey: "wa:a"
    });

    expect(emailOnly.ok).toBe(true);
    expect(otherAction.ok).toBe(true);
    expect(wrongChannel.ok).toBe(false);
  });

  it("notifikasi yang menunggu approval bisa dikirim dengan approval NOTIFICATION", async () => {
    process.env.ALLOW_REAL_OUTBOUND = "true";
    const patient = await prisma.patient.findFirst({ select: { id: true } });
    expect(patient).not.toBeNull();

    const notification = await prisma.notification.create({
      data: {
        patientId: patient!.id,
        channel: "WHATSAPP",
        template: "APPROVAL_PROBE",
        payload: "Pengingat uji approval.",
        status: "SCHEDULED",
        scheduledAt: new Date(Date.now() - 1000)
      }
    });

    const due = await dispatchDueNotifications();
    expect(due.pendingApproval).toBeGreaterThanOrEqual(1);

    const waiting = await prisma.notification.findUnique({ where: { id: notification.id } });
    expect(waiting?.status).toBe("NEEDS_APPROVAL");

    const approval = await makeApproval("NOTIFICATION", notification.id, ["WHATSAPP"]);
    const result = await sendApprovedNotification({
      notificationId: notification.id,
      approvalId: approval.approvalId
    });
    expect(result.ok).toBe(true);
    expect(result.status).toBe("SENT");

    const sent = await prisma.notification.findUnique({ where: { id: notification.id } });
    expect(sent?.status).toBe("SENT");
    expect(sent?.approvalId).toBe(approval.approvalId);

    const replay = await verifyApproval(approval.approvalId, "NOTIFICATION", notification.id, {
      channels: ["WHATSAPP"],
      actionKey: "notification-send"
    });
    expect(replay.ok).toBe(false);
  });
});

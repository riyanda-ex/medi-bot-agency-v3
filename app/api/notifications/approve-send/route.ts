import { NextResponse } from "next/server";
import { z } from "zod";
import { canApproveOutbound, type Role } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { createApproval } from "@/lib/approval";
import { createApiContext, deny, guardOrigin, guardRateLimit, ok } from "@/lib/apiRoute";
import { auditApiAccess } from "@/lib/audit";
import { sendApprovedNotification } from "@/agents/engagement";

const bodySchema = z.object({
  notificationId: z.string().min(1),
  approvalId: z.string().min(1).optional()
});

/**
 * Jalur resmi notifikasi NEEDS_APPROVAL: approval ditandatangani, dikonsumsi
 * sekali, lalu pesan dikirim (mock by default). Tidak ada status menggantung.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const ctx = await createApiContext(request, "/api/notifications/approve-send");
  const originBlocked = guardOrigin(ctx);
  if (originBlocked) return originBlocked;

  if (!canApproveOutbound(ctx.role as Role) || ctx.sessionInvalid || !ctx.userId) {
    return deny(
      ctx,
      403,
      "Akses ditolak: pengiriman notifikasi hanya untuk DOKTER/ADMIN.",
      "NOTIFICATION_SEND_DENIED",
      `Peran ${ctx.role} mencoba mengirim notifikasi.`
    );
  }
  const limited = await guardRateLimit(
    ctx,
    `notification-send:${ctx.userId ?? ctx.ip}`,
    30,
    60_000
  );
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return deny(ctx, 400, "Data tidak valid.", "NOTIFICATION_SEND_INVALID");
  }

  const notification = await prisma.notification.findUnique({
    where: { id: parsed.data.notificationId },
    select: { id: true, status: true, template: true }
  });
  if (!notification || notification.status !== "NEEDS_APPROVAL") {
    return deny(
      ctx,
      404,
      "Notifikasi yang menunggu approval tidak ditemukan.",
      "NOTIFICATION_SEND_NOT_FOUND"
    );
  }

  let approvalId = parsed.data.approvalId;
  if (!approvalId) {
    const approval = await createApproval({
      scope: "NOTIFICATION",
      resourceId: notification.id,
      approverId: ctx.userId,
      role: ctx.role,
      channels: ["WHATSAPP"]
    });
    approvalId = approval.approvalId;
  }

  const result = await sendApprovedNotification({
    notificationId: notification.id,
    approvalId,
    actorId: ctx.userId
  });
  if (!result.ok) {
    return deny(ctx, 400, result.detail, "NOTIFICATION_SEND_REJECTED", result.detail);
  }

  await auditApiAccess({
    request: ctx.request,
    session: ctx.session,
    action: "NOTIFICATION_SENT",
    detail: `${notification.template} | ${notification.id} | approval=${approvalId}`,
    requestId: ctx.requestId
  });

  return ok(ctx, {
    notificationId: notification.id,
    status: result.status,
    detail: result.detail,
    requestId: ctx.requestId
  });
}

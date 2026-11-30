import { NextResponse } from "next/server";
import { z } from "zod";
import { canApproveOutbound } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { createApproval, type ApprovalScope } from "@/lib/approval";
import { createApiContext, deny, guardOrigin, guardRateLimit, ok } from "@/lib/apiRoute";
import { auditApiAccess } from "@/lib/audit";

const bodySchema = z.object({
  scope: z.enum(["URGENT", "REPORT", "NOTIFICATION"]),
  resourceId: z.string().min(1),
  channels: z
    .array(z.enum(["WHATSAPP", "CALL", "EMAIL", "ESCALATION"]))
    .min(1)
    .max(4)
});

export async function POST(request: Request): Promise<NextResponse> {
  const ctx = await createApiContext(request, "/api/urgent/approve");
  const originBlocked = guardOrigin(ctx);
  if (originBlocked) return originBlocked;
  if (!canApproveOutbound(ctx.role) || ctx.sessionInvalid) {
    return deny(
      ctx,
      403,
      "Akses ditolak: approval hanya untuk DOKTER/ADMIN.",
      "OUTBOUND_APPROVAL_DENIED",
      `Peran ${ctx.role} mencoba memberikan approval outbound.`
    );
  }
  const limited = await guardRateLimit(ctx, `approve:${ctx.userId ?? ctx.ip}`, 30, 60_000);
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return deny(ctx, 400, "Data tidak valid.", "OUTBOUND_APPROVAL_INVALID");
  const { scope, resourceId, channels } = parsed.data as {
    scope: ApprovalScope;
    resourceId: string;
    channels: string[];
  };
  if (scope === "URGENT") {
    const log = await prisma.triageLog.findUnique({
      where: { id: resourceId },
      select: { id: true }
    });
    if (!log) return deny(ctx, 404, "Triage log tidak ditemukan.", "OUTBOUND_APPROVAL_NOT_FOUND");
  }
  if (scope === "NOTIFICATION") {
    const notification = await prisma.notification.findUnique({
      where: { id: resourceId },
      select: { status: true }
    });
    if (!notification || notification.status !== "NEEDS_APPROVAL") {
      return deny(
        ctx,
        404,
        "Notifikasi yang menunggu approval tidak ditemukan.",
        "OUTBOUND_APPROVAL_NOT_FOUND"
      );
    }
    if (!channels.includes("WHATSAPP")) {
      return deny(
        ctx,
        400,
        "Notifikasi hanya mendukung kanal WHATSAPP.",
        "OUTBOUND_APPROVAL_CHANNEL_INVALID"
      );
    }
  }
  const approval = await createApproval({
    scope,
    resourceId,
    approverId: ctx.userId!,
    role: ctx.role,
    channels
  });
  if (scope === "NOTIFICATION") {
    // Simpan approvalId agar dispatcher terjadwal bisa menyelesaikan notifikasi
    // NEEDS_APPROVAL tanpa menunggu permintaan kirim manual.
    await prisma.notification.update({
      where: { id: resourceId },
      data: { approvalId: approval.approvalId }
    });
  }
  await auditApiAccess({
    request: ctx.request,
    session: ctx.session,
    action: "OUTBOUND_APPROVAL_GRANTED",
    detail: `${approval.approvalId} untuk ${scope}/${resourceId} berlaku sampai ${approval.expiresAt}.`,
    requestId: ctx.requestId
  });
  return ok(ctx, {
    approvalId: approval.approvalId,
    scope: approval.scope,
    resourceId: approval.resourceId,
    expiresAt: approval.expiresAt,
    requestId: ctx.requestId
  });
}

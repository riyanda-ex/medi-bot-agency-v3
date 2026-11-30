import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canAccessAudit } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/ui/page-header";

export default async function AuditPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!canAccessAudit(session.user.role)) {
    return (
      <main className="app-shell">
        <section className="surface-card surface-card-pad max-w-xl">
          <h1 className="text-2xl font-semibold">Akses ditolak</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Peran Anda tidak memiliki izin untuk melihat log audit.
          </p>
        </section>
      </main>
    );
  }

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { actor: { select: { name: true, role: true } } }
  });

  return (
    <main className="app-shell">
      <PageHeader
        eyebrow="Tata kelola"
        title="Audit Log"
        description="Siapa, kapan, akses siapa, dan alamat IP untuk setiap aksi penting. Retensi data Operations API 1 tahun."
      >
        <span className="chip">100 entri terbaru</span>
      </PageHeader>

      <section className="table-shell">
        <table className="w-full text-left text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-5 py-3">Waktu</th>
              <th className="px-5 py-3">Pengguna</th>
              <th className="px-5 py-3">Peran</th>
              <th className="px-5 py-3">Aksi</th>
              <th className="px-5 py-3">Target</th>
              <th className="px-5 py-3">IP</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="table-row">
                <td className="px-5 py-3 text-muted-foreground">
                  {log.createdAt.toLocaleString("id-ID")}
                </td>
                <td className="px-5 py-3 font-medium">{log.actor.name}</td>
                <td className="px-5 py-3">
                  <span className="chip">{log.actor.role}</span>
                </td>
                <td className="px-5 py-3">{log.action}</td>
                <td className="px-5 py-3 text-muted-foreground">{log.targetPatientId ?? "-"}</td>
                <td className="px-5 py-3 text-muted-foreground">{log.ipAddress}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}

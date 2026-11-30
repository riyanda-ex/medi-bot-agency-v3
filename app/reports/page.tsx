import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { ReportPanel } from "@/components/report-panel";
import { PageHeader } from "@/components/ui/page-header";

export default async function ReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (!hasPermission(session.user.role, "report:read")) {
    return (
      <main className="app-shell">
        <section className="surface-card surface-card-pad max-w-xl">
          <h1 className="text-2xl font-semibold">Akses ditolak</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Peran Anda tidak memiliki izin untuk melihat atau membuat laporan.
          </p>
        </section>
      </main>
    );
  }

  const latest = await prisma.report.findFirst({ orderBy: { createdAt: "desc" } });
  let initial = null;
  if (latest?.payload) {
    const payload = JSON.parse(latest.payload) as {
      date: string;
      newPatients: number;
      controls: number;
      cancelled: number;
      urgent: number;
      pendingClaims: number;
    };
    initial = {
      id: latest.id,
      ...payload
    };
  }

  return (
    <main className="app-shell max-w-5xl">
      <PageHeader
        eyebrow="Pelaporan"
        title="Laporan Harian"
        description="Buat ringkasan operasional dan unduh berkas PDF/Excel. Pengiriman email tetap mock kecuali outbound nyata diaktifkan dengan approval."
      />
      <ReportPanel initial={initial} />
    </main>
  );
}

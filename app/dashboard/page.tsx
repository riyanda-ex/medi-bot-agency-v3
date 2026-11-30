import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canAccessAudit, canApproveOutbound, canViewDiagnosis, canViewTriage } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { ManualRunButton } from "@/components/manual-run-button";
import { ApprovalPanel } from "@/components/approval-panel";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";

async function distinctPatientCount(level: string): Promise<number> {
  const rows = await prisma.triageLog.findMany({
    where: { level },
    distinct: ["patientId"],
    select: { id: true }
  });
  return rows.length;
}

const levelChipClass: Record<string, string> = {
  MERAH: "border-red-200 bg-red-50 text-red-700",
  KUNING: "border-amber-200 bg-amber-50 text-amber-700",
  HIJAU: "border-emerald-200 bg-emerald-50 text-emerald-700"
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const role = session?.user.role ?? "TIDAK_AKTIF";

  const [patients, redCount, yellowCount, greenCount, urgentCalls, recent, latestDiagnosis] =
    await Promise.all([
      prisma.patient.count(),
      distinctPatientCount("MERAH"),
      distinctPatientCount("KUNING"),
      distinctPatientCount("HIJAU"),
      prisma.urgentCall.count({ where: { simulated: true } }),
      prisma.triageLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { patient: { select: { name: true, nikMasked: true } } }
      }),
      canViewDiagnosis(role)
        ? prisma.visit.findFirst({
            where: { diagnosis: { not: null } },
            orderBy: { visitDate: "desc" },
            select: {
              diagnosis: true,
              icd10: true,
              patient: { select: { name: true, nikMasked: true } }
            }
          })
        : Promise.resolve(null)
    ]);

  const pendingUrgent = canApproveOutbound(role)
    ? recent
        .filter((item) => item.level === "MERAH")
        .map((item) => ({
          id: item.id,
          patientName: item.patient.name,
          level: item.level,
          createdAt: item.createdAt.toLocaleString("id-ID")
        }))
    : [];

  return (
    <main className="app-shell">
      <PageHeader
        eyebrow="Ringkasan operasional"
        title="Dashboard"
        description={`Selamat datang kembali, ${session?.user.name ?? "tamu"}. Pantau kondisi triase dan aktivitas klinik hari ini.`}
      >
        <span className="chip">{role}</span>
        <nav className="flex flex-wrap gap-2" aria-label="Navigasi utama">
          <Link className="nav-link" href="/triage">
            Triage
          </Link>
          <Link className="nav-link" href="/reports">
            Laporan
          </Link>
          {canAccessAudit(role) ? (
            <Link className="nav-link" href="/audit">
              Audit
            </Link>
          ) : null}
        </nav>
      </PageHeader>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Statistik utama">
        <StatCard label="Pasien terdaftar" value={patients} hint="Total data pasien" />
        <StatCard label="MERAH" value={redCount} tone="red" hint="Pasien unik" />
        <StatCard label="KUNING" value={yellowCount} tone="amber" hint="Pasien unik" />
        <StatCard label="HIJAU" value={greenCount} tone="green" hint="Pasien unik" />
        <StatCard
          label="Urgent simulasi"
          value={urgentCalls}
          tone="blue"
          hint="Tidak mengirim pesan nyata"
        />
      </section>

      <div className="mt-6 space-y-6">
        {role === "ADMIN" ? <ManualRunButton /> : null}
        {canApproveOutbound(role) ? (
          <ApprovalPanel
            pendingUrgent={pendingUrgent}
            today={new Date().toISOString().slice(0, 10)}
          />
        ) : null}
      </div>

      <section className="surface-card surface-card-pad mt-6">
        <h2 className="section-title">Hak akses Anda</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="chip">
            Lihat diagnosis: <strong>{canViewDiagnosis(role) ? "IZIN" : "DITOLAK"}</strong>
          </span>
          <span className="chip">
            Lihat triage: <strong>{canViewTriage(role) ? "IZIN" : "DITOLAK"}</strong>
          </span>
          <span className="chip">
            Audit log: <strong>{canAccessAudit(role) ? "IZIN" : "DITOLAK"}</strong>
          </span>
        </div>
        {latestDiagnosis ? (
          <p className="alert mt-4 border-sky-200 bg-sky-50 text-sky-900">
            Diagnosis terbaru: <strong>{latestDiagnosis.patient.name}</strong> —{" "}
            {latestDiagnosis.diagnosis} ({latestDiagnosis.icd10 ?? "-"}) — NIK{" "}
            {latestDiagnosis.patient.nikMasked}
          </p>
        ) : null}
      </section>

      <section className="table-shell mt-6">
        <div className="border-b border-border/70 px-5 py-4">
          <h2 className="section-title">Triage terbaru</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Enam catatan triase terakhir di sistem.
          </p>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-5 py-3">Pasien</th>
              <th className="px-5 py-3">NIK</th>
              <th className="px-5 py-3">Level</th>
              <th className="px-5 py-3">Waktu</th>
            </tr>
          </thead>
          <tbody>
            {canViewTriage(role) ? (
              recent.map((item) => (
                <tr key={item.id} className="table-row">
                  <td className="px-5 py-3 font-medium">{item.patient.name}</td>
                  <td className="px-5 py-3 text-muted-foreground">{item.patient.nikMasked}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`chip font-semibold ${levelChipClass[item.level] ?? "border-border/80 bg-muted text-muted-foreground"}`}
                    >
                      {item.level}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">
                    {item.createdAt.toLocaleString("id-ID")}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-5 py-4 text-muted-foreground">
                  Data triage tidak tersedia untuk peran Anda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}

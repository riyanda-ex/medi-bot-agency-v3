"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface Visit7Day {
  date: string;
  total: number;
}

interface ReportSummary {
  id: string;
  date: string;
  newPatients: number;
  controls: number;
  cancelled: number;
  urgent: number;
  pendingClaims: number;
}

const summaryLabels: Array<{ key: keyof Omit<ReportSummary, "id" | "date">; label: string }> = [
  { key: "newPatients", label: "Pasien baru" },
  { key: "controls", label: "Kontrol" },
  { key: "cancelled", label: "Dibatalkan" },
  { key: "urgent", label: "MERAH" },
  { key: "pendingClaims", label: "Klaim pending" }
];

export function ReportPanel({ initial }: { initial: ReportSummary | null }) {
  const [report, setReport] = useState<ReportSummary | null>(initial);
  const [visits7Days, setVisits7Days] = useState<Visit7Day[]>([]);
  const [approvalId, setApprovalId] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate(): Promise<void> {
    setLoading(true);
    setMessage("");
    const response = await fetch("/api/reports/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approvalId: approvalId.trim() || undefined })
    });
    const payload = await response.json();
    setLoading(false);
    if (!response.ok) {
      setMessage(payload.error ?? "Gagal membuat laporan.");
      return;
    }
    setReport({
      id: payload.reportId,
      date: payload.date,
      newPatients: payload.summary.newPatients,
      controls: payload.summary.controls,
      cancelled: payload.summary.cancelled,
      urgent: payload.summary.urgent,
      pendingClaims: payload.summary.pendingClaims
    });
    setVisits7Days(payload.summary.visits7Days ?? []);
    setMessage(`Laporan ${payload.date} dibuat. Email: ${payload.email.detail}`);
  }

  const maxVisits = Math.max(1, ...visits7Days.map((item) => item.total));

  return (
    <section className="surface-card surface-card-pad space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={generate} disabled={loading} size="lg">
          {loading ? "Membuat..." : "Buat Laporan Harian"}
        </Button>
        <Button asChild variant="outline">
          <a href="/api/reports/download?type=pdf">Download PDF</a>
        </Button>
        <Button asChild variant="outline">
          <a href="/api/reports/download?type=excel">Download Excel</a>
        </Button>
      </div>

      <label className="field-label max-w-md">
        Approval ID email (opsional, untuk pengiriman nyata)
        <input
          className="field-input"
          type="text"
          value={approvalId}
          onChange={(event) => setApprovalId(event.target.value)}
          placeholder="Apr-... (dari panel approval)"
        />
      </label>

      {message ? (
        <p className="alert border-border bg-surface-muted text-muted-foreground">{message}</p>
      ) : null}

      {report ? (
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="section-title">Ringkasan {report.date}</h2>
            <span className="chip">Laporan tersimpan</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {summaryLabels.map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-border/70 bg-surface-muted/50 p-4"
              >
                <p className="stat-label">{item.label}</p>
                <p className="mt-1 text-2xl font-semibold">{report[item.key]}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Belum ada laporan. Klik tombol untuk membuat ringkasan hari ini.
        </p>
      )}

      {visits7Days.length > 0 ? (
        <div className="rounded-2xl border border-border/70 bg-surface p-5">
          <h2 className="section-title">Kunjungan 7 hari terakhir</h2>
          <div className="mt-4 flex h-36 items-end gap-2">
            {visits7Days.map((item) => (
              <div key={item.date} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className="w-full rounded-t-lg bg-primary/80 transition-opacity hover:opacity-70"
                  style={{ height: `${Math.max(4, (item.total / maxVisits) * 100)}%` }}
                  title={`${item.date}: ${item.total}`}
                />
                <span className="text-[11px] text-muted-foreground">{item.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

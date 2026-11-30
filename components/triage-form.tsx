"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { triageBadgeClass, type TriageLevel } from "@/lib/triageRules";

interface PatientOption {
  id: string;
  name: string;
  nikMasked: string;
}

interface TriageResponse {
  level: TriageLevel;
  reasons: string[];
  triageLogId: string;
  needsReview: boolean;
  latencyMs: number;
  visitId: string;
  patientName: string;
}

interface SimulateStage {
  label: string;
  offsetSeconds: number;
  status: string;
  detail: string;
  callLogId?: string;
}

const fields = [
  { key: "systolic", label: "TD Sistolik (mmHg)", placeholder: "190" },
  { key: "diastolic", label: "TD Diastolik (mmHg)", placeholder: "120" },
  { key: "glucose", label: "Gula darah (mg/dL)", placeholder: "320" },
  { key: "saturation", label: "Saturasi O2 (%)", placeholder: "88" },
  { key: "pulse", label: "Nadi (x/menit)", placeholder: "125" },
  { key: "temperature", label: "Suhu (°C)", placeholder: "39.5" },
  { key: "potassium", label: "Kalium (mmol/L)", placeholder: "6.1" },
  { key: "hemoglobin", label: "Hemoglobin (g/dL)", placeholder: "6.9" },
  { key: "platelets", label: "Trombosit (/µL)", placeholder: "49000" }
] as const;

type FieldKey = (typeof fields)[number]["key"];
type FormValues = Record<FieldKey, string>;

const emptyValues = Object.fromEntries(fields.map((field) => [field.key, ""])) as FormValues;

export function TriageForm({ patients }: { patients: PatientOption[] }) {
  const [patientId, setPatientId] = useState(patients[0]?.id ?? "");
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [result, setResult] = useState<TriageResponse | null>(null);
  const [stages, setStages] = useState<SimulateStage[]>([]);
  const [approvalId, setApprovalId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function setValue(key: FieldKey, value: string): void {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function buildVitals(): Record<string, number | null> {
    const output: Record<string, number | null> = {};
    for (const field of fields) {
      const raw = values[field.key].trim();
      output[field.key] = raw === "" ? null : Number(raw);
    }
    return output;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setLoading(true);
    setError("");
    setStages([]);

    const response = await fetch("/api/triage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId,
        complaint: "Input dari halaman triage",
        vitals: buildVitals(),
        approvalId: approvalId.trim() || undefined
      })
    });
    const payload = (await response.json()) as TriageResponse & { error?: string };
    setLoading(false);

    if (!response.ok) {
      setError(payload.error ?? "Gagal melakukan triage.");
      return;
    }
    setResult(payload);
  }

  async function handleSimulate(): Promise<void> {
    if (!result) return;
    setError("");
    const response = await fetch("/api/urgent/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId,
        visitId: result.visitId,
        triageLogId: result.triageLogId
      })
    });
    const payload = (await response.json()) as { stages?: SimulateStage[]; error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Simulasi gagal.");
      return;
    }
    setStages(payload.stages ?? []);
  }

  return (
    <main className="app-shell max-w-5xl">
      <PageHeader
        eyebrow="Penilaian awal"
        title="Triage Pasien"
        description="Isi tanda vital pasien untuk mendapatkan level triase. Hasil MERAH memicu tindak lanjut urgent bersifat simulasi sampai approval dan outbound nyata dikonfigurasi."
      >
        <span className="chip">Mode simulasi</span>
      </PageHeader>

      <form onSubmit={handleSubmit} className="surface-card surface-card-pad space-y-6">
        <div>
          <h2 className="section-title">Data pasien</h2>
          <label className="field-label mt-3 max-w-md">
            Pasien
            <select
              className="field-input"
              value={patientId}
              onChange={(event) => setPatientId(event.target.value)}
            >
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name} — {patient.nikMasked}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="border-t border-border/70 pt-6">
          <h2 className="section-title">Tanda vital</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Kosongkan field yang tidak tersedia. Kategori MERAH/KUNING/HIJAU dihitung dari aturan
            internal yang belum tervalidasi secara klinis.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((field) => (
              <label key={field.key} className="field-label">
                {field.label}
                <input
                  className="field-input"
                  type="number"
                  step="any"
                  placeholder={field.placeholder}
                  value={values[field.key]}
                  onChange={(event) => setValue(field.key, event.target.value)}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="border-t border-border/70 pt-6">
          <label className="field-label max-w-md">
            Approval ID (opsional, untuk pengiriman nyata)
            <input
              className="field-input"
              type="text"
              placeholder="Apr-... (dari panel approval)"
              value={approvalId}
              onChange={(event) => setApprovalId(event.target.value)}
            />
          </label>
        </div>

        {error ? <p className="alert border-red-200 bg-red-50 text-red-700">{error}</p> : null}

        <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-6">
          <Button type="submit" disabled={loading || !patientId} size="lg">
            {loading ? "Memproses..." : "Jalankan Triage"}
          </Button>
          <span className="text-xs text-muted-foreground">Setiap hasil tercatat di audit log.</span>
        </div>
      </form>

      {result ? (
        <section className="surface-card surface-card-pad mt-6 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${triageBadgeClass(result.level)}`}
            >
              {result.level}
            </span>
            <span className="text-sm text-muted-foreground">
              {result.patientName} — diproses dalam {result.latencyMs} ms
            </span>
          </div>

          <div>
            <h2 className="section-title">Alasan keputusan</h2>
            <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-foreground/80">
              {result.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>

          {result.needsReview ? (
            <p className="alert border-amber-200 bg-amber-50 text-amber-800">
              Perlu tinjauan tenaga klinis karena data tidak lengkap atau status MERAH.
            </p>
          ) : null}

          {result.level === "MERAH" ? (
            <div className="space-y-3 border-t border-border/70 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="section-title">Tindak lanjut urgent</h2>
                <Button variant="destructive" onClick={handleSimulate}>
                  Simulasi Panggilan Urgent
                </Button>
              </div>
              {stages.length > 0 ? (
                <ol className="space-y-2 text-sm">
                  {stages.map((stage) => (
                    <li
                      key={`${stage.label}-${stage.offsetSeconds}`}
                      className="rounded-xl border border-border/70 bg-surface-muted/60 p-3"
                    >
                      <span className="font-semibold">
                        T+{stage.offsetSeconds} detik — {stage.label}
                      </span>
                      <span className="ml-2 text-muted-foreground">{stage.status}</span>
                      <p className="mt-1 text-muted-foreground">{stage.detail}</p>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}

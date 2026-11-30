"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface ConsentState {
  patientId: string;
  consentStatus: "PENDING" | "GRANTED" | "REVOKED";
  consentAt: string | null;
  consentRevokedAt: string | null;
  retentionUntil: string | null;
  legalHold: boolean;
  dsrSlaHours: number;
}

function formatDate(value: string | null): string {
  if (!value) return "-";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString("id-ID");
}

/**
 * Halaman pasien/staf untuk melihat dan mengubah consent.
 * `patientId` tidak dikirim oleh pasien: API memakai sesi pasien. Staf boleh
 * membuka `?patientId=...` dan API tetap melakukan object-level authorization.
 */
export default function ConsentPage() {
  const [state, setState] = useState<ConsentState | null>(null);
  const [patientId, setPatientId] = useState("");
  const [staffQuery, setStaffQuery] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  useEffect(() => {
    let active = true;
    const requested = new URLSearchParams(window.location.search).get("patientId") ?? "";
    queueMicrotask(() => {
      if (active) {
        setPatientId(requested);
        setStaffQuery(requested.length > 0);
      }
    });
    const query = requested ? `?patientId=${encodeURIComponent(requested)}` : "";
    fetch(`/api/me/consent${query}`)
      .then(async (response) => {
        const body = (await response.json()) as ConsentState & { error?: string };
        if (!active) return;
        if (!response.ok) {
          setError(body.error ?? "Consent tidak dapat dimuat.");
          return;
        }
        setState(body);
        setPatientId(body.patientId);
      })
      .catch(() => {
        if (active) setError("Consent tidak dapat dimuat.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function updateConsent(consent: "GRANTED" | "REVOKED"): Promise<void> {
    setLoading(true);
    setMessage("");
    setError("");
    const body: { consent: "GRANTED" | "REVOKED"; patientId?: string } = { consent };
    // Hanya staf dengan query patientId yang mengirim ID; pasien bergantung pada sesi.
    if (staffQuery && patientId) body.patientId = patientId;
    const response = await fetch("/api/me/consent", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = (await response.json()) as ConsentState & { error?: string };
    if (response.ok) {
      setState(result);
      setConfirmRevoke(false);
      setMessage(
        consent === "GRANTED"
          ? "Consent diberikan. Pengiriman ke pasien diizinkan kembali."
          : "Consent dicabut. Pengiriman baru ke pasien berhenti dan tiket DSR dibuat."
      );
    } else {
      setError(result.error ?? "Gagal memperbarui consent.");
    }
    setLoading(false);
  }

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8">
      <h1 className="text-2xl font-semibold">Consent pasien</h1>
      <p className="text-sm text-muted-foreground">
        Anda dapat memberikan atau mencabut izin penggunaan data untuk pengiriman. Pencabutan tidak
        menghapus rekam medis; retensi 25 tahun dan legal hold tetap berlaku.
      </p>

      {error ? (
        <section className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </section>
      ) : null}
      {message ? (
        <section className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-700">
          {message}
        </section>
      ) : null}

      <section className="space-y-2 rounded-lg border bg-white p-4 text-sm">
        <p>
          Status: <strong>{state?.consentStatus ?? "Memuat..."}</strong>
        </p>
        <p>Diberikan: {formatDate(state?.consentAt ?? null)}</p>
        <p>Dicabut: {formatDate(state?.consentRevokedAt ?? null)}</p>
        <p>Retensi hingga: {formatDate(state?.retentionUntil ?? null)}</p>
        <p>Legal hold: {state?.legalHold ? "YA" : "TIDAK"}</p>
        <p>Batas jawaban permintaan data: {state?.dsrSlaHours ?? 72} jam</p>
        {state ? <p className="text-muted-foreground">ID pasien: {state.patientId}</p> : null}
      </section>

      <section className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => void updateConsent("GRANTED")}
          disabled={loading || state?.consentStatus === "GRANTED"}
        >
          Berikan consent
        </Button>
        {confirmRevoke ? (
          <>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void updateConsent("REVOKED")}
              disabled={loading || state?.consentStatus === "REVOKED"}
            >
              Konfirmasi pencabutan
            </Button>
            <Button type="button" variant="outline" onClick={() => setConfirmRevoke(false)}>
              Batal
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmRevoke(true)}
            disabled={loading || state?.consentStatus === "REVOKED"}
          >
            Cabut consent
          </Button>
        )}
      </section>

      <a className="block text-sm underline" href="/dashboard">
        Kembali ke dashboard
      </a>
    </main>
  );
}

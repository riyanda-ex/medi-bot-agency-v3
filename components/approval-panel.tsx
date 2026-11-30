"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

interface PendingUrgent {
  id: string;
  patientName: string;
  level: string;
  createdAt: string;
}

interface ApprovalResponse {
  approvalId?: string;
  expiresAt?: string;
  error?: string;
}

/** Approval nyata untuk outbound. Hanya dirender untuk DOKTER/ADMIN. */
export function ApprovalPanel({
  pendingUrgent,
  today
}: {
  pendingUrgent: PendingUrgent[];
  today: string;
}) {
  const [scope, setScope] = useState<"URGENT" | "REPORT">("URGENT");
  const [resourceId, setResourceId] = useState(pendingUrgent[0]?.id ?? "");
  const [channels, setChannels] = useState<string[]>(["WHATSAPP", "CALL", "EMAIL", "ESCALATION"]);
  const [result, setResult] = useState<ApprovalResponse | null>(null);
  const [loading, setLoading] = useState(false);

  function changeScope(next: "URGENT" | "REPORT"): void {
    setScope(next);
    setResourceId(next === "URGENT" ? (pendingUrgent[0]?.id ?? "") : today);
    setResult(null);
  }

  function toggleChannel(channel: string): void {
    setChannels((current) =>
      current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setLoading(true);
    setResult(null);
    const response = await fetch("/api/urgent/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope, resourceId, channels })
    });
    setResult((await response.json()) as ApprovalResponse);
    setLoading(false);
  }

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-card sm:p-6">
      <h2 className="section-title text-amber-900">Approval pengiriman nyata</h2>
      <p className="mt-1 text-sm text-amber-800">
        Berikan approval hanya untuk tindakan yang Anda setujui. Berlaku 30 menit dan tercatat di
        audit.
      </p>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
        <label className="field-label">
          Jenis
          <select
            className="field-input"
            value={scope}
            onChange={(event) => changeScope(event.target.value as "URGENT" | "REPORT")}
          >
            <option value="URGENT">Tindak lanjut MERAH</option>
            <option value="REPORT">Email laporan ({today})</option>
          </select>
        </label>

        {scope === "URGENT" ? (
          <label className="field-label">
            Triage log
            <select
              className="field-input"
              value={resourceId}
              onChange={(event) => setResourceId(event.target.value)}
              required
            >
              {pendingUrgent.length === 0 ? <option value="">Belum ada triage MERAH</option> : null}
              {pendingUrgent.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.patientName} — {item.level} — {item.createdAt}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="alert border-amber-200 bg-white text-amber-800">
            Resource: laporan tanggal {today}
          </p>
        )}

        <fieldset className="rounded-xl border border-amber-200 bg-white/70 p-3">
          <legend className="px-1 font-medium text-amber-900">Kanal yang disetujui</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {["WHATSAPP", "CALL", "EMAIL", "ESCALATION"].map((channel) => (
              <label key={channel} className="flex items-center gap-2 text-amber-900">
                <input
                  type="checkbox"
                  checked={channels.includes(channel)}
                  onChange={() => toggleChannel(channel)}
                  className="h-4 w-4 rounded border-amber-300 text-primary focus:ring-primary"
                />
                {channel}
              </label>
            ))}
          </div>
        </fieldset>

        <Button type="submit" disabled={loading || !resourceId || channels.length === 0}>
          {loading ? "Menyimpan..." : "Berikan Approval"}
        </Button>
      </form>

      {result?.approvalId ? (
        <p className="alert mt-4 break-all border-amber-200 bg-white text-xs text-amber-900">
          Approval ID: <strong>{result.approvalId}</strong>
          <br />
          Berlaku sampai: {result.expiresAt}
          <br />
          Masukkan ID ini pada form triage atau generate laporan bila pengiriman nyata diaktifkan.
        </p>
      ) : null}
      {result?.error ? (
        <p className="alert mt-4 border-red-200 bg-white text-red-700">{result.error}</p>
      ) : null}
    </section>
  );
}

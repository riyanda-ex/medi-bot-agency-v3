"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (result?.error) {
      setError("Email atau kata sandi salah, atau terlalu banyak percobaan. Coba lagi nanti.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/10 via-background to-accent/10 px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-border/80 bg-surface shadow-card lg:grid-cols-[1.05fr_1fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-10 text-white lg:flex">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              backgroundImage:
                "radial-gradient(32rem 24rem at 110% -10%, rgba(13,148,136,.55), transparent 60%), radial-gradient(28rem 24rem at -20% 110%, rgba(29,78,216,.45), transparent 60%)"
            }}
          />
          <div className="relative">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
                <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
                  <path
                    d="M16 5 25 9v7c0 6-3.8 10-9 12.5C10.8 26 7 22 7 16V9l9-4Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M16 11v10M11 16h10"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <div>
                <p className="font-semibold">MediBot</p>
                <p className="text-xs text-slate-300">Clinical Operations Platform</p>
              </div>
            </div>

            <h2 className="mt-14 max-w-md text-3xl font-semibold leading-tight">
              Operasional klinis yang tenang, terukur, dan dapat diaudit.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">
              Triase, rekam medis, laporan, dan tindak lanjut urgent dalam satu ruang kerja dengan
              kontrol akses yang jelas.
            </p>
          </div>

          <ul className="relative mt-10 space-y-3 text-sm text-slate-200">
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300" /> RBAC fail-closed per peran
            </li>
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300" /> Jejak audit untuk setiap
              aksi penting
            </li>
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300" /> Approval manusia untuk
              outbound nyata
            </li>
          </ul>

          <p className="relative mt-10 text-xs leading-5 text-slate-400">
            Prototipe pendukung keputusan. Bukan alat medis bersertifikat dan belum divalidasi untuk
            pasien nyata.
          </p>
        </aside>

        <form onSubmit={handleSubmit} className="p-8 sm:p-10">
          <span className="chip">Clinical Operations</span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Masuk ke MediBot</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gunakan akun klinik yang telah diberikan.
          </p>

          <div className="mt-8 space-y-5">
            <label className="field-label">
              Email
              <input
                className="field-input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
                placeholder="nama@klinik.example"
                required
              />
            </label>
            <label className="field-label">
              Kata sandi
              <input
                className="field-input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
                required
              />
            </label>
          </div>

          {error ? (
            <p className="alert mt-5 border-red-200 bg-red-50 text-red-700">{error}</p>
          ) : null}

          <Button type="submit" className="mt-6 w-full" size="lg" disabled={loading}>
            {loading ? "Memproses..." : "Masuk"}
          </Button>

          <p className="mt-6 border-t border-border/70 pt-5 text-xs leading-5 text-muted-foreground">
            Sesi dan akses dicatat. Kredensial uji hanya untuk pengembangan lokal dan tidak boleh
            dipakai di produksi.
          </p>
        </form>
      </div>
    </main>
  );
}

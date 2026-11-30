"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  useEffect(() => {
    console.error("UI_ERROR", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="surface-card surface-card-pad w-full max-w-lg">
        <span className="chip border-red-200 bg-red-50 text-red-700">Gangguan sistem</span>
        <h1 className="mt-4 text-2xl font-semibold">Terjadi kesalahan</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Sistem mengalami gangguan saat memproses permintaan. Silakan coba lagi. Jika berlanjut,
          hubungi administrator.
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs text-muted-foreground">Referensi: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={reset}>Coba lagi</Button>
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Ke Dashboard
          </Button>
        </div>
      </section>
    </main>
  );
}

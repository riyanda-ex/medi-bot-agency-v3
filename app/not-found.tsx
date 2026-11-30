import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="surface-card surface-card-pad w-full max-w-lg">
        <span className="chip">404</span>
        <h1 className="mt-4 text-2xl font-semibold">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Halaman yang Anda cari tidak tersedia atau telah dipindahkan.
        </p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">Kembali ke dashboard</Link>
        </Button>
      </section>
    </main>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "MediBot | Clinical Operations",
    template: "%s | MediBot"
  },
  description:
    "Platform operasional klinis multi-agent untuk triase, rekam medis, pelaporan, dan audit dengan RBAC serta approval manusia.",
  applicationName: "MediBot Clinical Operations Platform",
  keywords: ["clinical operations", "triage", "RBAC", "audit", "Indonesia", "healthtech"],
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}

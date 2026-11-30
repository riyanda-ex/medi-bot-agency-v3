<div align="center">
  <img src="./app/icon.svg" alt="MediBot" width="72" height="72" />
  <h1>MediBot Clinical Operations Platform</h1>
  <p><strong>Fondasi operasional klinis multi-agent yang aman secara default untuk klinik Indonesia.</strong></p>
  <p><a href="README.md">English</a></p>
</div>

[![CI](https://github.com/riyanda-ex/medi-bot-agency-v3/actions/workflows/ci.yml/badge.svg)](https://github.com/riyanda-ex/medi-bot-agency-v3/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-22%2B-339933?logo=node.js&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/license-Proprietary-red)

> **Batas prototipe.** MediBot adalah prototipe pendukung keputusan, **bukan alat medis bersertifikat**. Ambang triase internal bukan pedoman klinis tervalidasi dan tidak boleh dipakai pada pasien nyata tanpa persetujuan klinis, hukum, dan privasi.

> **Demo proprietari.** Repository ini terlihat publik hanya untuk keperluan demonstrasi. Visibilitas publik **tidak** memberikan izin menggunakan, menyalin, memodifikasi, mendistribusikan, atau mengkomersialkan kode. Diperlukan izin tertulis. Lihat [LICENSE](LICENSE).

MediBot menyatukan triase, rekam pasien, laporan harian, jejak audit, dan tindak lanjut urgent dalam satu ruang kerja Next.js. Secara default sistem memakai provider mock; pengiriman nyata memerlukan approval manusia eksplisit.

## Apa yang dilakukan

| Area        | Kemampuan                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| Triase      | Penilaian MERAH/KUNING/HIJAU berbasis aturan dengan alasan, catatan audit, dan simulasi tindak lanjut urgent. |
| Rekam medis | Data pasien sesuai peran dengan penyembunyian diagnosis, masking NIK, dan enkripsi field AES-256-GCM.         |
| Pelaporan   | Laporan harian PDF/Excel dengan pembatasan unduhan di folder `reports/`.                                      |
| Orkestrasi  | Tujuh agent domain yang dijalankan lewat endpoint manual atau antrean BullMQ.                                 |
| Tata kelola | Audit log bertanda tangan, RBAC fail-closed, token approval sekali pakai, dan guard env produksi.             |

## Tampilan

| Dashboard                                           | Triase                                        | Laporan                                         | Audit                                       |
| --------------------------------------------------- | --------------------------------------------- | ----------------------------------------------- | ------------------------------------------- |
| ![Dashboard](docs/assets/screenshots/dashboard.png) | ![Triase](docs/assets/screenshots/triage.png) | ![Laporan](docs/assets/screenshots/reports.png) | ![Audit](docs/assets/screenshots/audit.png) |

Tangkapan layar diambil dari lingkungan demo lokal. Lihat [`scripts/capture-screenshots.mjs`](scripts/capture-screenshots.mjs).

## Mulai cepat

Membutuhkan Windows PowerShell, Node.js 22+, dan npm 11+. Docker tidak wajib untuk pengembangan lokal.

```powershell
Copy-Item .env.example .env
npm install
npm run db:setup
npm test
npm run dev
```

Buka `http://localhost:3000`.

### Akun demo lokal

| Peran       | Email                        | Kata sandi    | Akses diagnosis   |
| ----------- | ---------------------------- | ------------- | ----------------- |
| DOKTER      | `dokter@klinik.example`      | `password123` | Ya                |
| PERAWAT     | `perawat@klinik.example`     | `password123` | Triase saja       |
| RESEPSIONIS | `resepsionis@klinik.example` | `password123` | Tidak             |
| ADMIN       | `admin@klinik.example`       | `password123` | Ya                |
| PASIEN      | `pasien@klinik.example`      | `password123` | Data sendiri saja |

Akun ini hanya untuk pengembangan. Seeding produksi diblokir kecuali `ALLOW_SEED=true` dengan `SEED_PASSWORD` yang kuat.

## Perintah utama

| Perintah                | Tujuan                                                          |
| ----------------------- | --------------------------------------------------------------- |
| `npm run dev`           | Jalankan server development.                                    |
| `npm run verify:all`    | Lint, cek format, typecheck, unit test, build, dan cek OpenAPI. |
| `npm run test:coverage` | Jalankan test dengan ambang coverage.                           |
| `npm run db:setup`      | Generate Prisma client, terapkan migrasi, dan seed data lokal.  |
| `npm run e2e`           | Jalankan cek HTTP end-to-end terhadap server berjalan.          |
| `npm run queue:worker`  | Jalankan worker BullMQ saat `QUEUE_MODE=redis`.                 |

Protokol lengkap: [`TESTING.md`](TESTING.md).

## Postur keamanan

- NextAuth credentials + JWT, revalidasi sesi ke DB, dan pemblokiran sesi invalid.
- RBAC fail-closed dengan redaksi sesuai peran; RESEPSIONIS tidak bisa membaca API pasien.
- Audit log bertanda tangan dengan aktor, peran, metode, path, IP, dan user-agent.
- Rate limiting, cek same-origin untuk mutasi, dan `Cache-Control: no-store` pada respons API.
- Job queue bertanda tangan HMAC dan cek keamanan Redis produksi (password/TLS host publik).
- Gerbang approval manusia (HMAC, TTL 30 menit) untuk pengiriman nyata.
- Guard produksi menolak secret placeholder, `SYNC_MODE=true`, dan approval dimatikan.

Tidak ada sistem yang bisa dijamin tidak bisa diretas. Sebelum deployment nyata, selesaikan [checklist produksi](docs/PRODUCTION-CHECKLIST.md), penetration test eksternal, dan review hukum/privasi. Laporkan kerentanan secara privat melalui [SECURITY.md](SECURITY.md).

## Peta repository

```text
app/         UI + API routes Next.js App Router
agents/      Tujuh agent domain
components/  Primitive UI dan panel fitur
lib/         Auth, RBAC, crypto, audit, queue, dan guard
prisma/      Schema, migrasi, dan seed lokal
scripts/     Worker, E2E, cek queue, capture screenshot
tests/       Suite Vitest
docs/        Arsitektur, API, keamanan, dan operasional
.github/     CI, CodeQL, Dependabot, template, CODEOWNERS
```

## Dokumentasi

- [Arsitektur](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Struktur](docs/STRUCTURE.md)
- [Checklist produksi](docs/PRODUCTION-CHECKLIST.md) · [Model ancaman](docs/THREAT-MODEL.md)
- [Privasi & data](docs/PRIVACY-DATA-HANDLING.md) · [Respons insiden](docs/INCIDENT-RESPONSE.md)
- [Pengujian](TESTING.md) · [Kontribusi](CONTRIBUTING.md) · [Kode etik](CODE_OF_CONDUCT.md) · [Changelog](CHANGELOG.md)

README ini bersifat informasional, bukan nasihat hukum atau medis.

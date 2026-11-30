# Petunjuk Pengaturan GitHub

Dokumen ini untuk pengaturan yang **tidak bisa sepenuhnya diotomasi dari repo**. Status di bawah
membedakan fakta yang terverifikasi tanpa kredensial admin dari klaim lama yang belum bisa
diverifikasi (GitHub API mengembalikan `401` untuk branch protection). Jangan mencentang item
yang belum dibuka dan dilihat langsung di GitHub UI oleh admin.

## Terverifikasi tanpa kredensial admin

- [x] Repo visibility: PUBLIC (dibaca dari GitHub API publik)
- [x] Discussions aktif (halaman Discussions publik dapat dibuka)
- [x] CI workflow hadir di repo dan memakai Node 24/npm 11.20.0 (dibaca dari `ci.yml`)

## Perlu verifikasi/admin (belum dibuktikan)

- [ ] Description, homepage, topics sesuai metadata `package.json`
- [ ] Secret scanning aktif
- [ ] Secret scanning push protection aktif
- [ ] Branch protection `main`: required CI checks (termasuk **Preflight konfigurasi produksi**),
      strict, conversation resolution, no force push/delete, dan admin tidak bisa bypass
- [ ] At least one CODEOWNER reviewer untuk `lib/auth.ts`, `lib/rbac.ts`, `lib/crypto.ts`, `prisma/`

## Wajib dicek manual

- [ ] **Social preview**: Settings > General > Social preview > upload `docs/assets/social-preview.png`.
- [ ] **Branch protection enforce admins**: jika ingin alur PR-only ketat, aktifkan “Do not allow bypassing the above settings”.
- [ ] **Dependabot alerts & security updates**: Settings > Code security and analysis > aktifkan semua yang relevan.
- [ ] **Code scanning default setup / CodeQL**: pastikan workflow CodeQL hijau dan alerts ditinjau.
- [ ] **Actions permissions**: batasi ke workflow yang diperlukan; review secrets environment.
- [ ] **Environment secrets**: gunakan GitHub Environments untuk staging/production secrets, bukan repo secrets biasa bila perlu approval.
- [ ] **Deployment gate**: jalankan `npm run preflight:production` sebagai required check atau
      approval step untuk environment production, dengan secret dari GitHub Environment.

## Rekomendasi operasional

- [ ] Aktifkan backup DB terjadwal + uji restore.
- [ ] Tambahkan monitoring/alerting (Sentry/OTel) untuk error rate, auth failures, queue lag.
- [ ] Tetapkan kebijakan retensi audit log dan data pasien sesuai regulasi.
- [ ] Jalankan penetration test eksternal sebelum data pasien nyata.

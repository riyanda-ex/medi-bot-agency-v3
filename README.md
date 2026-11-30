<div align="center">
  <img src="./app/icon.svg" alt="MediBot" width="72" height="72" />
  <h1>MediBot Clinical Operations Platform</h1>
  <p><strong>Secure-by-default, multi-agent operations foundation for Indonesian clinics.</strong></p>
  <p><a href="README.id.md">Bahasa Indonesia</a></p>
</div>

[![CI](https://github.com/riyanda-ex/medi-bot-agency-v3/actions/workflows/ci.yml/badge.svg)](https://github.com/riyanda-ex/medi-bot-agency-v3/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-22%2B-339933?logo=node.js&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/license-Proprietary-red)

> **Prototype boundary.** MediBot is a decision-support prototype, **not a certified medical device**. Internal triage thresholds are not a clinically validated guideline and must not be used on real patients without clinical, legal, and privacy sign-off.

> **Proprietary demo.** This repository is publicly visible for demonstration only. Public visibility does **not** grant a license to use, copy, modify, distribute, or commercialize the code. Written permission is required. See [LICENSE](LICENSE).

MediBot brings triage, patient records, daily reporting, audit trails, and urgent follow-up into one Next.js workspace. It runs safely with mock providers by default; real outbound actions require explicit human approval.

## What it does

| Area          | Capability                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| Triage        | Rule-based MERAH/KUNING/HIJAU assessment with reasons, audit records, and simulated urgent follow-up. |
| Records       | Role-aware patient data with diagnosis redaction, NIK masking, and AES-256-GCM field encryption.      |
| Reporting     | Daily PDF/Excel generation with download containment under `reports/`.                                |
| Orchestration | Seven domain agents coordinated through a manual run endpoint or BullMQ queue.                        |
| Governance    | Signed audit logs, fail-closed RBAC, one-time approval tokens, and production env guards.             |

## Interface

| Dashboard                                           | Triage                                        | Reports                                         | Audit                                       |
| --------------------------------------------------- | --------------------------------------------- | ----------------------------------------------- | ------------------------------------------- |
| ![Dashboard](docs/assets/screenshots/dashboard.png) | ![Triage](docs/assets/screenshots/triage.png) | ![Reports](docs/assets/screenshots/reports.png) | ![Audit](docs/assets/screenshots/audit.png) |

Screenshots are captured from the local demo environment. See [`scripts/capture-screenshots.mjs`](scripts/capture-screenshots.mjs).

## Quick start

Requires Windows PowerShell, Node.js 22+, and npm 11+. Docker is not required for local development.

```powershell
Copy-Item .env.example .env
npm install
npm run db:setup
npm test
npm run dev
```

Open `http://localhost:3000`.

### Local demo accounts

| Role        | Email                        | Password      | Diagnosis access |
| ----------- | ---------------------------- | ------------- | ---------------- |
| DOKTER      | `dokter@klinik.example`      | `password123` | Yes              |
| PERAWAT     | `perawat@klinik.example`     | `password123` | Triage only      |
| RESEPSIONIS | `resepsionis@klinik.example` | `password123` | No               |
| ADMIN       | `admin@klinik.example`       | `password123` | Yes              |
| PASIEN      | `pasien@klinik.example`      | `password123` | Own data only    |

These accounts are development-only. Production seeding is blocked unless `ALLOW_SEED=true` with a strong `SEED_PASSWORD`.

## Core commands

| Command                 | Purpose                                                              |
| ----------------------- | -------------------------------------------------------------------- |
| `npm run dev`           | Start the development server.                                        |
| `npm run verify:all`    | Lint, format check, typecheck, unit tests, build, and OpenAPI check. |
| `npm run test:coverage` | Run tests with coverage thresholds.                                  |
| `npm run db:setup`      | Generate Prisma client, apply migrations, and seed local data.       |
| `npm run e2e`           | Run HTTP end-to-end checks against a running server.                 |
| `npm run queue:worker`  | Run the BullMQ worker when `QUEUE_MODE=redis`.                       |

Full protocol: [`TESTING.md`](TESTING.md).

## Security posture

- NextAuth credentials + JWT, DB session revalidation, and invalid-session blocking.
- Fail-closed RBAC with role-aware redaction; RESEPSIONIS cannot read the patient API.
- Signed audit records with actor, role, method, path, IP, and user-agent context.
- Rate limiting, same-origin mutation checks, and `Cache-Control: no-store` on API responses.
- HMAC-signed queue jobs and Redis production checks for password/TLS on public hosts.
- Human approval gate (HMAC-signed, 30-minute TTL) for real outbound actions.
- Production guards reject placeholder secrets, `SYNC_MODE=true`, and disabled approval.

No system can be guaranteed unhackable. Before any real deployment, complete the [production checklist](docs/PRODUCTION-CHECKLIST.md), external penetration testing, and legal/privacy review. Report vulnerabilities privately via [SECURITY.md](SECURITY.md).

## Repository map

```text
app/         Next.js App Router UI + API routes
agents/      Seven domain agents
components/  Shared UI primitives and feature panels
lib/         Auth, RBAC, crypto, audit, queue, and guards
prisma/      Schema, migrations, and local seed
scripts/     Worker, E2E, queue checks, screenshot capture
tests/       Vitest suites
docs/        Architecture, API, security, and operations docs
.github/     CI, CodeQL, Dependabot, templates, CODEOWNERS
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Structure](docs/STRUCTURE.md)
- [Production checklist](docs/PRODUCTION-CHECKLIST.md) · [Threat model](docs/THREAT-MODEL.md)
- [Privacy & data handling](docs/PRIVACY-DATA-HANDLING.md) · [Incident response](docs/INCIDENT-RESPONSE.md)
- [Testing](TESTING.md) · [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Changelog](CHANGELOG.md)

This README is informational and is not legal or medical advice.

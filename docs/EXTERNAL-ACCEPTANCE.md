# External Acceptance & Sign-off Runbook

This document separates **what code can prove** from **what a human owner must evidence**.
`npm run preflight:production` validates environment/client configuration and prints every item
below as `[MANUAL]`. It never marks them complete. Nothing in this file is signed, and no report,
key, tenant, approval, or clinical validation is claimed to exist.

## Status (honest, as of this repository revision)

| Item                                     | Owner                 | Status                       | Evidence required to become complete                                       |
| ---------------------------------------- | --------------------- | ---------------------------- | -------------------------------------------------------------------------- |
| Clinic SOP signed                        | Clinic leadership     | **NOT SIGNED**               | Dated signature page in `SOP-KLINIK.md` or scanned original                |
| Triage threshold clinical validation     | Dokter/perawat klinik | **NOT VALIDATED**            | Signed validation memo with dataset, sensitivity/specificity, and approval |
| Vendor DPA (WhatsApp/telepon/SMTP/cloud) | Legal/DPO             | **NOT SIGNED**               | One signed DPA per processor; template below                               |
| DPO/DPP appointment                      | Clinic leadership     | **NOT APPOINTED**            | Decree/letter with name, contact, and scope                                |
| KMS/HSM + backup restore drill           | Infra owner           | **NOT PROVISIONED/RECORDED** | Key IDs, rotation record, dated restore report                             |
| SIEM/WORM sink + alerts                  | Infra/SecOps          | **NOT PROVISIONED**          | Tenant/bucket policy, retention, alert rule export, sample alert           |
| Penetration test                         | Independent tester    | **NOT PERFORMED**            | Scope, report, findings, remediation + retest                              |
| HA/failover + private networking         | Infra owner           | **NOT PROVISIONED**          | Firewall/TLS evidence, failover drill                                      |
| On-call alerting & incident drill        | Ops owner             | **NOT ACTIVE**               | Rota, escalation tree, dated tabletop exercise                             |
| GitHub admin protections                 | Repo admin            | **PARTIALLY VERIFIED**       | See `GITHUB-SETUP.md`; API returned `401` for branch protection            |
| Clinical go-live approval                | Clinic leadership     | **NOT GRANTED**              | Signed go-live decision referencing all items above                        |

A checklist item may only be ticked when the evidence column contains a real, dated artifact.
Do not use this template itself as evidence.

---

## 1. SOP klinik & validasi triase

Draft: [`SOP-KLINIK.md`](SOP-KLINIK.md). Fill the signature table there, then record:

```text
SOP version: __________  Date: __________
Triage rule version: __________  (must match repository tag/commit: __________)
Clinical reviewer 1 (name/unit/signature/date): __________
Clinical reviewer 2 (name/unit/signature/date): __________
Clinic leader (name/title/signature/date): __________
Validation dataset window: __________  Records reviewed: __________
MERAH sensitivity/specificity or documented clinical judgement: __________
Decision: [ ] approved for use  [ ] rejected / needs revision
```

Until signed, the threshold rules are internal decision support only (see the medical disclaimer
in `README.md`).

## 2. Vendor DPA template (one per processor)

```text
Data controller: __________ (clinic)
Processor: __________ (WhatsApp/telepon/SMTP/cloud/vendor)
Effective date: __________
Categories of personal data: name, phone, appointment/triage content, patient identifier
(never full NIK/diagnosis in outbound messages; see privacy docs).
Purpose: treatment reminders and approved clinical follow-up only.
Instructions: process only on documented controller instruction; no secondary use.
Sub-processors: __________ (list or "none")
Retention/deletion: __________ (must align with 25-year clinical record policy)
Security: encryption in transit, access control, audit access, breach notification within ____ h
Audit/assistance: controller may request evidence and DSR support.
International transfer / location: __________
Termination and return/deletion: __________
Signatures: controller __________ / processor __________ / date __________
```

Status: **no signed DPA is present in this repository**. Real outbound providers stay `mock` and
`ALLOW_REAL_OUTBOUND=false` until this is completed.

## 3. KMS/HSM, secret manager, backup drill

```text
Secret manager: __________  Environment(s): __________
Secret names injected (not values): NEXTAUTH_SECRET, FIELD_ENCRYPTION_KEY, APP_SIGNING_KEY,
  FIELD_ENCRYPTION_KEY_PREVIOUS, DATABASE_URL, provider tokens, SMTP credentials
KMS/HSM key ID: __________  Rotation date: __________  Next rotation: __________
Backup target / object lock: __________  Retention: __________
Restore drill date: __________  Result: [ ] pass [ ] fail  Evidence file: __________
Commands used: npm run db:backup:pg ; npm run db:restore:pg -- --dry-run
```

## 4. SIEM/WORM, on-call & alert rules

Configure the sink outside this repo. Minimum alert set (see `docs/EXTERNAL-INFRA.md`):

- Repeated `401/403` and auth failures / rate-limit bursts.
- Approval denial, consent revocation followed by outbound attempt.
- Restore operations, seed-guard failures, `/api/ready` 503.
- `npm run audit:verify` failure and DLQ depth/replay events.

```text
SIEM tenant/bucket: __________  WORM/object-lock policy: __________
Retention: __________  Alert routing: __________  On-call rota: __________
Escalation: primary ____ min → secondary ____ min → clinical lead ____ min
Last tabletop exercise date: __________  Result: __________
```

## 5. Penetration test & clinical validation

```text
Tester (independent): __________  Scope: web/API/queue/infra  Dates: __________
Methodology: __________  Critical/High/Medium/Low counts: ____/____/____/____
Finding IDs + remediation commits: __________
Retest date/result: __________  Sign-off: __________
Clinical validation dataset: __________  Reviewers: __________
Decision: [ ] safe for real patients  [ ] not approved
```

No pentest report or clinical validation memo is included here. Do not treat the threat model as a
pentest.

## 6. DPO/DPP appointment & go-live decision

```text
Decree number/date: __________
DPO or DPP name/contact/scope (UU PDP No. 27/2022): __________
PDP review reference: __________
Go-live decision signed by clinic leadership: __________
Repository commit/tag approved for go-live: __________
```

## 7. What code already enforces (for reference, not sign-off)

- Production env guard: `RATE_LIMIT_MODE=redis`, no disabled human approval or MFA flag, strong
  non-placeholder secrets, HTTPS origin, no seed flags.
- `npm run preflight:production`: configuration gate + printed manual list.
- Mandatory MFA for `ADMIN`/`DOKTER`, consent self-service, signed audit, DLQ replay validation,
  Prisma client reconciliation, and Redis/TLS checks in queue code.

These controls reduce risk but **do not substitute** for the signatures and provisioned
infrastructure above.

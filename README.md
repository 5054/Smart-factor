# ZRA–Zamtel Smart-Factor

Mobile app entry for the **Zamtel–ZRA 2026 Innovation Challenge** (ZCAS University team).

Smart-Factor turns a verified ZRA Smart Invoice into same-day working capital for a VAT-registered supplier, and sets the VAT aside in a ring-fenced wallet so it reaches ZRA on time. Full concept and research: [`docs/ZRA_Zamtel_Smart_Factor_Documentation.docx`](docs/ZRA_Zamtel_Smart_Factor_Documentation.docx).

> **Prototype notice:** All ZRA VSDC, Zamtel Money and lender integrations in this repository are **simulations**. No real taxpayer data, money or credentials may be used.

## Team and branches

The team has **5 registered members** (the challenge allows 3–5): four builders, including the team leader, and one member who produces the submission video outside this repository.

| Branch | Owner | Scope |
| --- | --- | --- |
| `main` | Team leader — Schneiders (George Kasanga) | Protected; tested, demo-ready release only |
| `develop` | Team leader | Protected; integration branch where PRs merge after review |
| `feature/app-scaffold` | Team leader | **Merged first.** Shared Flutter folder structure, theme, navigation, role switching, API client base URL |
| `feature/core-engine` | Dev 1 | Database schema, deterministic VAT/split rules, SHA-256 audit log, unit tests |
| `feature/mock-services` | Dev 2 | Mock `/vsdc`, `/zamtel` and `/lender` endpoints + 10 synthetic test invoices |
| `feature/supplier-app` | Dev 3 | QR/Mark ID scanner, supplier home, early-cash quote, operating and VAT wallets |
| `feature/buyer-oversight-app` | Dev 4 | Buyer confirmation + PIN commitment, ZRA/Zamtel oversight metrics, fraud alert queue |

_Branch owners are assigned by the team leader._

## Build order

1. **Day 1 — contract and scaffold.** Dev 1 and Dev 2 agree the JSON fields in [`docs/api-contract.md`](docs/api-contract.md). The leader merges `feature/app-scaffold` into `develop`.
2. **Then branch off.** Dev 3 and Dev 4 update their branches from `develop` *after* the scaffold is merged, so they never create competing `main.dart` or routing files.
3. Everyone builds on their own branch and opens PRs into `develop`.
4. When `develop` is demo-ready, the leader opens a PR from `develop` into `main`.

## Branch model

```
main      ← protected; release-ready demo only (leader merges from develop)
develop   ← protected; integration branch; all PRs target here
feature/* ← one per developer
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the rules and [SECURITY.md](SECURITY.md) for security practice.

## Planned stack

Flutter (Dart) app · Supabase (PostgreSQL, Auth, Row Level Security) · Node.js mock services. To be confirmed by the team before building.

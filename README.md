# ZRA–Zamtel Smart-Factor

Mobile app entry for the **Zamtel–ZRA 2026 Innovation Challenge** (ZCAS University team).

Smart-Factor is buyer-confirmed invoice finance (reverse factoring) built on ZRA Smart Invoice data. A VAT-registered supplier scans a verified Smart Invoice, the corporate buyer confirms delivery and commits to pay on the due date, a licensed lender advances cash on Day 1, and the VAT share is set aside in a ring-fenced VAT wallet so it reaches ZRA on time. On the due date the buyer's payment is split automatically between the lender and the supplier.

> **Prototype notice:** All ZRA VSDC, Zamtel Money and lender integrations in this repository are **simulations**. No real taxpayer data, money or credentials may be used. Every simulated screen carries a visible **SIMULATION** badge.

## Requirements and reference documents

Read these before building. They are the source of truth for scope, rules and build order. Each has a Markdown copy (for reading and diffing on GitHub) and the original Word file in [`docs/requirements/docx/`](docs/requirements/docx/).

| Document | Use it for |
| --- | --- |
| [Prototype Requirements Specification](docs/requirements/ZRA_Zamtel_Smart_Factor_Prototype_Requirements_Specification.md) | **Primary spec.** Functional requirements (`FR-A`…`FR-M`), business rules (`BR-01`–`BR-12`), non-functional, integration and data requirements, MVP list, acceptance scenarios and open decisions |
| [Feature Dependencies and Development Order](docs/requirements/ZRA_Zamtel_Smart_Factor_Feature_Dependencies_and_Development_Order.md) | What depends on what, build stages 0–5, parallel work, hand-offs, integration gates and end-to-end test scenarios |
| [Division of Work](docs/requirements/Smart_Factor_Division_of_Work.md) | Who owns which module |
| [Concept Brief (with findings and AI assistant)](docs/requirements/ZRA_Zamtel_Smart_Factor_Concept_Brief_Final_With_Findings_and_AI_Assistant.md) | Original pitch, proposed enhancements, Virtual Assistant and Financial Intelligence concepts. **Sections 1–5 describe the original escrow model, which sections 9–10 and the spec replace** (see below) |
| [Concept & Technical Documentation](docs/ZRA_Zamtel_Smart_Factor_Documentation.docx) | Research, legal and regulatory framework, worked money flow, fraud rules R1–R8, risks and roadmap |
| [API contract (draft)](docs/api-contract.md) | Shared JSON fields, mock endpoints, rules-engine outputs, audit event format |

**If documents disagree:** the Requirements Specification wins, then the Dependencies document, then the Technical Documentation. The concept brief's original model is replaced on these points:

| Original concept brief said | Build this instead |
| --- | --- |
| Buyer locks K116,000 in escrow on Day 0 | Buyer gives an **irrevocable payment commitment** and pays on the due date (DEC-01 still open) |
| K16,000 VAT is paid straight to ZRA at settlement | VAT goes to a **ring-fenced VAT wallet** that pays ZRA through the normal return; it is not the final VAT liability (`BR-06`, `BR-07`) |
| Platform blocks credit-note cancellations | **Detect, don't block:** freeze, recalculate, alert, review (`BR-08`, `FR-H-*`) |
| Zamtel advances the money | A **BoZ-licensed bank/NBFI** lends; Zamtel Money provides wallets, collection and payouts (`BR-03`, `BR-04`) |
| "100% assurance", "zero fraud" | Measurable targets; a fraud flag starts a review and is never proof (`FR-I-010`) |

## How it works (worked example)

K116,000 invoice (K100,000 net + K16,000 VAT), 60-day terms, 80% advance, 2.5% fee. These are demo values; rates are configurable (`BR-05`).

| Stage | Operating wallet | VAT wallet | Lender | ZRA |
| --- | ---: | ---: | ---: | ---: |
| Day 1: advance 80% of net = K80,000 | +64,000 | +16,000 | −80,000 | |
| By the 18th: VAT return paid | | −16,000 | | +16,000 |
| Day 60: buyer pays K116,000 | +34,000 | | +82,000 | |
| **Net** | **98,000** | **0** | **+2,000 fee** | **16,000** |

Core flow (from the Dependencies document):

```
Auth & roles → Supplier profile → Invoice submission → Mock ZRA verification
→ Buyer review & delivery confirmation → Buyer payment commitment
→ Financing request & mock lender decision → VAT / operating allocation
→ Wallet / collection simulation → Split settlement → Reconciliation
```

Cross-cutting: audit log (from day one), fraud rules, notifications, Virtual Assistant, Financial Intelligence and oversight dashboards all consume events from this flow.

## Team and modules

| Module | Owner | Covers |
| --- | --- | --- |
| 1. Authentication, user management & supplier | **George** (team leader) | Registration, OTP + PIN login, roles, profiles, supplier dashboard, invoice submission / QR capture |
| 2. Buyer & invoice verification | **Kelvin** | Mock ZRA VSDC verification, buyer dashboard, invoice review, delivery confirmation, payment commitment |
| 3. Financing, wallet & settlement engine | **Kondwani** | Financing request, mock lender, advance/fee calculation, VAT allocation, wallets, split settlement, reconciliation |
| 4. Intelligence, security & oversight | **Ephraim** | Audit log (hash chain), fraud rules, Virtual Assistant, Financial Intelligence, oversight dashboard |
| 5. Quality assurance | **Rhoda** | Tests every feature, logs defects, verifies fixes, runs end-to-end scenarios |

**Hand-offs:** George publishes user, organisation and invoice records → Kelvin publishes verification results and buyer commitment → Kondwani publishes financing, wallet and settlement records → Ephraim sets the audit/event format first, then consumes everything else.

## Build order

| Stage | Work | Rhoda tests |
| --- | --- | --- |
| **0. Shared foundation** | Agree entities and IDs (User, Organisation, Supplier/Buyer Profile, Invoice, Verification, Buyer Commitment, Financing Request, Wallet, Settlement, Fraud Alert, Audit Event), roles, status values and transitions, error format, mock API contracts ([`docs/api-contract.md`](docs/api-contract.md)). Set up the repo, environment, seeded accounts and sample invoices. Ephraim's audit helper is ready to call. | — |
| **1. Auth + supplier/invoice** | Login and role routing, profiles, invoice capture, mock ZRA verification | Login, role access, valid invoice, invalid Mark ID, field mismatch |
| **2. Buyer confirmation** | Buyer list/detail, confirm/dispute, payment commitment | Correct invoice shown; cannot confirm another buyer's invoice; commitment timestamped |
| **3. Financing + settlement** | Financing request, mock lender, advance/fee, VAT/operating split, wallets, settlement, reconciliation | Happy path, rejected/held cases, totals, duplicate financing |
| **4. Cross-cutting controls** | Audit events across the flow, fraud flags and holds, oversight metrics, health dashboard, in-app notifications | Credit note, wallet change, role isolation |
| **5. Assistant + demo** | Virtual Assistant shell and FAQ content, then live status; full seeded demo run | End-to-end testing, retest of fixes |

A feature is done only after passing the five integration gates: contract agreed → prerequisite works → integration works → Rhoda tests → retest and accept.

## MVP scope

**Must-have:** OTP/PIN login and roles · Smart Invoice QR/Mark ID capture with simulated verification · buyer confirmation and commitment · financing quote, acceptance and mock lender · VAT set-aside wallet · deterministic split settlement and reconciliation · fraud rules (unknown, mismatch, duplicate, double financing, credit note, unusual value, TPIN mismatch, wallet change) · hash-chained audit log and step-up verification.

**Should-have (bounded demo):** animated Virtual Assistant · Financial Intelligence on synthetic data · supplier health dashboard and oversight metrics.

**Explore / out of scope:** VAT-specific financing (mock-up only); live ZRA/Zamtel/lender/PACRA integrations, real money, binding tax calculations, ML fraud models.

## Rules every module follows

- **Rules decide money; AI explains it.** All amounts, splits and eligibility come from one deterministic, unit-tested rules engine. Nothing else recalculates them (`BR-10`, `BR-11`).
- **Verify, don't trust.** Invoice amounts come from the (mock) ZRA record, never from user input (`BR-01`, `IR-A-002`).
- **No financing** without a verified invoice and a buyer commitment, and never twice on the same receivable (`BR-02`, `BR-09`).
- **The assistant never** approves financing, decides tax liability, edits invoices, changes accounts or starts payments (`FR-J-008`).
- **Repeated callbacks never cause double payouts** (`FR-G-008`, `NFR-A-010`).
- **Unavailable services show a pending or failed state**; the app never assumes success (`IR-A-006`).
- **Every state change is audited**, and users only see their own organisation's data (`FR-M-004`, `NFR-A-004`).

## Open decisions (agree before parallel coding)

| ID | Decision |
| --- | --- |
| DEC-01 | Buyer payment mechanism: escrow lock, irrevocable commitment, or collection account (spec favours commitment) |
| DEC-02 | Exact VAT wallet funding and remittance flow |
| DEC-03 | Lender role, fee model, underwriting and recourse |
| DEC-04 | Which assistant functions ship, and whether the animated character is in the MVP |
| DEC-05 | Financial Intelligence: rule-based indicators only, or a small forecast |
| DEC-06 | Performance targets, test devices and deployment environment |
| DEC-07 | Data fields, consent wording, retention and privacy controls |
| — | Where the rules engine runs (server side, so the client cannot tamper with amounts), rounding rule, status transitions, and who owns the shared API contract |

## Branches and pull requests

Each member works on their own module branch and opens a pull request into `main`. A PR is merged only after the team leader approves it and Rhoda has tested it.

| Branch | Owner |
| --- | --- |
| `main` | Protected. Approved, tested features only |
| `feature/auth-supplier` | George |
| `feature/buyer-verification` | Kelvin |
| `feature/financing-settlement` | Kondwani |
| `feature/intelligence-oversight` | Ephraim |
| `test/qa` | Rhoda (test data, test scripts) |

Bug fixes use `fix/<module>-<short-name>`, for example `fix/buyer-verification-tpin-check`.

> The older remote branches (`develop`, `feature/app-scaffold`, `feature/core-engine`, `feature/mock-services`, `feature/supplier-app`, `feature/buyer-oversight-app`) are from an earlier split of work and are no longer used.

**Automatic notifications.** [`.github/workflows/pr-notify.yml`](.github/workflows/pr-notify.yml) comments on every pull request:

- **When it is opened**, it mentions the team leader for approval, Rhoda for testing and the module owner, and requests their reviews. If `docs/api-contract.md` or `docs/requirements/` changed, it mentions every module owner.
- **When it is merged**, it mentions the whole team so everyone merges the updated `main` into their branch, and asks Rhoda for a regression check.
- **When it is closed without merging**, it tells the module owner and the leader.

Who gets mentioned is set in [`.github/team.json`](.github/team.json). Update it when someone's GitHub username changes.

See [CONTRIBUTING.md](CONTRIBUTING.md) for workflow rules and [SECURITY.md](SECURITY.md) for security practice.

## Technology baseline (proposed)

| Layer | Choice |
| --- | --- |
| App | Flutter (Dart), Android and iOS |
| Backend and auth | Supabase: PostgreSQL, phone OTP, Row Level Security |
| Mock institutional APIs | Node.js/Express: `/vsdc`, `/zamtel`, `/lender` |
| Rules and audit engine | Pure, unit-tested functions; SHA-256 hash-chained audit log |

To be confirmed by the team before development (Requirements Specification §9).

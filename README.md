# ZRA–Zamtel Smart-Factor

Mobile app entry for the **Zamtel–ZRA 2026 Innovation Challenge** (ZCAS University team).

Smart-Factor is buyer-confirmed invoice finance built on ZRA Smart Invoice data. A supplier scans a verified Smart Invoice, the buyer confirms delivery and commits to pay on the due date, a licensed lender advances cash on Day 1, and the VAT share goes into a ring-fenced VAT wallet so it reaches ZRA on time. On the due date the buyer's payment is split automatically between the lender and the supplier.

> **Prototype notice:** All ZRA VSDC, Zamtel Money and lender integrations in this repository are **simulations**. No real taxpayer data, money or credentials may be used. Every simulated screen shows a visible **SIMULATION** badge.

## Team leadership

**Team leader: George Kasanga ([@5054](https://github.com/5054)).** The team leader owns this repository and decides scope, branch structure, workflow, tooling and the open decisions listed below. Changes to this README, `CONTRIBUTING.md`, `.github/`, `scripts/` or branch rules are made by the team leader, or proposed in an issue first and approved by the leader before any pull request.

## Team and modules

Taken from the team's [Division of Work](docs/requirements/Smart_Factor_Division_of_Work.md).

| Module | Owner | Branch | Covers |
| --- | --- | --- | --- |
| 1. Authentication, user management and supplier | George (team leader) | `feature/auth-supplier` | Registration, login and roles, profiles, supplier dashboard, invoice submission |
| 2. Buyer and invoice verification | Kelvin | `feature/buyer-verification` | Mock ZRA verification, buyer dashboard, invoice review, delivery confirmation |
| 3. Financing, wallet and settlement engine | Ephraim | `feature/financing-settlement` | Financing requests, advance calculation, VAT allocation, split settlement |
| 4. Intelligence, security and oversight | Kondwani | `feature/intelligence-oversight` | Virtual Assistant, financial intelligence, fraud monitoring, audit log, oversight dashboard |
| 5. Quality assurance | Rhoda | `test/qa` | Tests every feature, records defects, verifies fixes, end-to-end testing |

## Branch guide

> **Proposed change:** a simpler `frontend` / `backend` / `main` structure is described in [docs/BRANCHES.md](docs/BRANCHES.md). It needs the team leader's approval; until then the guide below applies.

| Branch | Owner | What goes here | Start with |
| --- | --- | --- | --- |
| `main` | George (team leader) | Demo-ready releases only. Only the team leader merges into it. | — |
| `develop` | George (team leader) | Integration branch. All module pull requests target it. | — |
| `feature/auth-supplier` | **George** | App skeleton (folders, theme, navigation, role switching), registration, OTP + PIN login, roles and profiles, supplier dashboard, invoice submission and QR capture | App skeleton and login first; every other module builds on them |
| `feature/buyer-verification` | **Kelvin** | Mock ZRA VSDC service (`/vsdc`), invoice verification, buyer dashboard, invoice review, delivery confirmation, buyer payment commitment | Mock `/vsdc` service and sample invoices |
| `feature/financing-settlement` | **Ephraim** | Rules engine (advance, fee, VAT set-aside, Day-60 split), mock lender (`/lender`) and Zamtel Money (`/zamtel`) services, wallets, settlement, reconciliation, credit-note recalculation | Rules engine with unit tests for the worked example |
| `feature/intelligence-oversight` | **Kondwani** | Hash-chained audit log, fraud rules, Virtual Assistant, Financial Intelligence, oversight dashboard | Audit log helper first, since every module calls it |
| `test/qa` | **Rhoda** | Test plans, test data, defect log, end-to-end scenarios | Test cases for login and invoice verification |

Branch names describe the module, not the person, so they stay the same if work is reassigned.

## How work reaches `main`

```
feature/<module>  →  pull request  →  develop  →  pull request  →  main
   (owner)           (leader approves,             (leader only,
                      Rhoda tests)                  demo-ready)
```

1. Work only on your own module branch.
2. Open a pull request from your branch into **`develop`**. The team leader reviews it and Rhoda tests it before it is merged.
3. When `develop` is stable and demo-ready, the team leader merges `develop` into **`main`**.
4. Nobody opens pull requests straight into `main` except the team leader.

`main` and `develop` are protected: direct pushes are rejected and every merge needs the team leader's approval.

## Requirements and reference documents

Read these before building. Each has a Markdown copy for reading on GitHub and the original Word file in [`docs/requirements/docx/`](docs/requirements/docx/).

| Document | Use it for |
| --- | --- |
| [Prototype Requirements Specification](docs/requirements/ZRA_Zamtel_Smart_Factor_Prototype_Requirements_Specification.md) | **Primary spec**: functional requirements, business rules, MVP scope, acceptance scenarios, open decisions |
| [Feature Dependencies and Development Order](docs/requirements/ZRA_Zamtel_Smart_Factor_Feature_Dependencies_and_Development_Order.md) | What depends on what, build stages and test scenarios |
| [Division of Work](docs/requirements/Smart_Factor_Division_of_Work.md) | Module ownership |
| [Concept Brief](docs/requirements/ZRA_Zamtel_Smart_Factor_Concept_Brief_Final_With_Findings_and_AI_Assistant.md) | Original pitch, Virtual Assistant and Financial Intelligence concepts |
| [Concept and Technical Documentation](docs/ZRA_Zamtel_Smart_Factor_Documentation.docx) | Research, legal framework, worked money flow, fraud rules, risks |
| [API contract (draft)](docs/api-contract.md) | Shared JSON fields, mock endpoints, rules-engine outputs, audit event format |
| [User flows (proposed)](docs/flows.md) | Every screen-by-screen flow, with who reviews each one |
| [Branch structure (proposed)](docs/BRANCHES.md) | Proposed `frontend` / `backend` / `main` branches |

**If documents disagree,** the Requirements Specification wins, then the Feature Dependencies document. Anything still unclear goes to the team leader.

The concept brief's original model is replaced on these points:

| Original concept brief | Build this instead |
| --- | --- |
| Buyer locks the full amount in escrow on Day 0 | Buyer gives a payment commitment and pays on the due date |
| VAT paid straight to ZRA at settlement | VAT goes to a ring-fenced VAT wallet that pays ZRA through the normal return |
| Platform blocks credit notes | Detect, don't block: freeze, recalculate, alert, review |
| Zamtel advances the money | A BoZ-licensed bank or NBFI lends; Zamtel Money provides wallets, collection and payouts |

## Worked example

K116,000 invoice (K100,000 net + K16,000 VAT), 60-day terms, 80% advance, 2.5% fee. Demo values only; rates are configurable.

| Stage | Operating wallet | VAT wallet | Lender | ZRA |
| --- | ---: | ---: | ---: | ---: |
| Day 1: advance 80% of net (K80,000) | +64,000 | +16,000 | −80,000 | |
| By the 18th: VAT return paid | | −16,000 | | +16,000 |
| Day 60: buyer pays K116,000 | +34,000 | | +82,000 | |
| **Net** | **98,000** | **0** | **+2,000 fee** | **16,000** |

## Rules every module follows

- **Rules decide money.** All amounts, splits and eligibility come from one tested rules engine; no screen recalculates them.
- **Verify, don't trust.** Invoice amounts come from the mock ZRA record, never from what the user types.
- **No financing** without a verified invoice and a buyer commitment, and never twice on the same invoice.
- **The assistant explains; it never** approves financing, decides tax, edits invoices or starts payments.
- **Every state change is audited**, and users see only their own organisation's data.

## Open decisions

The team leader confirms each of these before parallel coding starts. Propose options in an issue; do not decide them in a pull request.

| ID | Decision |
| --- | --- |
| DEC-01 | Buyer payment mechanism (commitment vs collection account) |
| DEC-02 | Exact VAT wallet funding and remittance flow |
| DEC-03 | Lender fee model and recourse |
| DEC-04 | Which assistant features ship in the MVP |
| DEC-05 | Financial intelligence: rule-based indicators or a small forecast |
| DEC-06 | Test devices and deployment environment |
| DEC-07 | Data fields, consent wording and retention |

## Technology baseline (proposed)

Flutter (Dart) app · Supabase (PostgreSQL, phone OTP, Row Level Security) · Node.js mock services for `/vsdc`, `/zamtel`, `/lender` · SHA-256 hash-chained audit log. To be confirmed by the team leader before development.

See [CONTRIBUTING.md](CONTRIBUTING.md) for workflow rules and [SECURITY.md](SECURITY.md) for security practice.

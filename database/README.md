# Database (PostgreSQL)

**Owner: Ephraim** (TD-03). Schema, migrations and demo seed data for Smart-Factor. The app never talks to the database directly: only the auth API and the backend services do.

Design: [roles-and-auth.md](../docs/roles-and-auth.md) (accounts and sign-in) and [financing-design.md](../docs/financing-design.md#4-database-tables-postgresql) (invoices, financing, wallets, settlement).

## Run it locally

Needs Docker Desktop (running) and Node 20.6+.

```bash
cd database
cp .env.example .env      # then change the password; .env is never committed
npm install
npm run db:up             # PostgreSQL 16 in Docker
npm run migrate           # applies new files in migrations/
npm run seed              # demo businesses and admin accounts
```

`npm run db:reset` wipes the local database and rebuilds it from scratch.

```bash
npm test                  # builds a throwaway database from the migrations, tests every rule, drops it
```

The tests need the Docker database running; they never touch your development data.

## Rules

- **Never edit a migration that has been merged.** The runner stores each file's checksum and stops if an applied file changes. Add a new numbered file instead (`002_...sql`).
- Each migration runs in one transaction: all of it applies or none of it.
- Money is **integer ngwee** (`bigint`). Decimal strings (`"116000.00"`) exist only at the API edge, converted with `rules-engine/src/money.js`.
- Codes, PINs and refresh tokens are stored as **hashes only**.
- Seed data is **synthetic**. Businesses match the mock VSDC taxpayers (`mock-services/vsdc/src/data/taxpayers.json`).

## Migrations

| File | Adds |
| --- | --- |
| `001_auth.sql` | `businesses`, `users` (four roles), `otp_codes`, `sessions` |
| `002_invoices.sql` | `invoices`, `invoice_verifications`, `buyer_decisions`, `buyer_commitments` |
| `003_financing.sql` | `consents`, `financing_requests`, `wallets`, `wallet_transactions` (+ `wallet_balances` view), `collections`, `settlement_legs` |
| `004_transitions_and_audit.sql` | `status_transitions`, `audit_events`; fixes so the API's `transition()` works with 003; no TRUNCATE on history tables |

**002** follows `financing-design.md` section 4, split to match Kelvin's records in `buyer-verification/`, so its in-memory store moves to PostgreSQL one-to-one:

- `invoices`: one row per supplier and Mark ID. A Mark ID can be **registered** (verified or later) only once across all suppliers (FR-C-006); failed attempts don't block a retry.
- `invoice_verifications`: every verification attempt with its checks and raw VSDC response. Append-only; one `verified` record per Mark ID.
- `buyer_decisions`: every buyer decision, oldest first. Append-only. Only an active buyer whose business TPIN is the invoice's buyer TPIN can decide (FR-B-003), and not after committing.
- `buyer_commitments`: one per invoice, never changed. Must follow a confirmed latest decision, for exactly the ZRA total, with a due date not in the past.

**003** follows `financing-design.md` sections 1-5 and uses the rules engine's names (states, `lender_repayment` / `supplier_residual`, `<provider_ref>:<leg>` keys). The database refuses:

- figures that don't add up (operating + VAT = advance, advance + interest = repayment), a term over `max_term_days`, or a due date other than the buyer's committed one;
- a request for an invoice that isn't buyer-confirmed and committed, from a non-compliant supplier (TD-06), or without live consent to share it with the lender;
- a second live request for the same invoice (BR-02); a declined or failed one can be retried;
- debiting the VAT wallet for anything but VAT (BR-06), a supplier wallet or the escrow going below zero, paying into a held or closed wallet;
- a payment from anyone but the invoice's buyer, a repeated `provider_ref`, or collecting more than the invoice total (OVERPAYMENT);
- payout legs to the wrong kind of wallet, legs adding up to more than the payment, the lender getting more than the repayment, a wrong idempotency key, completing without Zamtel's reference or into a held wallet, and any leg move other than `pending → completed / failed`, `failed → pending` (one more attempt).

`consents` isn't in the design: it records the supplier's agreement to share the invoice with the lender (FR-E-004).

**004** adds the two tables the API's `transition()` helper (`api/src/lib/transitions.js`) writes to, and adjusts 003 so that helper's plain `UPDATE ... SET state` works:

- `status_transitions`: one row per state change (invoice, financing, payout leg), with who and why. Append-only; times use `clock_timestamp()` so moves keep their real order.
- `audit_events`: the hash-chained audit log (FR-M-004). Module 4 (Kondwani) computes the hashes and verifies the chain; the database keeps it a single line (one first event, one successor per event, unique hashes) and refuses edits, deletes and TRUNCATE.
- Going `on_hold` fills `held_from` by itself; leaving goes back there or to `under_review`.
- Retrying a failed payout leg (`failed → pending`) counts the attempt by itself. Zamtel's reference can be saved while a leg is pending; it is still required to complete, and a completed leg never changes.
- Every history table refuses `TRUNCATE` (row triggers don't catch it).

Still to come: `flags` (with Kondwani); row-level security.

## Seeded accounts

| Account | Role | Notes |
| --- | --- | --- |
| `zamtel.admin@smart-factor.test` | Zamtel-Admin | `pending` until a PIN is set through an email code |
| `zra.admin@smart-factor.test` | ZRA-Admin | Same |
| TPINs `1000000001`–`1000000004` | Businesses | Verified, compliant |
| TPIN `1000000009` | Business | Non-compliant: can't request financing |

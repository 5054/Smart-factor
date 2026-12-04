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

**002** follows `financing-design.md` section 4, split to match Kelvin's records in `buyer-verification/`, so its in-memory store moves to PostgreSQL one-to-one:

- `invoices`: one row per supplier and Mark ID. A Mark ID can be **registered** (verified or later) only once across all suppliers (FR-C-006); failed attempts don't block a retry.
- `invoice_verifications`: every verification attempt with its checks and raw VSDC response. Append-only; one `verified` record per Mark ID.
- `buyer_decisions`: every buyer decision, oldest first. Append-only. Only an active buyer whose business TPIN is the invoice's buyer TPIN can decide (FR-B-003), and not after committing.
- `buyer_commitments`: one per invoice, never changed. Must follow a confirmed latest decision, for exactly the ZRA total, with a due date not in the past.

Still to come: `financing_requests`, `wallets`, `wallet_transactions`, `collections` and `settlement_legs`; `status_transitions`, `flags` and `audit_events`; row-level security.

## Seeded accounts

| Account | Role | Notes |
| --- | --- | --- |
| `zamtel.admin@smart-factor.test` | Zamtel-Admin | `pending` until a PIN is set through an email code |
| `zra.admin@smart-factor.test` | ZRA-Admin | Same |
| TPINs `1000000001`–`1000000004` | Businesses | Verified, compliant |
| TPIN `1000000009` | Business | Non-compliant: can't request financing |

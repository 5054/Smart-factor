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

Still to come: `invoices` and `buyer_commitments`; `financing_requests`, `wallets`, `wallet_transactions`, `collections` and `settlement_legs`; `status_transitions`, `flags` and `audit_events`; row-level security.

## Seeded accounts

| Account | Role | Notes |
| --- | --- | --- |
| `zamtel.admin@smart-factor.test` | Zamtel-Admin | `pending` until a PIN is set through an email code |
| `zra.admin@smart-factor.test` | ZRA-Admin | Same |
| TPINs `1000000001`–`1000000004` | Businesses | Verified, compliant |
| TPIN `1000000009` | Business | Non-compliant: can't request financing |

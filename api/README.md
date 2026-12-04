# Smart-Factor API

The backend API: auth routes and app routes in one Node.js process. Design: [docs/backend-design.md](../docs/backend-design.md).

This folder holds the shared **skeleton**. Feature routes are added by each `backend-<task>` branch.

## Run it

Requires Node.js 20.6 or newer (for `--env-file`).

```bash
cd api
npm install
cp .env.example .env      # then set JWT_SECRET (32+ characters) and the URLs
npm start                 # loads .env; http://localhost:4000/api/v1
npm test
```

For a database, start Ephraim's PostgreSQL first (`cd database && npm run db:up && npm run migrate && npm run seed`, see `database/README.md`) and use the same `DATABASE_URL`. The API also starts without one; `GET /api/v1/health` reports what is connected:

```json
{ "status": "ok", "database": "not_configured", "services": { "vsdc": "ok", "lender": "not_configured", "zamtel": "not_configured" } }
```

## What the skeleton gives every route

| Piece | File | What it does |
| --- | --- | --- |
| Request ID | `src/middleware/request-id.js` | `X-Request-Id` on every response, for logs and audit events |
| Auth | `src/middleware/auth.js` | `authenticate` verifies the session token (HS256) and sets `req.user = { id, businessId, role }`. Tokens are issued by the auth routes (Ephraim) |
| Roles | `src/middleware/auth.js` | `requireRole('buyer')`, `requireRole('zamtel_admin', 'zra_admin')`; anything else gets `403 FORBIDDEN` |
| Validation | `src/middleware/validate.js` | `validate({ body, query, params })` with zod schemas; handlers read the checked values from `req.valid` |
| Errors | `src/middleware/errors.js` | `throw new ApiError(status, code, message, details?)`; every error leaves in the contract format |
| Database | `src/lib/db.js` | `db.query` and `db.withTransaction(async (client) => ...)` |
| State changes | `src/lib/transitions.js` | `transition(client, audit, { entity, id, to, actor, auditEvent })`: locks the row, checks the move is allowed (financing-design §5), updates it, records it in `status_transitions` and writes the audit event |

## Adding routes

Protected routes are registered through `mount` in `createApp`; every route on that router already has a verified `req.user`:

```js
const app = createApp({
  config, db,
  mount(router, { db }) {
    router.get('/invoices', requireRole('supplier', 'buyer'), listInvoices(db));
  },
});
```

Rules for every route are in [backend-design.md §1](../docs/backend-design.md#five-rules-every-endpoint-follows): identity from the token, money only from `rules-engine/`, state changes only through `transition()`, external calls never assume success, and money-moving requests are idempotent.

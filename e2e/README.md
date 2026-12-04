# End-to-end tests (SIMULATION)

The demo story and the side flows from [`docs/flows.md`](https://github.com/5054/Smart-factor/blob/main/docs/flows.md), driven **over HTTP only**, the way the app uses the backend. The worked-example figures come from the shared fixture [`rules-engine/fixtures/worked-example.json`](../rules-engine/fixtures/worked-example.json); other scenarios use the mock VSDC records they name. Owner: Rhoda, with the module owners (docs/backend-design.md §6.2, `backend-e2e`).

| File | What it checks |
| --- | --- |
| `test/00-helpers.test.js` | The pure helpers, with no stack: the phone generator gives 25 sign-ups unique, valid 13-character Zamtel numbers (the old scheme repeated at the 10th), and the money helpers round-trip fixture amounts |
| `test/01-demo-story.e2e.test.js` | The K116,000 story from sign-up to settled: every role signs up or sets a PIN; the invoice is verified against the VSDC; the buyer confirms and commits; the quote matches the worked example; the lender approves (never named); Day 1 fills the operating and VAT wallets; VAT is paid; the buyer pays into escrow; the lender is repaid K81,600 first and the supplier K34,400; settled and reconciled; the supplier dashboard and the ZRA-Admin's oversight agree; every step is in the audit log and the hash chain checks out; each role sees only its own screens |
| `test/02-showcase-side-flows.e2e.test.js` | The two side flows the demo shows. **Double financing blocked**: another supplier can't register the Mark ID, asking twice returns the same financing, a new quote is refused. **Credit note after financing**: a K10,000 + K1,600 note is issued in ZRA after the advance; the check freezes the invoice, holds the financing, recalculates the reduced gross, over-advanced amount and VAT excess (derived from the fixture) and alerts the ZRA-Admin; nothing already paid is reversed; the ZRA-Admin agrees the reduced amount; the buyer pays it and the lender still gets K81,600 first |
| `test/03-side-flows.e2e.test.js` | The rest of the minimum test set: unknown Mark ID, bad signature, mismatch (then the corrected invoice goes through), duplicate, a **VSDC outage** that stays pending (503, nothing saved) and works when ZRA answers again, buyer identity, dispute with a reason, unusually large invoice flagged (not rejected), rejected TPIN, non-compliant buyer declined, wallet change before settlement holds the supplier payout and the Zamtel-Admin's release sends it and settles the invoice, a repeated Zamtel notification pays nothing twice, forged callbacks refused, **`X-Simulation` labels on all three mocks**, and **`/insights`**: every figure says whether it is an estimate, every hint says why, the lender is never named, admins are refused and `as_of` must be a date. One `todo` is **blocked**: `POST /assistant/ask` is not built (DEC-04 / issue #42) |
| `test/04-admin-flows.e2e.test.js` | The Zamtel-Admin screens and notifications: the buyer's inbox and per-user read state, unread filter and read-all; the dashboard totals and role gate; the read-only lending queue showing the decision, never the lender; escrow collections and settlement detail with both completed legs; the retry guard (only a failed leg, only the Zamtel-Admin); buyer account creation and filters, suspend/reactivate with a reason; the **overdue** job moving a financed invoice to overdue and flagging it for the Zamtel-Admin; the **VAT reminder** on the 15th only, once a month. In-process only: the jobs have no HTTP trigger |

## Run it

**Against its own stack (default).** Needs only PostgreSQL. Each file creates a fresh database next to `TEST_DATABASE_URL`, starts the three mocks and the API from this repo's code in the same process, and drops the database at the end:

```bash
cd e2e
TEST_DATABASE_URL=postgres://user:password@localhost:5432/anything npm test
```

Run `npm ci` in `api/`, `database/`, `rules-engine/`, `buyer-verification/` and the three `mock-services/` first (the stack imports them). No packages of its own.

`E2E_PAYOUT_HOLD_DAYS` overrides the supplier payout-hold window (default `14`, matching `PAYOUT_HOLD_DAYS` in `api/src/config.js`). File 03 uses it to choose a due date inside the hold window, so a longer window changes that scenario, not the test.

**Against a running backend** (e.g. `docker compose up` from [`docker/`](../docker/README.md)):

```bash
cd e2e
E2E_API_URL=http://localhost:4000/api/v1 E2E_VSDC_URL=http://localhost:4001 npm test
```

- The backend must run with `AUTH_DEV_CODES=true` (the docker default): sign-up codes come back in the responses.
- Start from a **fresh database** (`docker compose down -v` first): the seeded admins set their PIN here, and a Mark ID registers once.
- Only the demo story runs this way. Files 02, 03 and 04 reuse the mock's few Mark IDs or need the in-process jobs, so they need their own database: they show as skipped.
- Without `TEST_DATABASE_URL` or `E2E_API_URL` every HTTP test is skipped (`00-helpers` still runs).

Each HTTP file starts its own stack and takes about 20 seconds; `00-helpers` needs neither. Zamtel and the lender answer asynchronously, so the tests wait for each state (`until`) instead of sleeping.

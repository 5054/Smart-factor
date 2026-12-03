# Mock ZRA VSDC service (SIMULATION)

Module 2 (owner: Kelvin). A stand-in for the ZRA VSDC Smart Invoice API so the app can verify invoices without real ZRA access. **It is not connected to ZRA. All taxpayers, TPINs and invoices are synthetic.** Every response carries the header `X-Simulation: ZRA-VSDC-MOCK`; screens that show this data must show the SIMULATION badge.

No dependencies: it uses only Node's built-in `http` module and test runner.

## Run it

Requires Node.js 20 or newer.

```bash
cd mock-services/vsdc
npm start          # http://localhost:4001 (set PORT to change)
npm test
```

## Endpoints

From [`docs/api-contract.md`](../../docs/api-contract.md):

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/vsdc/invoices/{mark_id}` | Invoice object, `404 INVOICE_NOT_FOUND`, or `422 SIGNATURE_INVALID` |
| `GET` | `/vsdc/invoices/{mark_id}/credit-notes` | List of credit notes (empty list if none), or `404` if the invoice is unknown |
| `GET` | `/vsdc/taxpayers/{tpin}` | `{ "tpin", "name", "role", "compliant" }` for the sign-up TPIN check, or `404 TAXPAYER_NOT_FOUND` |
| `GET` | `/vsdc/taxpayers/{tpin}/compliance` | `{ "tpin", "compliant" }`, or `404 TAXPAYER_NOT_FOUND` |
| `GET` | `/health` | `{ "status": "ok" }` |

Errors use the shared format from the contract: `{ "error": { "code": "...", "message": "..." } }`.

As agreed in issue #5, invoices also return `supplier_name` and `buyer_name` (the screens need them, FR-C-003) and do not include a `status` field, because the platform sets the status after verification, not ZRA.

## Test scenarios

| Mark ID | Scenario | Expected result |
| --- | --- | --- |
| `ZRA-MK-000123` | Happy path, the README worked example (K116,000) | 200 |
| `ZRA-MK-000124` | Happy path for the second supplier and buyer (role isolation tests) | 200 |
| `ZRA-MK-000125` | Zero-rated invoice, VAT K0 | 200 |
| `ZRA-MK-000126` | Has credit note `ZRA-CN-000501` (reason 02, wrong price) | 200, one credit note |
| `ZRA-MK-000127` | Unusual value (K1,044,000) | 200; the fraud rule should flag it |
| `ZRA-MK-000128` | Buyer TPIN `1000000009` is not tax-compliant | 200; compliance check returns `false` |
| `ZRA-MK-000129` | Signature check fails | 422 `SIGNATURE_INVALID` |
| any other, e.g. `ZRA-MK-999999` | Unknown Mark ID | 404 `INVOICE_NOT_FOUND` |

Mismatch and duplicate cases are tested in the app, not here. Submit `ZRA-MK-000123` with a different buyer TPIN or amount (mismatch), or submit it twice (duplicate).

Send the header `X-Mock-Scenario` to test failure handling (IR-A-006):

| Value | Effect |
| --- | --- |
| `unavailable` | 503 `SERVICE_UNAVAILABLE` |
| `slow` | Waits 3 seconds, then answers normally |

## Taxpayers

| TPIN | Name | Role | Compliant |
| --- | --- | --- | --- |
| `1000000001` | Kafue Demo Supplies Ltd | Supplier | Yes |
| `1000000002` | Lusaka Demo Holdings Plc | Buyer | Yes |
| `1000000003` | Ndola Demo Engineering Ltd | Supplier | Yes |
| `1000000004` | Kitwe Demo Mining Services Ltd | Buyer | Yes |
| `1000000009` | Kabwe Demo Traders Ltd | Buyer | No |

Sample data lives in `src/data/`. The tests check that every invoice adds up (net + VAT = gross, VAT = net × rate) and that every TPIN and credit note points at a real record, so edit the JSON and run `npm test`.

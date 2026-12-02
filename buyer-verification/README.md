# Buyer and invoice verification

Module 2 (owner: Kelvin). Verification logic for Smart-Factor. No dependencies: it uses only Node's built-in `fetch` and test runner.

> The folder location is provisional until the team leader decides where shared backend code lives.

## Run the tests

Requires Node.js 20 or newer. The tests start the [mock VSDC service](../mock-services/vsdc/README.md) in-process, so nothing else needs to be running.

```bash
cd buyer-verification
npm test
```

## VSDC client (`src/vsdc-client.js`)

```js
import { createVsdcClient } from './src/vsdc-client.js';

const vsdc = createVsdcClient({ baseUrl: 'http://localhost:4001', timeoutMs: 5000 });
const result = await vsdc.getInvoice('ZRA-MK-000123');

if (result.ok) {
  // result.data is the ZRA invoice record
} else if (result.error.retryable) {
  // VSDC is down or slow: keep the invoice pending and try again later (IR-A-006)
} else {
  // Final: reject the invoice with result.error.code (FR-C-004)
}
// Store result.source with the verification result (FR-C-007)
```

| Method | Endpoint |
| --- | --- |
| `getInvoice(markId)` | `GET /vsdc/invoices/{mark_id}` |
| `getCreditNotes(markId)` | `GET /vsdc/invoices/{mark_id}/credit-notes` |
| `getTaxpayerCompliance(tpin)` | `GET /vsdc/taxpayers/{tpin}/compliance` |

Calls never throw for service problems. They return `{ ok: true, data, source }` or `{ ok: false, error: { code, message, retryable }, source }`.

`source` holds the URL, request time, HTTP status, raw response body and `simulation` (true when the response carried `X-Simulation`, so screens can show the SIMULATION badge).

| Error code | Retryable | Meaning |
| --- | --- | --- |
| `INVOICE_NOT_FOUND`, `TAXPAYER_NOT_FOUND` | No | Unknown Mark ID or TPIN |
| `SIGNATURE_INVALID` | No | ZRA signature check failed |
| `INVALID_INPUT` | No | Empty ID; VSDC was not called |
| `INVALID_RESPONSE` | No | VSDC answered with something unexpected |
| `SERVICE_UNAVAILABLE` | Yes | VSDC returned 5xx |
| `TIMEOUT` | Yes | No answer within `timeoutMs` |
| `NETWORK_ERROR` | Yes | VSDC could not be reached |

Pass `{ scenario: 'unavailable' | 'slow' }` as a second argument to force outages against the mock.

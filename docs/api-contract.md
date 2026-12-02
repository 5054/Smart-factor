# API contract (draft — to be confirmed by the team leader with module owners)

All services are **simulations**. Amounts are in Zambian kwacha as decimal strings with 2 decimal places (e.g. `"116000.00"`) so no precision is lost. Dates are ISO 8601 (`"2026-12-02"`). Field names use `snake_case`.

## Shared objects

### Invoice

| Field | Type | Example | Notes |
| --- | --- | --- | --- |
| `mark_id` | string | `"ZRA-MK-000123"` | Unique ZRA Smart Invoice ID |
| `invoice_number` | string | `"INV-2026-0042"` | Supplier's own number |
| `supplier_tpin` | string | `"1000000001"` | 10 digits, synthetic |
| `buyer_tpin` | string | `"1000000002"` | 10 digits, synthetic |
| `issue_date` | date | `"2026-12-02"` | |
| `due_date` | date | `"2027-01-31"` | |
| `net_amount` | decimal string | `"100000.00"` | |
| `vat_amount` | decimal string | `"16000.00"` | |
| `gross_amount` | decimal string | `"116000.00"` | `net_amount + vat_amount` |
| `vat_rate` | decimal string | `"0.16"` | `"0.00"` for zero-rated/exempt |
| `status` | enum | `"verified"` | see statuses below |

**Invoice `status` values:** `submitted` → `verified` → `buyer_confirmed` → `financed` → `settled`; side states `rejected`, `frozen` (credit note found), `overdue`.

### Credit note

| Field | Type | Notes |
| --- | --- | --- |
| `credit_note_id` | string | |
| `original_mark_id` | string | Links to the invoice |
| `reason_code` | string | `01` wrong product · `02` wrong price · `03` damaged goods · `04` wrong customer · `05` duplicated invoice · `06` excess supplies · `07` other |
| `net_amount`, `vat_amount` | decimal string | Amounts being reversed |
| `issue_date` | date | |

## Mock service endpoints (`/vsdc`: Kelvin · `/lender`, `/zamtel`: Kondwani)

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/vsdc/invoices/{mark_id}` | Invoice object, or `404` if unknown |
| `GET` | `/vsdc/invoices/{mark_id}/credit-notes` | List of credit notes |
| `GET` | `/vsdc/taxpayers/{tpin}/compliance` | `{ "tpin", "compliant": true/false }` |
| `POST` | `/lender/advances` | Body `{ mark_id, advance_rate }` → `{ advance_id, advance_amount, fee_amount, status }` |
| `POST` | `/zamtel/collections` | Body `{ mark_id, payer_tpin, amount }` → `{ collection_id, status }` |
| `POST` | `/zamtel/payouts` | Body `{ wallet_id, amount, purpose }` → `{ payout_id, status }`; `purpose` is `operating`, `vat_wallet`, `lender_repayment` |

## Rules engine outputs (Kondwani)

`quote_advance(invoice, advance_rate=0.80, fee_rate=0.025)` →

```json
{
  "advance_amount": "80000.00",
  "fee_amount": "2000.00",
  "vat_wallet_amount": "16000.00",
  "operating_wallet_amount": "64000.00",
  "repayment_amount": "82000.00"
}
```

`settle(invoice, advance)` → `{ "to_lender": "82000.00", "to_supplier": "34000.00" }`

## Audit event

| Field | Notes |
| --- | --- |
| `event_id` | sequence number |
| `event_type` | `invoice_submitted`, `invoice_verified`, `buyer_confirmed`, `advance_paid`, `credit_note_detected`, `settled`, `flag_raised` |
| `mark_id` | |
| `actor` | user id or `system` |
| `payload` | JSON of the change |
| `created_at` | timestamp |
| `prev_hash` | hash of previous event |
| `hash` | SHA-256 of `prev_hash` + this event's canonical JSON |

Any change to this file needs the team leader's approval and should be discussed with the module owners it affects.

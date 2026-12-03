# Rules engine (module 3)

Every money amount and financing decision in Smart-Factor comes from here. **No screen or service recalculates them.** Plain Node.js, no dependencies, no floating-point maths: amounts are decimal strings in and out (`"116000.00"`, per `docs/api-contract.md`) and BigInt ngwee inside.

```bash
cd rules-engine
npm test        # Node 20+
```

## Functions

| Function | Use it for | Requirements |
| --- | --- | --- |
| `checkEligibility({ status, commitment })` | Can this invoice be financed? Returns `{ eligible, reasons[] }` | BR-01, BR-02, BR-09, FR-D-007 |
| `quoteAdvance(invoice, terms?)` | The Day-1 offer: advance, fee, VAT set-aside, operating amount, repayment | FR-E-002, FR-E-003, FR-F-001 |
| `settle(invoice, quote, receivedAmount?)` | Split the buyer's payment: lender first, then supplier | FR-G-002, FR-G-003, FR-G-008 |
| `applyCreditNotes(invoice, quote, creditNotes)` | Recalculate after a credit note: freeze, new split, over-advance, spare VAT | FR-H-003, FR-I-005 |
| `reconcile(invoice, quote, settlement?)` | Check stored records still add up | FR-M-001, FR-M-002 |

```js
import { checkEligibility, quoteAdvance, settle } from './src/index.js';

const invoice = { mark_id: 'ZRA-MK-000123', net_amount: '100000.00', vat_amount: '16000.00', gross_amount: '116000.00' };

checkEligibility({ status: 'buyer_confirmed', commitment: 'committed' });
// { eligible: true, reasons: [] }

const quote = quoteAdvance(invoice);
// advance 80000.00 · fee 2000.00 · VAT wallet 16000.00 · operating 64000.00 · repayment 82000.00

settle(invoice, quote);
// to_lender 82000.00 · to_supplier 34000.00 · fully_paid true
```

Errors are thrown as `RulesError` with a stable `code` (e.g. `ADVANCE_BELOW_VAT`, `OVERPAYMENT`, `CREDIT_NOTE_MISMATCH`), matching the contract's error format.

## Rules and assumptions

| Rule | Value in the prototype | Decided by |
| --- | --- | --- |
| Advance | 80% of the **net** amount | Configurable (BR-05); DEC-03 |
| Fee | 2.5% of the advance, flat (not time-based) | Configurable; DEC-03 |
| VAT set-aside | The invoice VAT, taken out of the advance on Day 1 | DEC-02 |
| Part payments | Lender repaid first, supplier gets the rest | DEC-03 (recourse) |
| Rounding | To the nearest ngwee, halves rounded up; only `money.js` rounds | Team, not yet recorded in the contract |

- **Repeated payment notifications:** `settle()` takes the buyer's **total paid so far** and returns the cumulative split, so processing the same notification twice gives the same answer. The caller pays out only the difference from what it already sent.
- **VAT is a set-aside, not a tax ruling (BR-06).** Spare VAT after a credit note is reported as `vat_wallet_excess`; releasing it needs an approved process (FR-F-006).
- **Credit notes are never blocked (BR-08):** the result says `freeze_and_review` and reports the new exposure.

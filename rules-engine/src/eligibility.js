// Can this invoice be financed? (BR-01, BR-02, BR-09, FR-D-007, FR-E-008)
// Statuses and commitment values follow docs/api-contract.md.

const STATUS_REASONS = {
  submitted: 'NOT_VERIFIED',
  verification_failed: 'NOT_VERIFIED',
  verified: 'BUYER_NOT_CONFIRMED',
  buyer_confirmed: null,
  financed: 'ALREADY_FINANCED',
  settled: 'ALREADY_FINANCED',
  disputed: 'BUYER_DISPUTED',
  frozen: 'INVOICE_FROZEN',
  overdue: 'INVOICE_OVERDUE',
};

/**
 * @param {{ status: string, commitment: string }} invoice
 *   `status`: Smart-Factor invoice status; `commitment`: "none" | "committed".
 * @returns {{ eligible: boolean, reasons: string[] }} reasons are stable codes,
 *   empty when eligible.
 */
export function checkEligibility(invoice) {
  const reasons = [];
  const status = invoice?.status;

  if (!(status in STATUS_REASONS)) {
    reasons.push('UNKNOWN_STATUS');
  } else if (STATUS_REASONS[status]) {
    reasons.push(STATUS_REASONS[status]);
  }
  if (invoice?.commitment !== 'committed') reasons.push('NO_PAYMENT_COMMITMENT');

  return { eligible: reasons.length === 0, reasons };
}

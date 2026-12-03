import { RulesError, applyRate, toKwacha } from './money.js';
import { readInvoiceAmounts } from './invoice.js';
import { resolveTerms } from './terms.js';

/**
 * Day-1 financing offer for a verified invoice (FR-E-002, FR-E-003, FR-F-001).
 *
 * - advance   = advance_rate × net
 * - fee       = fee_rate × advance
 * - VAT share = the invoice VAT, set aside in the VAT wallet out of the advance
 * - operating = advance − VAT share (what the supplier can spend today)
 * - repayment = advance + fee (what the lender gets from the buyer's payment)
 *
 * Worked example: K100,000 net + K16,000 VAT at 80% / 2.5% gives advance 80,000,
 * fee 2,000, VAT 16,000, operating 64,000, repayment 82,000.
 *
 * The VAT share is a set-aside, not the supplier's final VAT liability (BR-06).
 */
export function quoteAdvance(invoice, terms = {}) {
  const { advance_rate, fee_rate } = resolveTerms(terms);
  const { net, vat, gross } = readInvoiceAmounts(invoice);

  const advance = applyRate(net, advance_rate);
  const fee = applyRate(advance, fee_rate);
  const repayment = advance + fee;

  if (advance < vat) {
    throw new RulesError(
      'ADVANCE_BELOW_VAT',
      `Advance ${toKwacha(advance)} is smaller than the VAT set-aside ${toKwacha(vat)}`,
    );
  }
  if (repayment > gross) {
    throw new RulesError(
      'REPAYMENT_EXCEEDS_INVOICE',
      `Repayment ${toKwacha(repayment)} is more than the invoice total ${toKwacha(gross)}`,
    );
  }

  return {
    advance_amount: toKwacha(advance),
    fee_amount: toKwacha(fee),
    vat_wallet_amount: toKwacha(vat),
    operating_wallet_amount: toKwacha(advance - vat),
    repayment_amount: toKwacha(repayment),
    advance_rate,
    fee_rate,
  };
}

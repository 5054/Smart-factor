import { toKwacha, toNgwee } from './money.js';
import { readInvoiceAmounts } from './invoice.js';

/**
 * Checks that stored financing and settlement records add up
 * (FR-M-001, FR-M-002). Use it on records read back from the database or
 * the payment provider, so a changed or missing amount is flagged.
 *
 * @param invoice    the verified invoice
 * @param quote      the accepted quote as recorded
 * @param settlement the settlement as recorded (output of settle()), optional
 * @returns {{ balanced: boolean, mismatches: { check: string, expected: string, actual: string }[] }}
 */
export function reconcile(invoice, quote, settlement) {
  const { gross } = readInvoiceAmounts(invoice);
  const mismatches = [];
  const expect = (check, expected, actual) => {
    if (expected !== actual) {
      mismatches.push({ check, expected: toKwacha(expected), actual: toKwacha(actual) });
    }
  };

  const advance = toNgwee(quote.advance_amount);
  const fee = toNgwee(quote.fee_amount);
  const vatWallet = toNgwee(quote.vat_wallet_amount);
  const operating = toNgwee(quote.operating_wallet_amount);
  const repayment = toNgwee(quote.repayment_amount);

  expect('operating_plus_vat_equals_advance', advance, operating + vatWallet);
  expect('advance_plus_fee_equals_repayment', repayment, advance + fee);

  if (settlement) {
    const received = toNgwee(settlement.received_amount);
    const toLender = toNgwee(settlement.to_lender);
    const toSupplier = toNgwee(settlement.to_supplier);

    expect('payout_legs_equal_payment', received, toLender + toSupplier);
    if (settlement.fully_paid) {
      expect('lender_repaid_in_full', repayment, toLender);
      // Supplier's total + VAT set-aside + lender fee must equal the invoice.
      expect('everyone_adds_up_to_invoice', gross, operating + toSupplier + vatWallet + fee);
    }
  }

  return { balanced: mismatches.length === 0, mismatches };
}

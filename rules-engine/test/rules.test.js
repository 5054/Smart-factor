import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCreditNotes,
  checkEligibility,
  quoteAdvance,
  reconcile,
  settle,
} from '../src/index.js';

// Same sample invoices as mock-services/vsdc/src/data/invoices.json.
const WORKED_EXAMPLE = {
  mark_id: 'ZRA-MK-000123',
  net_amount: '100000.00',
  vat_amount: '16000.00',
  gross_amount: '116000.00',
};
const ZERO_RATED = {
  mark_id: 'ZRA-MK-000125',
  net_amount: '50000.00',
  vat_amount: '0.00',
  gross_amount: '50000.00',
};
const WITH_CREDIT_NOTE = {
  mark_id: 'ZRA-MK-000126',
  net_amount: '60000.00',
  vat_amount: '9600.00',
  gross_amount: '69600.00',
};
const CREDIT_NOTE = {
  credit_note_id: 'ZRA-CN-000501',
  original_mark_id: 'ZRA-MK-000126',
  reason_code: '02',
  net_amount: '10000.00',
  vat_amount: '1600.00',
  issue_date: '2026-11-30',
};

describe('quoteAdvance', () => {
  test('matches the README worked example exactly', () => {
    assert.deepEqual(quoteAdvance(WORKED_EXAMPLE), {
      advance_amount: '80000.00',
      fee_amount: '2000.00',
      vat_wallet_amount: '16000.00',
      operating_wallet_amount: '64000.00',
      repayment_amount: '82000.00',
      advance_rate: '0.80',
      fee_rate: '0.025',
    });
  });

  test('zero-rated invoice sets aside no VAT', () => {
    const quote = quoteAdvance(ZERO_RATED);
    assert.equal(quote.advance_amount, '40000.00');
    assert.equal(quote.vat_wallet_amount, '0.00');
    assert.equal(quote.operating_wallet_amount, '40000.00');
    assert.equal(quote.repayment_amount, '41000.00');
  });

  test('terms are configurable (BR-05)', () => {
    const quote = quoteAdvance(WORKED_EXAMPLE, { advance_rate: '0.70', fee_rate: '0.03' });
    assert.equal(quote.advance_amount, '70000.00');
    assert.equal(quote.fee_amount, '2100.00');
    assert.equal(quote.operating_wallet_amount, '54000.00');
    assert.equal(quote.repayment_amount, '72100.00');
  });

  test('rounds odd amounts to the ngwee and still adds up', () => {
    const invoice = { net_amount: '333.33', vat_amount: '53.33', gross_amount: '386.66' };
    const quote = quoteAdvance(invoice);
    assert.equal(quote.advance_amount, '266.66'); // 266.664
    assert.equal(quote.fee_amount, '6.67'); // 6.6665
    assert.equal(quote.repayment_amount, '273.33');
    assert.equal(quote.operating_wallet_amount, '213.33');
  });

  test('refuses an advance too small to cover the VAT set-aside', () => {
    assert.throws(() => quoteAdvance(WORKED_EXAMPLE, { advance_rate: '0.10' }), {
      code: 'ADVANCE_BELOW_VAT',
    });
  });

  test('refuses terms where the lender would get more than the invoice', () => {
    assert.throws(() => quoteAdvance(ZERO_RATED, { advance_rate: '1', fee_rate: '0.10' }), {
      code: 'REPAYMENT_EXCEEDS_INVOICE',
    });
  });

  test('refuses an invoice whose total does not add up', () => {
    assert.throws(() => quoteAdvance({ ...WORKED_EXAMPLE, gross_amount: '120000.00' }), {
      code: 'INVOICE_TOTAL_MISMATCH',
    });
  });

  test('refuses typed numbers instead of contract decimal strings', () => {
    assert.throws(() => quoteAdvance({ ...WORKED_EXAMPLE, net_amount: 100000 }), {
      code: 'INVALID_AMOUNT',
    });
  });

  test('refuses a zero invoice', () => {
    assert.throws(
      () => quoteAdvance({ net_amount: '0.00', vat_amount: '0.00', gross_amount: '0.00' }),
      { code: 'INVALID_INVOICE' },
    );
  });
});

describe('settle', () => {
  const quote = quoteAdvance(WORKED_EXAMPLE);

  test('Day 60: buyer pays in full, lender then supplier', () => {
    assert.deepEqual(settle(WORKED_EXAMPLE, quote), {
      received_amount: '116000.00',
      to_lender: '82000.00',
      to_supplier: '34000.00',
      lender_outstanding: '0.00',
      buyer_outstanding: '0.00',
      fully_paid: true,
    });
  });

  test('the same payment notification twice gives the same split, not double', () => {
    const first = settle(WORKED_EXAMPLE, quote, '116000.00');
    const again = settle(WORKED_EXAMPLE, quote, '116000.00');
    assert.deepEqual(again, first);
  });

  test('part payment repays the lender first', () => {
    const result = settle(WORKED_EXAMPLE, quote, '50000.00');
    assert.equal(result.to_lender, '50000.00');
    assert.equal(result.to_supplier, '0.00');
    assert.equal(result.lender_outstanding, '32000.00');
    assert.equal(result.buyer_outstanding, '66000.00');
    assert.equal(result.fully_paid, false);
  });

  test('part payment above the repayment pays the supplier the rest', () => {
    const result = settle(WORKED_EXAMPLE, quote, '100000.00');
    assert.equal(result.to_lender, '82000.00');
    assert.equal(result.to_supplier, '18000.00');
    assert.equal(result.buyer_outstanding, '16000.00');
  });

  test('refuses an overpayment', () => {
    assert.throws(() => settle(WORKED_EXAMPLE, quote, '116000.01'), { code: 'OVERPAYMENT' });
  });

  test('refuses a negative payment', () => {
    assert.throws(() => settle(WORKED_EXAMPLE, quote, '-1.00'), { code: 'INVALID_PAYMENT' });
  });
});

describe('applyCreditNotes', () => {
  const quote = quoteAdvance(WITH_CREDIT_NOTE);

  test('quote for the credit-note sample invoice', () => {
    assert.equal(quote.advance_amount, '48000.00');
    assert.equal(quote.repayment_amount, '49200.00');
  });

  test('freezes and recalculates after a credit note (mock VSDC sample)', () => {
    assert.deepEqual(applyCreditNotes(WITH_CREDIT_NOTE, quote, [CREDIT_NOTE]), {
      action: 'freeze_and_review',
      credited_net_amount: '10000.00',
      credited_vat_amount: '1600.00',
      adjusted_net_amount: '50000.00',
      adjusted_vat_amount: '8000.00',
      adjusted_gross_amount: '58000.00',
      expected_to_lender: '49200.00',
      expected_to_supplier: '8800.00',
      lender_shortfall: '0.00',
      over_advanced_amount: '8000.00',
      vat_wallet_excess: '1600.00',
    });
  });

  test('a credit note bigger than the repayment leaves a lender shortfall', () => {
    const big = { ...CREDIT_NOTE, net_amount: '20000.00', vat_amount: '3200.00' };
    const result = applyCreditNotes(WITH_CREDIT_NOTE, quote, [CREDIT_NOTE, big]);
    // 69,600 − 34,800 = 34,800 left, repayment is 49,200
    assert.equal(result.adjusted_gross_amount, '34800.00');
    assert.equal(result.expected_to_lender, '34800.00');
    assert.equal(result.expected_to_supplier, '0.00');
    assert.equal(result.lender_shortfall, '14400.00');
  });

  test('no credit notes means no action', () => {
    const result = applyCreditNotes(WITH_CREDIT_NOTE, quote, []);
    assert.equal(result.action, 'none');
    assert.equal(result.adjusted_gross_amount, '69600.00');
    assert.equal(result.over_advanced_amount, '0.00');
  });

  test('refuses a credit note for another invoice', () => {
    assert.throws(
      () => applyCreditNotes(WITH_CREDIT_NOTE, quote, [{ ...CREDIT_NOTE, original_mark_id: 'ZRA-MK-000123' }]),
      { code: 'CREDIT_NOTE_MISMATCH' },
    );
  });

  test('refuses credit notes larger than the invoice', () => {
    const huge = { ...CREDIT_NOTE, net_amount: '60000.01' };
    assert.throws(() => applyCreditNotes(WITH_CREDIT_NOTE, quote, [huge]), {
      code: 'CREDIT_NOTE_EXCEEDS_INVOICE',
    });
  });
});

describe('checkEligibility', () => {
  test('buyer-confirmed invoice with a commitment is eligible', () => {
    assert.deepEqual(checkEligibility({ status: 'buyer_confirmed', commitment: 'committed' }), {
      eligible: true,
      reasons: [],
    });
  });

  const blocked = [
    ['submitted', 'committed', ['NOT_VERIFIED']],
    ['verification_failed', 'none', ['NOT_VERIFIED', 'NO_PAYMENT_COMMITMENT']],
    ['verified', 'none', ['BUYER_NOT_CONFIRMED', 'NO_PAYMENT_COMMITMENT']],
    ['buyer_confirmed', 'none', ['NO_PAYMENT_COMMITMENT']],
    ['financed', 'committed', ['ALREADY_FINANCED']],
    ['settled', 'committed', ['ALREADY_FINANCED']],
    ['disputed', 'none', ['BUYER_DISPUTED', 'NO_PAYMENT_COMMITMENT']],
    ['frozen', 'committed', ['INVOICE_FROZEN']],
    ['overdue', 'committed', ['INVOICE_OVERDUE']],
    ['made_up', 'committed', ['UNKNOWN_STATUS']],
  ];
  for (const [status, commitment, reasons] of blocked) {
    test(`${status} / ${commitment} is blocked: ${reasons.join(', ')}`, () => {
      assert.deepEqual(checkEligibility({ status, commitment }), { eligible: false, reasons });
    });
  }
});

describe('reconcile', () => {
  const quote = quoteAdvance(WORKED_EXAMPLE);

  test('worked example balances end to end', () => {
    const settlement = settle(WORKED_EXAMPLE, quote);
    assert.deepEqual(reconcile(WORKED_EXAMPLE, quote, settlement), { balanced: true, mismatches: [] });
  });

  test('quote alone balances before settlement', () => {
    assert.equal(reconcile(WORKED_EXAMPLE, quote).balanced, true);
  });

  test('flags a tampered supplier payout', () => {
    const settlement = { ...settle(WORKED_EXAMPLE, quote), to_supplier: '35000.00' };
    const result = reconcile(WORKED_EXAMPLE, quote, settlement);
    assert.equal(result.balanced, false);
    assert.deepEqual(
      result.mismatches.map((m) => m.check),
      ['payout_legs_equal_payment', 'everyone_adds_up_to_invoice'],
    );
  });

  test('flags a quote whose wallets do not add up to the advance', () => {
    const result = reconcile(WORKED_EXAMPLE, { ...quote, operating_wallet_amount: '65000.00' });
    assert.deepEqual(result.mismatches, [
      { check: 'operating_plus_vat_equals_advance', expected: '80000.00', actual: '81000.00' },
    ]);
  });
});

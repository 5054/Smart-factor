import { RulesError, toKwacha, toNgwee } from './money.js';
import { settle } from './settle.js';

// Settlement ledger: turns buyer payment notifications into payout legs,
// safely. Pure functions: each takes a ledger and returns a new one.
//
// Idempotency: every buyer payment carries the payment provider's unique
// transaction reference. A reference seen before is recognised as a duplicate
// and creates no new payout. The backend must also store references with a
// UNIQUE constraint so two notifications arriving at once can't both pass.

const LEG_STATUSES = ['pending', 'confirmed', 'failed'];
const LEG_MOVES = { pending: ['confirmed', 'failed'], failed: ['pending'], confirmed: [] };

export function createLedger() {
  return { received_amount: '0.00', processed_references: [], legs: [] };
}

/**
 * Records one buyer payment notification.
 *
 * @param invoice  the verified invoice
 * @param quote    the accepted quote
 * @param ledger   current ledger (createLedger() at first)
 * @param payment  { reference, amount } — provider reference and this payment's amount
 * @returns {{ duplicate: boolean, ledger, new_legs: object[] }}
 *   new_legs are the payouts to send now (empty for a duplicate).
 */
export function recordBuyerPayment(invoice, quote, ledger, payment) {
  const reference = payment?.reference;
  if (typeof reference !== 'string' || reference.trim() === '') {
    throw new RulesError('MISSING_REFERENCE', 'Every buyer payment needs the provider transaction reference');
  }
  if (ledger.processed_references.includes(reference)) {
    return { duplicate: true, ledger, new_legs: [] };
  }
  const amount = toNgwee(payment.amount);
  if (amount <= 0n) throw new RulesError('INVALID_PAYMENT', 'Payment amount must be greater than zero');

  const received = toNgwee(ledger.received_amount) + amount;
  const split = settle(invoice, quote, toKwacha(received)); // throws OVERPAYMENT

  const newLegs = [];
  for (const recipient of ['lender', 'supplier']) {
    const owed = toNgwee(split[`to_${recipient}`]) - instructed(ledger, recipient);
    if (owed > 0n) {
      newLegs.push({
        leg_id: `${reference}:${recipient}`,
        payment_reference: reference,
        recipient,
        amount: toKwacha(owed),
        status: 'pending',
      });
    }
  }

  return {
    duplicate: false,
    new_legs: newLegs,
    ledger: {
      received_amount: toKwacha(received),
      processed_references: [...ledger.processed_references, reference],
      legs: [...ledger.legs, ...newLegs],
    },
  };
}

/**
 * Updates a payout leg from the provider's result. A failed leg stays owed:
 * set it back to "pending" to retry. Nothing is created or lost.
 */
export function updateLeg(ledger, legId, status) {
  if (!LEG_STATUSES.includes(status)) throw new RulesError('INVALID_LEG_STATUS', `Unknown leg status ${status}`);
  const leg = ledger.legs.find((l) => l.leg_id === legId);
  if (!leg) throw new RulesError('LEG_NOT_FOUND', `No payout leg ${legId}`);
  if (leg.status === status) return ledger; // repeated provider callback
  if (!LEG_MOVES[leg.status].includes(status)) {
    throw new RulesError('INVALID_LEG_TRANSITION', `Payout leg cannot go from ${leg.status} to ${status}`);
  }
  return { ...ledger, legs: ledger.legs.map((l) => (l.leg_id === legId ? { ...l, status } : l)) };
}

/**
 * Settled only when the buyer has paid in full AND every payout leg is
 * confirmed. A failed or pending leg keeps it unsettled.
 */
export function settlementStatus(invoice, quote, ledger) {
  const split = settle(invoice, quote, ledger.received_amount);
  const byStatus = (s) => ledger.legs.filter((l) => l.status === s).map((l) => l.leg_id);
  const failed = byStatus('failed');
  const pending = byStatus('pending');
  return {
    settled: split.fully_paid && failed.length === 0 && pending.length === 0,
    fully_paid: split.fully_paid,
    received_amount: ledger.received_amount,
    confirmed_to_lender: toKwacha(confirmed(ledger, 'lender')),
    confirmed_to_supplier: toKwacha(confirmed(ledger, 'supplier')),
    pending_legs: pending,
    failed_legs: failed,
  };
}

const sum = (legs) => legs.reduce((total, l) => total + toNgwee(l.amount), 0n);
const instructed = (ledger, recipient) => sum(ledger.legs.filter((l) => l.recipient === recipient));
const confirmed = (ledger, recipient) =>
  sum(ledger.legs.filter((l) => l.recipient === recipient && l.status === 'confirmed'));

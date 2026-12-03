import { RulesError } from './money.js';

// Financing lifecycle: the one list of states every module uses, so nobody
// invents their own. Approval is not disbursement, and receiving the buyer's
// payment is not the same as completing the split settlement.

export const FINANCING_STATES = Object.freeze([
  'eligible', // invoice verified and buyer commitment recorded
  'requested', // supplier accepted the offer
  'pending_lender_decision', // sent to the (mock) lender
  'approved', // lender approved; money not moved yet
  'advance_disbursed', // operating + VAT wallet allocations recorded
  'awaiting_buyer_payment', // outstanding until collection
  'payment_received', // buyer payment recorded and validated
  'settlement_processing', // lender and supplier payout legs in progress
  'settled', // every leg confirmed and reconciliation passes
  // exceptions
  'rejected', // lender said no
  'failed', // lender disbursement failed
  'overdue', // due date passed without full payment
  'on_hold', // frozen: credit note, wallet change or other flag
  'under_review', // a person is deciding
]);

// Where each state may go next. Anything else is refused.
const HOLDABLE = ['on_hold'];
const TRANSITIONS = Object.freeze({
  eligible: ['requested'],
  requested: ['pending_lender_decision'],
  pending_lender_decision: ['approved', 'rejected', 'failed'],
  approved: ['advance_disbursed', 'failed'],
  advance_disbursed: ['awaiting_buyer_payment', ...HOLDABLE],
  awaiting_buyer_payment: ['payment_received', 'overdue', ...HOLDABLE],
  payment_received: ['settlement_processing', ...HOLDABLE],
  // A failed payout leg keeps the financing here until it is retried and confirmed.
  settlement_processing: ['settled', ...HOLDABLE],
  overdue: ['payment_received', 'under_review', ...HOLDABLE],
  on_hold: ['under_review'],
  under_review: ['awaiting_buyer_payment', 'settlement_processing', 'overdue', 'on_hold'],
  failed: ['under_review'],
  rejected: [],
  settled: [],
});

/** States reachable from `state`. */
export function nextStates(state) {
  if (!(state in TRANSITIONS)) throw new RulesError('UNKNOWN_STATE', `Unknown financing state ${state}`);
  return [...TRANSITIONS[state]];
}

/** Returns `to` if the move is allowed, otherwise throws INVALID_TRANSITION. */
export function transition(from, to) {
  if (!(to in TRANSITIONS)) throw new RulesError('UNKNOWN_STATE', `Unknown financing state ${to}`);
  if (!nextStates(from).includes(to)) {
    throw new RulesError('INVALID_TRANSITION', `A financing cannot move from ${from} to ${to}`);
  }
  return to;
}

/**
 * Overdue when the due date has passed and the buyer has not paid in full.
 * Prototype rule: mark overdue, notify the supplier, flag it for the lender and
 * block further financing. No automatic supplier debit or penalty: recourse is
 * the lender's decision (DEC-03).
 *
 * @param {{ due_date: string, today: string, fully_paid: boolean }} args ISO dates (YYYY-MM-DD)
 */
export function isOverdue({ due_date, today, fully_paid }) {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(due_date ?? '') || !iso.test(today ?? '')) {
    throw new RulesError('INVALID_DATE', 'due_date and today must be ISO dates, e.g. "2027-01-31"');
  }
  return !fully_paid && today > due_date;
}

// Commercial terms for the prototype (BR-05: configurable, not constants).
// Rates are decimal strings so they stay exact. Pass different terms to any
// rule to override these; the lender's real terms are decision DEC-03.

export const DEFAULT_TERMS = Object.freeze({
  /** Share of the invoice's net amount advanced on Day 1. */
  advance_rate: '0.80',
  /** Lender fee as a share of the advance (flat, not time-based). */
  fee_rate: '0.025',
});

export function resolveTerms(terms = {}) {
  return { ...DEFAULT_TERMS, ...terms };
}

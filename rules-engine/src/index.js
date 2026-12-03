// Smart-Factor rules engine (module 3). Every money amount and eligibility
// decision in the platform comes from here; no screen recalculates them.

export { RulesError, toNgwee, toKwacha, applyRate } from './money.js';
export { DEFAULT_TERMS } from './terms.js';
export { checkEligibility } from './eligibility.js';
export { quoteAdvance } from './quote.js';
export { settle } from './settle.js';
export { applyCreditNotes } from './credit-note.js';
export { reconcile } from './reconcile.js';

// One spelling per Mark ID, so ' zra-mk-000123' and 'ZRA-MK-000123' are the same invoice.
// The exact Mark ID format is pending (issue #5, point 5); widen this if real Mark IDs turn out case-sensitive.
export function normalizeMarkId(markId) {
  return typeof markId === 'string' ? markId.trim().toUpperCase() : markId;
}

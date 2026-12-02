// Append-only store of verification records, kept per Mark ID (the "transaction history", FR-C-007).
// In memory for the prototype; the same interface can sit on a database once the team picks one.

export function createVerificationStore() {
  const byMarkId = new Map();
  const ids = new Set();

  return {
    add(record) {
      if (!Object.isFrozen(record)) throw new Error('verification store: use createVerificationRecord to build records');
      if (ids.has(record.verification_id)) throw new Error(`verification store: ${record.verification_id} already stored`);
      ids.add(record.verification_id);
      const list = byMarkId.get(record.mark_id) ?? [];
      list.push(record);
      byMarkId.set(record.mark_id, list);
      return record;
    },

    // Every attempt for a Mark ID, oldest first.
    history(markId) {
      return [...(byMarkId.get(markId) ?? [])];
    },

    latest(markId) {
      return byMarkId.get(markId)?.at(-1) ?? null;
    },
  };
}

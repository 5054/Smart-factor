// Writes audit events (database/migrations/004_audit.sql). The database links
// each event into the hash chain, so this only inserts. Always call it with the
// pg client of the transaction that made the change, so both commit together.

export function createAudit() {
  return {
    /**
     * @param client  a pg client inside db.withTransaction
     * @param event   { event_type, mark_id?, actor: user id | 'system', payload?, request_id? }
     */
    async write(client, { event_type, mark_id = null, actor, payload = {}, request_id = null }) {
      if (!event_type) throw new Error('audit.write: event_type is required');
      if (!actor) throw new Error('audit.write: actor is required');
      const { rows } = await client.query(
        `INSERT INTO audit_events (event_type, mark_id, actor, payload, request_id)
         VALUES ($1, $2, $3, $4, $5) RETURNING event_id, hash`,
        [event_type, mark_id, actor, payload, request_id],
      );
      return rows[0];
    },
  };
}

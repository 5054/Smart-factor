// Review flags (financing-design §4 `flags`, Kondwani). A flag starts a
// review; it is never proof of fraud.
//
// Until the flags table exists, a flag is recorded as a `flag_raised` audit
// event (an event type in docs/api-contract.md), so nothing is lost and the
// audit screen shows it. When Kondwani's table lands, replace raise() with an
// INSERT INTO flags; callers don't change.

export function createFlags({ audit }) {
  return {
    /**
     * @param client  a pg client inside the caller's transaction
     * @param flag    { rule_code, assigned_role, mark_id?, invoice_id?, financing_id?, details?, request_id? }
     */
    async raise(client, { rule_code, assigned_role, mark_id = null, invoice_id = null, financing_id = null, details = {}, request_id = null }) {
      if (!rule_code || !assigned_role) throw new Error('flags.raise: rule_code and assigned_role are required');
      await audit.write(client, {
        event_type: 'flag_raised', mark_id, actor: 'system', request_id,
        payload: { rule_code, assigned_role, status: 'open', invoice_id, financing_id, details },
      });
    },
  };
}

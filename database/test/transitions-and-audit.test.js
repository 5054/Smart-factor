import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshDatabase } from '../support/fresh-db.js';
import { paidInFull, workedExample } from '../support/scenario.js';

// Migration 004. The `transition` helper below sends exactly the SQL that
// api/src/lib/transitions.js sends (Kelvin, #16), so these tests prove that
// helper works against the database.

let db;
let q;
let ids;

const one = async (sql, params) => (await q(sql, params)).rows[0];
const STORAGE = {
  invoice: ['invoices', 'status'],
  financing: ['financing_requests', 'state'],
  settlement_leg: ['settlement_legs', 'state'],
};

async function transition(entity, id, to, actor = { userId: null, kind: 'system' }, reason = null) {
  const [table, column] = STORAGE[entity];
  await q('begin');
  try {
    const from = (await one(`SELECT ${column} AS state FROM ${table} WHERE id = $1 FOR UPDATE`, [id])).state;
    await q(`UPDATE ${table} SET ${column} = $2 WHERE id = $1`, [id, to]);
    await q(
      `INSERT INTO status_transitions (entity_type, entity_id, from_state, to_state, actor_user_id, actor, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [entity, id, from, to, actor.userId ?? null, actor.kind, reason],
    );
    await q('commit');
    return { from, to };
  } catch (err) {
    await q('rollback');
    throw err;
  }
}

// transition()'s lookup of where an on_hold came from.
const heldFrom = async (entity, id) =>
  (await one(
    `SELECT from_state FROM status_transitions
      WHERE entity_type = $1 AND entity_id = $2 AND to_state = 'on_hold'
      ORDER BY at DESC LIMIT 1`,
    [entity, id],
  ))?.from_state;

const sha = (text) => createHash('sha256').update(text).digest('hex');
const audit = (event) =>
  q(
    `insert into audit_events (event_type, mark_id, actor, payload, prev_hash, hash)
     values ($1, $2, $3, $4, $5, $6) returning event_id`,
    [event.type ?? 'invoice_verified', event.mark ?? 'ZRA-MK-000123', event.actor ?? 'system', event.payload ?? {}, event.prev, event.hash],
  );

before(async () => {
  db = await freshDatabase();
  q = (sql, params) => db.client.query(sql, params);
  ids = await paidInFull(db.client, await workedExample(db.client));
});

after(async () => {
  await db?.drop();
});

describe("Kelvin's transition() against the database", () => {
  test('a financing moves and the move is recorded', async () => {
    await transition('financing', ids.financing, 'pending_lender_decision', { userId: ids.supplier, kind: 'user' });
    const row = await one(`select * from status_transitions where entity_id = $1`, [ids.financing]);
    assert.equal(row.entity_type, 'financing');
    assert.equal(row.from_state, 'requested');
    assert.equal(row.to_state, 'pending_lender_decision');
    assert.equal(row.actor, 'user');
  });

  test('on_hold: held_from is filled in, the lookup agrees, and only the way back is allowed', async () => {
    await transition('financing', ids.financing, 'on_hold', undefined, 'Credit note after financing');
    assert.equal((await one(`select held_from from financing_requests where id = $1`, [ids.financing])).held_from, 'pending_lender_decision');
    assert.equal(await heldFrom('financing', ids.financing), 'pending_lender_decision');

    await assert.rejects(transition('financing', ids.financing, 'approved'), /returns to pending_lender_decision, not approved/);
    await transition('financing', ids.financing, 'pending_lender_decision');
    assert.equal((await one(`select held_from from financing_requests where id = $1`, [ids.financing])).held_from, null);
  });

  test('on_hold can always go to a person for review', async () => {
    await transition('financing', ids.financing, 'on_hold');
    await transition('financing', ids.financing, 'under_review');
    assert.equal((await one(`select held_from from financing_requests where id = $1`, [ids.financing])).held_from, null);
  });

  test("a payout leg keeps Zamtel's reference while pending, then completes with a plain state change", async () => {
    // Zamtel answers 202 with a reference before the payout completes.
    await q(`update settlement_legs set provider_ref = 'ZMT-PO-1' where id = $1`, [ids.lenderLeg]);
    await transition('settlement_leg', ids.lenderLeg, 'completed');
    await assert.rejects(
      q(`update settlement_legs set provider_ref = 'ZMT-PO-OTHER' where id = $1`, [ids.lenderLeg]),
      /completed payout leg never changes/,
    );
  });

  test('a leg still cannot complete without a reference', async () => {
    await assert.rejects(transition('settlement_leg', ids.supplierLeg, 'completed'), /completed_has_ref/);
  });

  test('a retry with a plain state change counts one more attempt', async () => {
    await transition('settlement_leg', ids.supplierLeg, 'failed', undefined, 'Wallet unreachable');
    await transition('settlement_leg', ids.supplierLeg, 'pending', undefined, 'Retry');
    assert.equal((await one(`select attempts from settlement_legs where id = $1`, [ids.supplierLeg])).attempts, 2);
  });

  test('a failed move writes nothing: the change and its record roll back together', async () => {
    const before = (await one(`select count(*)::int n from status_transitions`)).n;
    await assert.rejects(transition('settlement_leg', ids.supplierLeg, 'completed'), /completed_has_ref/);
    assert.equal((await one(`select count(*)::int n from status_transitions`)).n, before);
  });
});

describe('status_transitions', () => {
  test('a user actor needs a user id, the system has none', async () => {
    const insert = (actorUser, actor) =>
      q(
        `insert into status_transitions (entity_type, entity_id, from_state, to_state, actor_user_id, actor)
         values ('invoice', $1, 'verified', 'disputed', $2, $3)`,
        [ids.invoice, actorUser, actor],
      );
    await assert.rejects(insert(null, 'user'), /status_transitions_actor/);
    await assert.rejects(insert(ids.buyer, 'system'), /status_transitions_actor/);
  });

  test('a move to the same state is not a move', async () => {
    await assert.rejects(
      q(
        `insert into status_transitions (entity_type, entity_id, from_state, to_state, actor)
         values ('invoice', $1, 'verified', 'verified', 'system')`,
        [ids.invoice],
      ),
      /status_transitions_changes_state/,
    );
  });

  test('moves are listed in the order they happened', async () => {
    const rows = (await q(
      `select to_state from status_transitions where entity_id = $1 order by at desc limit 2`,
      [ids.supplierLeg],
    )).rows.map((r) => r.to_state);
    assert.deepEqual(rows, ['pending', 'failed']);
  });

  test('history is append-only, and cannot be truncated', async () => {
    await assert.rejects(q(`update status_transitions set reason = 'x'`), /append-only/);
    await assert.rejects(q(`delete from status_transitions`), /append-only/);
    await assert.rejects(q(`truncate status_transitions`), /append-only/);
  });
});

describe('audit_events', () => {
  const h1 = sha('event-1');
  const h2 = sha('event-2');

  test('the chain starts once and each event follows exactly one other', async () => {
    await audit({ prev: null, hash: h1 });
    await audit({ prev: h1, hash: h2 });
    await assert.rejects(audit({ prev: null, hash: sha('second-genesis') }), /audit_events_one_genesis/);
    await assert.rejects(audit({ prev: h1, hash: sha('fork') }), /audit_events_one_successor/);
    await assert.rejects(audit({ prev: h2, hash: h1 }), /audit_events_hash_key/);
  });

  test('hashes are SHA-256 hex, event types snake_case, Mark IDs upper-case', async () => {
    await assert.rejects(audit({ prev: h2, hash: 'not-a-hash' }), /audit_events_hash_check/);
    await assert.rejects(audit({ prev: h2, hash: sha('3'), type: 'Invoice Verified' }), /audit_events_event_type_check/);
    await assert.rejects(audit({ prev: h2, hash: sha('3'), mark: 'zra-mk-000123' }), /audit_events_mark_id_check/);
  });

  test('the audit log can never be edited, deleted or truncated', async () => {
    await assert.rejects(q(`update audit_events set actor = 'someone'`), /append-only/);
    await assert.rejects(q(`delete from audit_events`), /append-only/);
    await assert.rejects(q(`truncate audit_events`), /append-only/);
  });
});

describe('no TRUNCATE on any history table', () => {
  for (const table of [
    'invoice_verifications', 'buyer_decisions', 'buyer_commitments', 'wallet_transactions',
    'collections', 'settlement_legs',
  ]) {
    test(table, () => assert.rejects(q(`truncate ${table} cascade`), /append-only/));
  }
});

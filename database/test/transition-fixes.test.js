import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDatabase } from '../support/fresh-db.js';
import { paidInFull, workedExample } from '../support/scenario.js';

// Migration 005. The `transition` helper below sends the same SQL as
// api/src/lib/transitions.js (lock, UPDATE state [+ fields], INSERT
// status_transitions), so these tests prove that helper works with the 003
// tables. The audit chain itself is tested in audit.test.js.

let db;
let q;
let ids;

const one = async (sql, params) => (await q(sql, params)).rows[0];
const STORAGE = {
  invoice: ['invoices', 'status'],
  financing: ['financing_requests', 'state'],
  settlement_leg: ['settlement_legs', 'state'],
};

async function move(entity, id, to, fields = {}) {
  const [table, column] = STORAGE[entity];
  const from = (await one(`SELECT ${column} AS state FROM ${table} WHERE id = $1 FOR UPDATE`, [id])).state;
  const columns = Object.keys(fields);
  const extra = columns.map((c, i) => `, ${c} = $${i + 3}`).join('');
  await q(`UPDATE ${table} SET ${column} = $2${extra} WHERE id = $1`, [id, to, ...columns.map((c) => fields[c])]);
  await q(
    `INSERT INTO status_transitions (entity_type, entity_id, from_state, to_state, actor_user_id, actor, reason)
     VALUES ($1, $2, $3, $4, null, 'system', null)`,
    [entity, id, from, to],
  );
  return { from, to };
}

// One transaction per call, like db.withTransaction in the API.
async function transition(entity, id, to, fields) {
  await q('begin');
  try {
    const result = await move(entity, id, to, fields);
    await q('commit');
    return result;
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

const column = async (table, name, id) => (await one(`select ${name} from ${table} where id = $1`, [id]))[name];

before(async () => {
  db = await freshDatabase();
  q = (sql, params) => db.client.query(sql, params);
  ids = await paidInFull(db.client, await workedExample(db.client));
});

after(async () => {
  await db?.drop();
});

describe('financing on hold', () => {
  test('going on hold fills held_from, and the lookup agrees', async () => {
    await transition('financing', ids.financing, 'pending_lender_decision');
    await transition('financing', ids.financing, 'on_hold');
    assert.equal(await column('financing_requests', 'held_from', ids.financing), 'pending_lender_decision');
    assert.equal(await heldFrom('financing', ids.financing), 'pending_lender_decision');
  });

  test('a hold returns only to where it came from', async () => {
    await assert.rejects(transition('financing', ids.financing, 'approved'), /returns to pending_lender_decision, not approved/);
    await transition('financing', ids.financing, 'pending_lender_decision');
    assert.equal(await column('financing_requests', 'held_from', ids.financing), null);
  });

  test('a hold can always go to a person for review', async () => {
    await transition('financing', ids.financing, 'on_hold');
    await transition('financing', ids.financing, 'under_review');
    assert.equal(await column('financing_requests', 'held_from', ids.financing), null);
  });
});

describe('payout legs', () => {
  const count = async () => (await one(`select count(*)::int n from status_transitions`)).n;

  test("Zamtel's reference can be saved while pending, then the leg completes", async () => {
    await q(`update settlement_legs set provider_ref = 'ZMT-PO-1' where id = $1`, [ids.lenderLeg]);
    await transition('settlement_leg', ids.lenderLeg, 'completed');
    assert.equal(await column('settlement_legs', 'state', ids.lenderLeg), 'completed');
  });

  test('a leg cannot complete without a reference, and nothing is recorded', async () => {
    const before = await count();
    await assert.rejects(transition('settlement_leg', ids.supplierLeg, 'completed'), /completed_has_ref/);
    assert.equal(await count(), before);
    assert.equal(await column('settlement_legs', 'state', ids.supplierLeg), 'pending');
  });

  test('a retry with a plain state change counts one more attempt', async () => {
    await transition('settlement_leg', ids.supplierLeg, 'failed');
    await transition('settlement_leg', ids.supplierLeg, 'pending');
    assert.equal(await column('settlement_legs', 'attempts', ids.supplierLeg), 2);
  });

  test('the reference can also be set in the same update, with transition() fields', async () => {
    await transition('settlement_leg', ids.supplierLeg, 'completed', { provider_ref: 'ZMT-PO-2' });
    assert.equal(await column('settlement_legs', 'provider_ref', ids.supplierLeg), 'ZMT-PO-2');
  });

  test('a completed leg never changes', async () => {
    await assert.rejects(
      q(`update settlement_legs set provider_ref = 'ZMT-PO-OTHER' where id = $1`, [ids.lenderLeg]),
      /completed payout leg never changes/,
    );
  });
});

describe('status_transitions order', () => {
  test('two moves in one transaction keep their real order', async () => {
    // The financing is under_review after the hold tests.
    await q('begin');
    await move('financing', ids.financing, 'awaiting_buyer_payment');
    await move('financing', ids.financing, 'on_hold');
    await q('commit');
    const rows = (await q(
      `select to_state from status_transitions where entity_id = $1 order by at desc limit 2`,
      [ids.financing],
    )).rows.map((r) => r.to_state);
    assert.deepEqual(rows, ['on_hold', 'awaiting_buyer_payment']);
    assert.equal(await heldFrom('financing', ids.financing), 'awaiting_buyer_payment');
  });
});

describe('no TRUNCATE on any history table', () => {
  for (const table of [
    'invoice_verifications', 'buyer_decisions', 'buyer_commitments', 'wallet_transactions',
    'collections', 'settlement_legs', 'status_transitions', 'audit_events',
  ]) {
    test(table, () => assert.rejects(q(`truncate ${table} cascade`), /append-only/));
  }
});

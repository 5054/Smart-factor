// The Zamtel-Admin's screens and the in-app notifications, over HTTP:
// the dashboard, the read-only lending queue, escrow and settlement detail, the
// settlement-leg retry guard, account management, and the overdue and VAT-reminder
// jobs. In-process only: it needs its own database and the job objects.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { skipExternal as skip, startStack } from '../src/stack.js';
import { FIXTURE, client, day } from '../src/client.js';

const { invoice, expected } = FIXTURE;
const MARK = invoice.mark_id;
const DUE = day(expected.quote.term_days);

describe('Zamtel-Admin and notifications', { skip }, () => {
  let stack, c, as, financingId;

  before(async () => {
    stack = await startStack();
    c = client(stack);
    const ndola = await c.signUp('supplier', 'ndola', '1000000003');
    as = {
      kafue: await c.signUp('supplier', 'kafue', invoice.supplier_tpin),
      ndola: ndola.token,
      ndolaUser: ndola.user,
      lusaka: await c.signUp('buyer', 'lusaka', invoice.buyer_tpin),
      zamtel: await c.admin('zamtel.admin@smart-factor.test'),
      zra: await c.admin('zra.admin@smart-factor.test'),
    };
    // The K116,000 worked example, financed and waiting for the buyer.
    await c.committedInvoice(as.kafue.token, as.lusaka.token, MARK, invoice.buyer_tpin, invoice.gross_amount, DUE);
    financingId = (await c.ok('POST', '/financing', 201, {
      token: as.kafue.token, body: { mark_id: MARK, accept: true, consent: true },
    })).financing_id;
    await c.untilState(as.kafue.token, financingId, 'awaiting_buyer_payment');
  });
  after(async () => { await stack?.close(); });

  describe('notifications', () => {
    test('the buyer is told about the invoice, and everyone sees only their own inbox', async () => {
      const box = await c.ok('GET', '/notifications', 200, { token: as.lusaka.token });
      const [n] = box.items;
      assert.deepEqual([n.kind, n.mark_id, n.read], ['invoice_to_review', MARK, false]);
      assert.match(n.title, /^Kafue Demo Supplies Ltd sent invoice /);
      assert.equal(n.body, 'K116,000.00. Review it and confirm delivery.');
      assert.ok(box.unread_count >= 1);

      // The supplier hears about the confirmation, commitment and advance, not the buyer's review task.
      const supplier = await c.ok('GET', '/notifications?unread=true', 200, { token: as.kafue.token });
      assert.ok(supplier.items.some((x) => x.kind === 'advance_paid'));
      assert.ok(!supplier.items.some((x) => x.kind === 'invoice_to_review'));

      // Read state is per user: reading the buyer's notification changes nothing for anyone else.
      const read = await c.ok('POST', `/notifications/${n.id}/read`, 200, { token: as.lusaka.token });
      assert.deepEqual([read.read, read.unread_count], [true, 0]);
      assert.equal((await c.call('POST', `/notifications/${n.id}/read`, { token: as.kafue.token })).status, 404);
      assert.equal((await c.call('GET', '/notifications?unread=maybe', { token: as.lusaka.token })).status, 400);
    });

    test('read-all clears the unread filter, once', async () => {
      const unread = await c.ok('GET', '/notifications?unread=true&limit=100', 200, { token: as.kafue.token });
      assert.ok(unread.unread_count > 0);
      const all = await c.ok('POST', '/notifications/read-all', 200, { token: as.kafue.token });
      assert.deepEqual([all.marked, all.unread_count], [unread.unread_count, 0]);
      assert.equal((await c.ok('GET', '/notifications?unread=true', 200, { token: as.kafue.token })).items.length, 0);
    });
  });

  describe('dashboard and lending queue', () => {
    test('the dashboard totals the advance and interest, and only the Zamtel-Admin sees it', async () => {
      const d = await c.ok('GET', '/admin/zamtel/dashboard', 200, { token: as.zamtel });
      assert.deepEqual(
        [d.advances_outstanding, d.interest_due, d.financings_outstanding, d.lending.active, d.simulated],
        [expected.quote.advance_amount, expected.quote.interest_amount, 1, 1, true]);
      for (const token of [as.zra, as.kafue.token, as.lusaka.token]) {
        assert.equal((await c.call('GET', '/admin/zamtel/dashboard', { token })).status, 403);
      }
    });

    test('the lending queue shows the decision, never the lender', async () => {
      const queue = await c.ok('GET', '/admin/lending-queue?tab=active', 200, { token: as.zra });
      const f = queue.items.find((i) => i.mark_id === MARK);
      assert.deepEqual(
        [f.advance, f.interest, f.repayment, f.due_date],
        [expected.quote.advance_amount, expected.quote.interest_amount, expected.quote.repayment_amount, DUE]);
      assert.deepEqual([f.supplier.tpin, f.buyer.tpin], [invoice.supplier_tpin, invoice.buyer_tpin]);
      assert.equal(f.decision.outcome, expected.lender_response.decision);
      assert.doesNotMatch(JSON.stringify(queue), /LND-|LENDER/);   // TD-04
      assert.equal((await c.call('GET', '/admin/lending-queue?tab=nope', { token: as.zamtel })).status, 400);
      assert.equal((await c.call('GET', '/admin/lending-queue', { token: as.kafue.token })).status, 403);
    });
  });

  describe('escrow, settlement and the retry guard', () => {
    test('the buyer pays: escrow and settlement detail show both completed legs', async () => {
      await c.ok('POST', `/invoices/${MARK}/payment`, 202, {
        token: as.lusaka.token, body: { payer_wallet: 'ZM-WAL-260970000002' }, headers: { 'Idempotency-Key': `admin-pay-${c.stamp}` },
      });
      const f = await c.untilState(as.kafue.token, financingId, 'settled');
      assert.ok(f.payouts.every((p) => p.state === 'completed'));

      const escrow = await c.ok('GET', '/admin/escrow/collections', 200, { token: as.zamtel });
      const collection = escrow.items.find((i) => i.mark_id === MARK);
      assert.equal(collection.amount, expected.collection.amount);
      assert.deepEqual(
        collection.legs.map((l) => [l.leg, l.amount, l.state]),
        expected.legs.map((l) => [l.leg, l.amount, 'completed']));

      const detail = await c.ok('GET', `/admin/settlements/${financingId}`, 200, { token: as.zra });
      assert.deepEqual([detail.state, detail.reconciliation.balanced], ['settled', true]);
      assert.deepEqual(detail.collections[0].legs.map((l) => l.leg), ['lender_repayment', 'supplier_residual']);
    });

    test('only a failed leg can be retried, and only by the Zamtel-Admin', async () => {
      const detail = await c.ok('GET', `/admin/settlements/${financingId}`, 200, { token: as.zamtel });
      const completed = detail.collections[0].legs[0];
      const res = await c.call('POST', `/admin/settlement-legs/${completed.leg_id}/retry`, { token: as.zamtel });
      assert.deepEqual([res.status, res.body.error.code], [409, 'LEG_NOT_FAILED']);
      assert.equal((await c.call('POST', `/admin/settlement-legs/${completed.leg_id}/retry`, { token: as.zra })).status, 403);
      assert.equal((await c.call('GET', '/admin/settlements/00000000-0000-0000-0000-000000000000', { token: as.zamtel })).status, 404);
    });
  });

  describe('accounts', () => {
    test('create a buyer account for a ZRA buyer TPIN, then list it', async () => {
      const created = await c.ok('POST', '/admin/users', 201, {
        token: as.zamtel, body: { email: `new-buyer-${c.stamp}@e2e.test`, tpin: '1000000004' },
      });
      assert.deepEqual([created.role, created.status], ['buyer', 'pending']);
      assert.deepEqual(created.business, { tpin: '1000000004', name: 'Kitwe Demo Mining Services Ltd' });

      const pending = await c.ok('GET', '/admin/users?role=buyer&status=pending', 200, { token: as.zra });
      assert.ok(pending.items.some((u) => u.id === created.id && u.email === created.email));

      assert.equal((await c.call('POST', '/admin/users', {
        token: as.zamtel, body: { email: created.email, tpin: '1000000004' } })).body.error.code, 'EMAIL_IN_USE');
      assert.equal((await c.call('POST', '/admin/users', {
        token: as.zamtel, body: { email: `x-${c.stamp}@e2e.test`, tpin: invoice.supplier_tpin } })).body.error.code, 'ROLE_MISMATCH');
      assert.equal((await c.call('POST', '/admin/users', {
        token: as.zra, body: { email: `y-${c.stamp}@e2e.test`, tpin: '1000000004' } })).status, 403);
    });

    test('suspend with a reason, then reactivate; admins are not managed here', async () => {
      const id = as.ndolaUser.id;
      assert.equal((await c.call('PATCH', `/admin/users/${id}`, { token: as.zamtel, body: { status: 'suspended' } })).status, 400);
      const suspended = await c.ok('PATCH', `/admin/users/${id}`, 200, {
        token: as.zamtel, body: { status: 'suspended', reason: 'e2e: wallet fraud report' },
      });
      assert.equal(suspended.status, 'suspended');
      assert.equal((await c.call('PATCH', `/admin/users/${id}`, {
        token: as.zamtel, body: { status: 'suspended', reason: 'again' } })).body.error.code, 'NO_CHANGE');
      const back = await c.ok('PATCH', `/admin/users/${id}`, 200, {
        token: as.zamtel, body: { status: 'active', reason: 'e2e: cleared after review' },
      });
      assert.equal(back.status, 'active');
      // Only the Zamtel-Admin acts, and admin accounts are never managed here.
      assert.equal((await c.call('PATCH', `/admin/users/${id}`, {
        token: as.zra, body: { status: 'suspended', reason: 'e2e: not allowed' } })).status, 403);
      const admins = await c.ok('GET', '/admin/users?role=zra_admin', 200, { token: as.zamtel });
      assert.equal((await c.call('PATCH', `/admin/users/${admins.items[0].id}`, {
        token: as.zamtel, body: { status: 'suspended', reason: 'e2e: not allowed' } })).status, 403);
    });
  });

  describe('scheduled jobs (no HTTP trigger)', () => {
    test('the overdue check moves a financed invoice to overdue and flags it for the Zamtel-Admin', async () => {
      // Due today, so a run "tomorrow" sees it as past due; it is zero-rated, so no VAT.
      await c.committedInvoice(as.kafue.token, as.lusaka.token, 'ZRA-MK-000125', invoice.buyer_tpin, '50000.00', day(0));
      const overdueId = (await c.ok('POST', '/financing', 201, {
        token: as.kafue.token, body: { mark_id: 'ZRA-MK-000125', accept: true, consent: true },
      })).financing_id;
      await c.untilState(as.kafue.token, overdueId, 'awaiting_buyer_payment');

      const run = await stack.services.jobs.overdue.run({ asOf: day(1) });
      assert.ok(run.overdue.includes('ZRA-MK-000125'), JSON.stringify(run));
      assert.equal((await c.ok('GET', '/invoices/ZRA-MK-000125', 200, { token: as.kafue.token })).status, 'overdue');
      assert.equal((await c.financing(as.kafue.token, overdueId)).state, 'overdue');

      const flags = await c.ok('GET', '/flags?rule_code=BUYER_PAYMENT_OVERDUE', 200, { token: as.zamtel });
      assert.deepEqual(flags.items.map((f) => [f.mark_id, f.status]), [['ZRA-MK-000125', 'open']]);
      // Once per invoice: the next run has nothing left in awaiting_buyer_payment.
      assert.deepEqual((await stack.services.jobs.overdue.run({ asOf: day(1) })).overdue, []);
    });

    test('the VAT reminder goes out on the 15th only, once a month', async () => {
      const fifteenth = `${day(0).slice(0, 7)}-15`;
      const first = await stack.services.jobs.vatReminder.run({ asOf: fifteenth });
      assert.ok(first.reminded.includes('Kafue Demo Supplies Ltd'), JSON.stringify(first));
      assert.deepEqual((await stack.services.jobs.vatReminder.run({ asOf: fifteenth })).reminded, []);
      assert.deepEqual((await stack.services.jobs.vatReminder.run({ asOf: `${day(0).slice(0, 7)}-14` })).reminded, []);

      const box = await c.ok('GET', '/notifications?unread=true&limit=100', 200, { token: as.kafue.token });
      const reminder = box.items.find((n) => n.kind === 'vat_reminder');
      assert.ok(reminder, 'the reminder is in the supplier inbox');
      assert.deepEqual([reminder.title, reminder.read], ['Pay your VAT before the 18th', false]);
      const [whole, decimals] = expected.quote.vat_wallet_amount.split('.');
      const readable = `K${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimals}`;
      assert.equal(reminder.body, `${readable} is set aside in your VAT wallet. Pay it from the VAT wallet screen.`);
    });
  });
});

// Builds the K116,000 worked example in a fresh database, up to a financing
// request, so tests can start from a realistic state. Synthetic data only.

const K = (kwacha) => kwacha * 100;
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

export async function workedExample(client) {
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];
  const ids = {};
  const due = day(60);

  const user = async (role, email, tpin, phone) =>
    (await one(
      `insert into users (role, email, phone, business_id, email_verified_at, phone_verified_at, pin_hash, status)
       values ($1, $2, $3, (select id from businesses where tpin = $4), now(), now(), 'hash', 'active') returning id`,
      [role, email, phone, tpin],
    )).id;
  ids.supplier = await user('supplier', 'supplier@demo.test', '1000000001', '+260970000001');
  ids.buyer = await user('buyer', 'buyer@demo.test', '1000000002', '+260970000002');
  ids.supplierBiz = (await one(`select id from businesses where tpin = '1000000001'`)).id;

  ids.invoice = (await one(
    `insert into invoices (mark_id, supplier_business_id, submitted_by, submitted_buyer_tpin, submitted_total_ngwee,
       status, invoice_number, buyer_tpin, issue_date, due_date, net_ngwee, vat_ngwee, total_ngwee, vsdc_record)
     values ('ZRA-MK-000123', $1, $2, '1000000002', $3, 'verified', 'INV-2026-0042', '1000000002', $4, $5, $6, $7, $3, '{}')
     returning id`,
    [ids.supplierBiz, ids.supplier, K(116000), day(0), due, K(100000), K(16000)],
  )).id;
  const verification = (await one(
    `insert into invoice_verifications (invoice_id, mark_id, outcome, checks, invoice, simulation)
     values ($1, 'ZRA-MK-000123', 'verified', '[{"name":"invoice_lookup","passed":true}]', '{}', true) returning id`,
    [ids.invoice],
  )).id;
  const decision = (await one(
    `insert into buyer_decisions (invoice_id, verification_id, decision, delivery_confirmed, decided_by)
     values ($1, $2, 'confirmed', true, $3) returning id`,
    [ids.invoice, verification, ids.buyer],
  )).id;
  await client.query(
    `insert into buyer_commitments (invoice_id, decision_id, verification_id, committed_ngwee, due_date, committed_by)
     values ($1, $2, $3, $4, $5, $6)`,
    [ids.invoice, decision, verification, K(116000), due, ids.buyer],
  );
  await client.query(`update invoices set status = 'buyer_confirmed' where id = $1`, [ids.invoice]);
  ids.consent = (await one(
    `insert into consents (business_id, user_id, invoice_id, purpose, wording)
     values ($1, $2, $3, 'share_invoice_with_lender', 'I agree to share this invoice with a licensed financing partner.')
     returning id`,
    [ids.supplierBiz, ids.supplier, ids.invoice],
  )).id;

  const wallet = async (kind, ref, business = null) =>
    (await one(`insert into wallets (business_id, kind, provider_wallet_ref) values ($1, $2, $3) returning id`, [
      business,
      kind,
      ref,
    ])).id;
  ids.operating = await wallet('supplier_operating', 'ZM-WAL-260970000001', ids.supplierBiz);
  ids.vat = await wallet('supplier_vat', 'ZM-VAT-260970000001', ids.supplierBiz);
  ids.escrow = await wallet('zamtel_collection', 'ZM-ESCROW-001');
  ids.lenderRepayment = await wallet('lender_repayment', 'LENDER-REPAY-001');

  ids.financing = (await one(
    `insert into financing_requests (invoice_id, supplier_business_id, requested_by, consent_id, advance_rate_bp,
       interest_rate_bp, max_term_days, advance_ngwee, interest_ngwee, vat_setaside_ngwee, operating_ngwee,
       repayment_ngwee, due_date)
     values ($1, $2, $3, $4, 8000, 200, 90, $5, $6, $7, $8, $9, $10) returning id`,
    [ids.invoice, ids.supplierBiz, ids.supplier, ids.consent, K(80000), K(1600), K(16000), K(64000), K(81600), due],
  )).id;

  return ids;
}

/** Pays the invoice in full and creates the two payout legs (both pending). */
export async function paidInFull(client, ids) {
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];
  ids.collection = (await one(
    `insert into collections (invoice_id, financing_id, payer_tpin, amount_ngwee, provider_ref, received_at)
     values ($1, $2, '1000000002', $3, 'ZMT-77C0D4', now()) returning id`,
    [ids.invoice, ids.financing, K(116000)],
  )).id;
  const leg = async (kind, amount, walletId) =>
    (await one(
      `insert into settlement_legs (collection_id, leg, amount_ngwee, destination_wallet_id, idempotency_key)
       values ($1, $2, $3, $4, $5) returning id`,
      [ids.collection, kind, amount, walletId, `ZMT-77C0D4:${kind}`],
    )).id;
  ids.lenderLeg = await leg('lender_repayment', K(81600), ids.lenderRepayment);
  ids.supplierLeg = await leg('supplier_residual', K(34400), ids.operating);
  return ids;
}

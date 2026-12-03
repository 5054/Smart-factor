// SIMULATION of the ZRA VSDC Smart Invoice API. Not connected to ZRA.
// Endpoints follow docs/api-contract.md ("Mock service endpoints").
import { readFileSync } from 'node:fs';

const load = (name) => JSON.parse(readFileSync(new URL(`./data/${name}`, import.meta.url), 'utf8'));

const SIMULATION_HEADER = { 'X-Simulation': 'ZRA-VSDC-MOCK' };

// Fields that describe the test scenario, not the ZRA record. Never returned.
const INTERNAL_FIELDS = ['scenario', 'signature_valid'];

export function createApp({ data = {}, slowMs = 3000 } = {}) {
  const invoices = data.invoices ?? load('invoices.json');
  const creditNotes = data.creditNotes ?? load('credit-notes.json');
  const taxpayers = data.taxpayers ?? load('taxpayers.json');

  const invoiceById = new Map(invoices.map((i) => [i.mark_id, i]));
  const taxpayerByTpin = new Map(taxpayers.map((t) => [t.tpin, t]));

  const toPublicInvoice = (invoice) => {
    const out = { ...invoice };
    for (const f of INTERNAL_FIELDS) delete out[f];
    out.supplier_name = taxpayerByTpin.get(invoice.supplier_tpin)?.name ?? null;
    out.buyer_name = taxpayerByTpin.get(invoice.buyer_tpin)?.name ?? null;
    return out;
  };

  const routes = [
    {
      pattern: /^\/vsdc\/invoices\/([^/]+)$/,
      handle: ([markId]) => {
        const invoice = invoiceById.get(markId);
        if (!invoice) return notFound('INVOICE_NOT_FOUND', `No Smart Invoice with Mark ID ${markId}`);
        if (invoice.signature_valid === false) {
          return error(422, 'SIGNATURE_INVALID', `Smart Invoice ${markId} failed the signature check`);
        }
        return ok(toPublicInvoice(invoice));
      },
    },
    {
      pattern: /^\/vsdc\/invoices\/([^/]+)\/credit-notes$/,
      handle: ([markId]) => {
        if (!invoiceById.has(markId)) return notFound('INVOICE_NOT_FOUND', `No Smart Invoice with Mark ID ${markId}`);
        return ok(creditNotes.filter((c) => c.original_mark_id === markId));
      },
    },
    {
      // Sign-up: "Kafue Demo Supplies Ltd — is this you?" and supplier/buyer role.
      pattern: /^\/vsdc\/taxpayers\/([^/]+)$/,
      handle: ([tpin]) => {
        const taxpayer = taxpayerByTpin.get(tpin);
        if (!taxpayer) return notFound('TAXPAYER_NOT_FOUND', `No taxpayer with TPIN ${tpin}`);
        const { name, role, compliant } = taxpayer;
        return ok({ tpin, name, role, compliant });
      },
    },
    {
      pattern: /^\/vsdc\/taxpayers\/([^/]+)\/compliance$/,
      handle: ([tpin]) => {
        const taxpayer = taxpayerByTpin.get(tpin);
        if (!taxpayer) return notFound('TAXPAYER_NOT_FOUND', `No taxpayer with TPIN ${tpin}`);
        return ok({ tpin, compliant: taxpayer.compliant });
      },
    },
    {
      pattern: /^\/health$/,
      handle: () => ok({ status: 'ok', service: 'vsdc', simulation: true }),
    },
  ];

  return async function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';

    // Lets the app and QA exercise pending and failed states (IR-A-006).
    const scenario = req.headers['x-mock-scenario'];
    if (scenario === 'unavailable') {
      return send(res, error(503, 'SERVICE_UNAVAILABLE', 'Simulated VSDC outage'));
    }
    if (scenario === 'slow') await new Promise((r) => setTimeout(r, slowMs));

    for (const route of routes) {
      const match = path.match(route.pattern);
      if (!match) continue;
      if (req.method !== 'GET') return send(res, error(405, 'METHOD_NOT_ALLOWED', `${req.method} is not supported`));
      return send(res, route.handle(match.slice(1)));
    }
    return send(res, notFound('ROUTE_NOT_FOUND', `No route for ${path}`));
  };
}

const ok = (body) => ({ status: 200, body });
const error = (status, code, message) => ({ status, body: { error: { code, message } } });
const notFound = (code, message) => error(404, code, message);

function send(res, { status, body }) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    ...SIMULATION_HEADER,
  });
  res.end(JSON.stringify(body));
}

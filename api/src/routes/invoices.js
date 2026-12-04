import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/auth.js';

// Slice 2 routes (docs/backend-design.md §3.2, §3.3). All need an access token.

const STATUSES = [
  'submitted', 'verified', 'verification_failed', 'buyer_confirmed', 'disputed',
  'financed', 'frozen', 'overdue', 'settled',
];

const markId = z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9-]+$/, 'A Mark ID has letters, digits and dashes, like ZRA-MK-000123');

// "116000", "116000.5" and "116000.50" all become "116000.50".
const amount = z.string().trim()
  .regex(/^\d{1,13}(\.\d{1,2})?$/, 'Enter the total like 116000.00')
  .transform((v) => { const [whole, cents = ''] = v.split('.'); return `${BigInt(whole)}.${cents.padEnd(2, '0')}`; })
  .refine((v) => v !== '0.00', 'The total must be more than zero');

const submitBody = z.object({
  mark_id: markId,
  buyer_tpin: z.string().trim().regex(/^\d{10}$/, 'The buyer TPIN is 10 digits'),
  gross_amount: amount,
});

const listQuery = z.object({
  status: z.enum(STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().max(200).optional(),
});

export function invoiceRoutes({ invoices }) {
  const router = Router();
  const everyone = requireRole('supplier', 'buyer', 'zamtel_admin', 'zra_admin');

  router.post('/invoices', requireRole('supplier'), validate({ body: submitBody }),
    async (req, res) => res.status(201).json(await invoices.submit(req.user, req.valid.body, req.id)));

  router.get('/invoices', everyone, validate({ query: listQuery }),
    async (req, res) => res.json(await invoices.list(req.user, req.valid.query)));

  router.get('/invoices/:mark_id', everyone, validate({ params: z.object({ mark_id: markId }) }),
    async (req, res) => res.json(await invoices.get(req.user, req.valid.params.mark_id)));

  return router;
}
